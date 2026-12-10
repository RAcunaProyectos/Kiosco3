import { createSupabaseServerClient } from '@/supabase/server';
import { env } from '@/lib/env';
import { subscriptionState } from '@/lib/subscription';

export type TenantContext = {
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
  userId: string;
  organizationId: string;
  locationId: string;
  role: 'owner' | 'manager' | 'cashier' | 'viewer';
  subscriptionEndsAt: string | null;
};

export class TenantError extends Error {
  status: 401 | 402 | 403 | 404;
  constructor(message: string, status: 401 | 402 | 403 | 404 = 401) {
    super(message);
    this.name = 'TenantError';
    this.status = status;
  }
}

export function isCloudConfigured() {
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Resolves the tenant exclusively from the authenticated Supabase session.
 * IDs received from the browser must never be trusted for authorization.
 */
export async function getTenantContext(): Promise<TenantContext | null> {
  if (!isCloudConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new TenantError('La sesión expiró. Volvé a ingresar.', 401);
  const { data: membership, error: membershipError } = await supabase
    .from('memberships')
    .select('organization_id, role')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (membershipError) throw new TenantError('No se pudo resolver la cuenta.', 403);
  if (!membership) throw new TenantError('Tu usuario todavía no tiene un kiosco configurado.', 403);
  const { data: location, error: locationError } = await supabase
    .from('locations')
    .select('id')
    .eq('organization_id', membership.organization_id)
    .eq('active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (locationError || !location) throw new TenantError('La cuenta no tiene una sucursal activa.', 404);
  const { data: subscription } = await supabase.from('subscriptions').select('status, current_period_end').eq('organization_id', membership.organization_id).maybeSingle();
  const state = subscriptionState(subscription?.current_period_end, subscription?.status === 'paused' || subscription?.status === 'canceled');
  if (state.expired) throw new TenantError('La suscripción de este kiosco está vencida. Renovala para seguir usando Kioskontrol.', 402);
  return { supabase, userId: user.id, organizationId: membership.organization_id, locationId: location.id, role: membership.role, subscriptionEndsAt: subscription?.current_period_end ?? null };
}

export function tenantErrorResponse(error: unknown) {
  const tenantError = error instanceof TenantError ? error : null;
  return { error: tenantError?.message || 'No se pudo resolver la cuenta.', status: tenantError?.status || 500 };
}

/** Dueño o encargado: los únicos que ven ventas, resumen y caja. */
export function isOwnerRole(role: TenantContext['role']) { return role === 'owner' || role === 'manager'; }

/** Corta con 403 si quien llama es empleado (modo nube). En modo local no hay roles. */
export function ownerOnlyError(tenant: TenantContext | null) {
  if (tenant && !isOwnerRole(tenant.role)) return { error: 'Solo el dueño del kiosco puede ver esta información.', status: 403 as const };
  return null;
}
