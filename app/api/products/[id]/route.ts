import { NextResponse } from 'next/server';
import { deactivateCloudProduct, updateCloudProduct } from '@/lib/cloud-store';
import { deactivateProduct, updateProduct } from '@/lib/local-store';
import { productInputSchema } from '@/lib/product-input';
import { getTenantContext, TenantError } from '@/lib/tenant';

export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ id: string }> };

function failure(error: unknown, fallback: string) {
  if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error && typeof error === 'object' && 'code' in error && (error as { code?: string }).code === '23505') return NextResponse.json({ error: 'Ya existe un producto con ese código de barras.' }, { status: 409 });
  return NextResponse.json({ error: error instanceof Error && !('code' in error) ? error.message : fallback }, { status: 409 });
}

/** Edita un producto (nombre, código, precio, costo, stock mínimo, proveedor…). */
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const parsed = productInputSchema.safeParse(await request.json().catch(() => ({}))); if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (tenant) { if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para editar productos.' }, { status: 403 }); await updateCloudProduct(tenant, id, parsed.data); }
    else updateProduct(id, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) { return failure(error, 'No se pudo guardar el producto.'); }
}

/** Da de baja un producto. Sus ventas anteriores se conservan en el historial. */
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  try {
    const tenant = await getTenantContext();
    if (tenant) { if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para eliminar productos.' }, { status: 403 }); await deactivateCloudProduct(tenant, id); }
    else deactivateProduct(id);
    return NextResponse.json({ ok: true });
  } catch (error) { return failure(error, 'No se pudo eliminar el producto.'); }
}
