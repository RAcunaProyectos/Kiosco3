import { NextResponse } from 'next/server';
import { updateCloudPrices } from '@/lib/cloud-store';
import { updateLocalPrices } from '@/lib/local-store';
import { priceUpdateSchema } from '@/lib/pricing';
import { getTenantContext, TenantError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';

/** Vista previa (preview=true) o aplicación de un cambio masivo de precios. */
export async function POST(request: Request) {
  const parsed = priceUpdateSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (tenant) {
      if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para cambiar precios.' }, { status: 403 });
      return NextResponse.json(await updateCloudPrices(tenant, parsed.data));
    }
    return NextResponse.json(updateLocalPrices(parsed.data));
  } catch (error) {
    if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error && !('code' in error) ? error.message : 'No se pudieron actualizar los precios.' }, { status: 409 });
  }
}
