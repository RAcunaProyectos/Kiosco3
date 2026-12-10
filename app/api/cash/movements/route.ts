import { NextResponse } from 'next/server';
import { cashMovementSchema } from '@/lib/cash';
import { addCloudCashMovement } from '@/lib/cloud-store';
import { addLocalCashMovement } from '@/lib/local-store';
import { getTenantContext, TenantError, ownerOnlyError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

/** Registra un gasto, retiro, ingreso de efectivo o pago a proveedor en la caja abierta. */
export async function POST(request: Request) {
  const parsed = cashMovementSchema.safeParse(await request.json().catch(() => ({}))); if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' }, { status: 400 });
  try {
    const tenant = await getTenantContext(); const denied = ownerOnlyError(tenant); if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status });
    return NextResponse.json({ id: tenant ? await addCloudCashMovement(tenant, parsed.data) : addLocalCashMovement(parsed.data) }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = String((error as { message?: string })?.message || '');
    return NextResponse.json({ error: message.includes('authorized') ? 'No tenés permisos para usar la caja.' : 'No se pudo registrar el movimiento.' }, { status: message.includes('authorized') ? 403 : 409 });
  }
}
