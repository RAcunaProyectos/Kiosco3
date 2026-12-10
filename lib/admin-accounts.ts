import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { extendSubscription, generatePassword, subscriptionState } from '@/lib/subscription';

type Admin = SupabaseClient;

export const createAccountSchema = z.object({
  businessName: z.string().trim().min(2, 'Poné el nombre del negocio.').max(80),
  ownerName: z.string().trim().max(80).optional().default(''),
  email: z.string().trim().toLowerCase().email('El email no es válido.'),
  password: z.string().trim().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(72).optional().or(z.literal('')),
  months: z.coerce.number().int().min(0).max(36).default(1),
  notes: z.string().trim().max(500).optional().default(''),
});

export const addUserSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  email: z.string().trim().toLowerCase().email('El email no es válido.'),
  password: z.string().trim().min(8).max(72).optional().or(z.literal('')),
  role: z.enum(['owner', 'cashier']).default('cashier'),
});

export const accountActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('extend'), months: z.number().int().min(0).max(36).default(0), days: z.number().int().min(0).max(1000).default(0) }),
  z.object({ action: z.literal('set'), until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida.') }),
  z.object({ action: z.literal('suspend') }),
  z.object({ action: z.literal('update'), name: z.string().trim().min(2).max(80).optional(), notes: z.string().trim().max(500).optional() }),
]);

export const userActionSchema = z.object({ action: z.enum(['password', 'block', 'unblock']) });

export type AdminUser = { id: string; email: string; name: string; role: string; lastSignIn: string | null; blocked: boolean };
export type AdminAccount = { id: string; name: string; notes: string; createdAt: string; endsAt: string | null; status: string; daysLeft: number; expired: boolean; users: AdminUser[] };

async function allUsers(admin: Admin) {
  const users: { id: string; email?: string; last_sign_in_at?: string | null; banned_until?: string | null; user_metadata?: Record<string, unknown> }[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error('No se pudieron leer los usuarios.');
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return new Map(users.map((u) => [u.id, u]));
}

/** Lista de kioscos clientes con su vencimiento y sus usuarios. */
export async function listAccounts(admin: Admin): Promise<AdminAccount[]> {
  const [{ data: orgs, error }, users] = await Promise.all([
    admin.from('organizations').select('id, name, admin_notes, created_at, subscriptions(status, current_period_end), memberships(user_id, role, created_at)').is('deleted_at', null).order('created_at', { ascending: false }),
    allUsers(admin),
  ]);
  if (error) throw new Error('No se pudieron leer las cuentas.');
  return (orgs || []).map((org) => {
    const sub = (Array.isArray(org.subscriptions) ? org.subscriptions[0] : org.subscriptions) as { status: string; current_period_end: string | null } | null;
    const state = subscriptionState(sub?.current_period_end, sub?.status === 'paused' || sub?.status === 'canceled');
    const members = ((org.memberships || []) as { user_id: string; role: string; created_at: string }[]).sort((a, b) => a.created_at.localeCompare(b.created_at));
    return {
      id: org.id, name: org.name, notes: org.admin_notes || '', createdAt: org.created_at, endsAt: sub?.current_period_end ?? null, status: sub?.status || 'incomplete', daysLeft: state.daysLeft, expired: state.expired,
      users: members.map((m) => { const u = users.get(m.user_id); return { id: m.user_id, email: u?.email || '—', name: String(u?.user_metadata?.full_name || ''), role: m.role, lastSignIn: u?.last_sign_in_at ?? null, blocked: Boolean(u?.banned_until && new Date(u.banned_until).getTime() > Date.now()) }; }),
    };
  });
}

async function createManagedUser(admin: Admin, email: string, password: string, name: string) {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { managed: true }, user_metadata: { full_name: name } });
  if (error || !data.user) {
    const message = /already|registered|exists/i.test(error?.message || '') ? 'Ese email ya tiene una cuenta.' : 'No se pudo crear el usuario: ' + (error?.message || 'error desconocido');
    throw new Error(message);
  }
  return data.user.id;
}

async function logEvent(admin: Admin, organizationId: string, type: string, payload: Record<string, unknown>) {
  await admin.from('billing_events').insert({ provider: 'manual', provider_event_id: crypto.randomUUID(), organization_id: organizationId, event_type: type, payload, processed_at: new Date().toISOString() });
}

