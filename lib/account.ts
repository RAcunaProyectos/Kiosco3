import 'server-only';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase-admin';
import { isCloudConfigured, TenantError } from '@/lib/tenant';
import { subscriptionState, type SubscriptionState } from '@/lib/subscription';

export type AccountRole = 'owner' | 'manager' | 'cashier' | 'viewer';
export type AccountInfo = {
  mode: 'local' | 'cloud';
  email: string;
  role: AccountRole;
  isOwner: boolean;
  isPlatformAdmin: boolean;
  orgName: string;
  subscription: SubscriptionState | null;
};

/** ¿Este usuario es administrador de la plataforma (vos)? Lo decide la tabla platform_admins. */
export async function isPlatformAdminUser(userId: string): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const { data } = await admin.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle();
  return Boolean(data);
}

/** Datos de la sesión para armar el menú: rol, si es admin de plataforma y estado de la suscripción. */
export async function getAccountInfo(): Promise<AccountInfo> {
  if (!isCloudConfigured()) {
    let email = 'admin@kiosco.local';
    try { const raw = (await cookies()).get('kiosco_session')?.value; if (raw) email = JSON.parse(raw).email || email; } catch { /* cookie vieja */ }
    return { mode: 'local', email, role: 'owner', isOwner: true, isPlatformAdmin: false, orgName: 'Kiosco local', subscription: null };
  }
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!supabase || !user) throw new TenantError('La sesión expiró. Volvé a ingresar.', 401);
  const [{ data: membership }, isPlatformAdmin] = await Promise.all([
    supabase.from('memberships').select('organization_id, role, organizations(name)').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle(),
    isPlatformAdminUser(user.id),
  ]);
  const role = (membership?.role || 'viewer') as AccountRole;
  let subscription: SubscriptionState | null = null;
  if (membership) {
    const { data: sub } = await supabase.from('subscriptions').select('status, current_period_end').eq('organization_id', membership.organization_id).maybeSingle();
    subscription = subscriptionState(sub?.current_period_end, sub?.status === 'paused' || sub?.status === 'canceled');
  }
  const org = membership?.organizations as unknown as { name?: string } | null;
  return { mode: 'cloud', email: user.email || '', role, isOwner: role === 'owner' || role === 'manager', isPlatformAdmin, orgName: org?.name || 'Sin kiosco', subscription };
}

/** Para las rutas del panel de admin: devuelve el cliente service role o corta con 401/403. */
export async function requirePlatformAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  if (!user) throw new TenantError('La sesión expiró. Volvé a ingresar.', 401);
  if (!(await isPlatformAdminUser(user.id))) throw new TenantError('Solo el administrador de la plataforma puede hacer esto.', 403);
  const admin = createSupabaseAdminClient();
  if (!admin) throw new TenantError('Falta configurar SUPABASE_SERVICE_ROLE_KEY.', 403);
  return { admin, userId: user.id };
}
