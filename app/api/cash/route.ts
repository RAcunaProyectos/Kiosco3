import { NextResponse } from 'next/server';
import { cashCloseSchema } from '@/lib/cash';
import { closeCloudCash, getCloudCash } from '@/lib/cloud-store';
import { getTenantContext, TenantError, ownerOnlyError } from '@/lib/tenant';
import { closeCash, getLocalCashOverview } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export async function GET() { try { const tenant = await getTenantContext(); const denied = ownerOnlyError(tenant); if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status }); return NextResponse.json(tenant ? await getCloudCash(tenant) : getLocalCashOverview()); } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo cargar la caja.' }, { status: 500 }); } }

/** Cierre de caja con arqueo opcional: `counted` es el efectivo contado en el cajón. */
export async function POST(request: Request) {
  const parsed = cashCloseSchema.safeParse(await request.json().catch(() => ({}))); if (!parsed.success) return NextResponse.json({ error: 'Ingresá un monto válido.' }, { status: 400 });
  const counted = parsed.data.counted ?? null; const registerId = parsed.data.registerId;
  try {
    const tenant = await getTenantContext(); const denied = ownerOnlyError(tenant); if (denied) return NextResponse.json({ error: denied.error }, { status: denied.status });
    if (tenant) return NextResponse.json(await closeCloudCash(tenant, counted, registerId), { status: 201 });
    return NextResponse.json(closeCash(counted), { status: 201 });
  } catch (error) {
    if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : String((error as { message?: string })?.message || '');
    if (message.includes('authorized')) return NextResponse.json({ error: 'No tenés permisos para cerrar la caja.' }, { status: 403 });
    if (message.includes('no open cash session')) return NextResponse.json({ error: 'Esta caja no tiene ventas ni movimientos para cerrar.' }, { status: 409 });
    if (message.includes('invalid register')) return NextResponse.json({ error: 'Esa caja no existe.' }, { status: 404 });
    return NextResponse.json({ error: error instanceof Error && !('code' in error) ? message : 'No se pudo cerrar la caja.' }, { status: 409 });
  }
}