/** Alta de un cliente: usuario dueño + kiosco + sucursal + suscripción con N meses. */
export async function createAccount(admin: Admin, input: z.infer<typeof createAccountSchema>, actorId: string) {
  const password = input.password || generatePassword();
  const userId = await createManagedUser(admin, input.email, password, input.ownerName);
  let orgId: string | null = null;
  try {
    const { data: org, error } = await admin.from('organizations').insert({ name: input.businessName, admin_notes: input.notes || null }).select('id').single<{ id: string }>();
    if (error || !org) throw new Error('No se pudo crear el kiosco.');
    orgId = org.id;
    const endsAt = input.months > 0 ? extendSubscription(null, { months: input.months }).toISOString() : null;
    const results = await Promise.all([
      admin.from('memberships').insert({ organization_id: org.id, user_id: userId, role: 'owner' }),
      admin.from('locations').insert({ organization_id: org.id, name: 'Sucursal principal' }),
      admin.from('subscriptions').insert({ organization_id: org.id, status: endsAt ? 'active' : 'incomplete', current_period_end: endsAt, provider: 'manual' }),
    ]);
    if (results.some((r) => r.error)) throw new Error('No se pudo terminar de configurar el kiosco.');
    await logEvent(admin, org.id, 'account_created', { by: actorId, months: input.months, endsAt });
    return { organizationId: org.id, email: input.email, password, endsAt };
  } catch (cause) {
    if (orgId) await admin.from('organizations').delete().eq('id', orgId);
    await admin.auth.admin.deleteUser(userId);
    throw cause;
  }
}

/** Agrega un usuario (empleado o dueño) a un kiosco existente. */
export async function addUser(admin: Admin, organizationId: string, input: z.infer<typeof addUserSchema>) {
  const { data: org } = await admin.from('organizations').select('id').eq('id', organizationId).maybeSingle<{ id: string }>();
  if (!org) throw new Error('No existe ese kiosco.');
  const password = input.password || generatePassword();
  const userId = await createManagedUser(admin, input.email, password, input.name);
  const { error } = await admin.from('memberships').insert({ organization_id: organizationId, user_id: userId, role: input.role });
  if (error) { await admin.auth.admin.deleteUser(userId); throw new Error('No se pudo asignar el usuario al kiosco.'); }
  return { email: input.email, password, role: input.role };
}

/** Cargar tiempo, fijar fecha, suspender o editar nombre/notas de un kiosco. */
export async function updateAccount(admin: Admin, organizationId: string, input: z.infer<typeof accountActionSchema>, actorId: string) {
  const { data: sub } = await admin.from('subscriptions').select('id, current_period_end, status').eq('organization_id', organizationId).maybeSingle();
  if (input.action === 'update') {
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.notes !== undefined) patch.admin_notes = input.notes || null;
    const { error } = await admin.from('organizations').update(patch).eq('id', organizationId);
    if (error) throw new Error('No se pudo guardar.');
    return { ok: true };
  }
  let endsAt: string;
  if (input.action === 'extend') {
    if (!input.months && !input.days) throw new Error('Indicá cuánto tiempo sumar.');
    const paused = sub?.status === 'paused' || sub?.status === 'canceled';
    endsAt = extendSubscription(paused ? null : sub?.current_period_end, { months: input.months, days: input.days }).toISOString();
  } else if (input.action === 'set') {
    endsAt = new Date(`${input.until}T23:59:59-03:00`).toISOString(); // fin del día en Argentina
  } else {
    endsAt = new Date().toISOString();
  }
  const row = { organization_id: organizationId, current_period_end: endsAt, status: input.action === 'suspend' ? 'paused' : 'active', provider: 'manual', updated_at: new Date().toISOString() };
  const { error } = sub ? await admin.from('subscriptions').update(row).eq('id', sub.id) : await admin.from('subscriptions').insert(row);
  if (error) throw new Error('No se pudo actualizar el vencimiento.');
  await logEvent(admin, organizationId, input.action, { by: actorId, previous: sub?.current_period_end ?? null, endsAt, ...input });
  return { ok: true, endsAt };
}

/** Nueva contraseña, bloquear o desbloquear un usuario. */
export async function updateUser(admin: Admin, userId: string, action: z.infer<typeof userActionSchema>['action'], actorId: string) {
  if (userId === actorId && action === 'block') throw new Error('No podés bloquear tu propio usuario.');
  if (action === 'password') {
    const password = generatePassword();
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new Error('No se pudo cambiar la contraseña.');
    return { ok: true, password };
  }
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: action === 'block' ? '876000h' : 'none' });
  if (error) throw new Error('No se pudo actualizar el usuario.');
  return { ok: true };
}
