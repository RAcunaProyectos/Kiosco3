import { NextResponse } from 'next/server';
import { assertCloudSupplier, getCloudProducts } from '@/lib/cloud-store';
import { productInputSchema } from '@/lib/product-input';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { createProduct, getProductPage } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url); const q = url.searchParams.get('q') || ''; const page = Math.max(1, Number(url.searchParams.get('page') || 1)); const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 25)));
  try {
    const tenant = await getTenantContext();
    return NextResponse.json(tenant ? await getCloudProducts(tenant, q, page, pageSize) : getProductPage(q, page, pageSize));
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo cargar el catálogo.' }, { status: 500 }); }
}

export async function POST(request: Request) {
  const parsed = productInputSchema.safeParse(await request.json().catch(() => ({}))); if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' }, { status: 400 });
  const input = parsed.data;
  try {
    const tenant = await getTenantContext();
    if (tenant) {
      if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para crear productos.' }, { status: 403 });
      const supplierId = await assertCloudSupplier(tenant, input.supplierId || null);
      const { data, error } = await tenant.supabase.from('products').insert({ organization_id: tenant.organizationId, name: input.name, barcode: input.barcode || null, brand: input.brand || null, price: input.price, cost: input.cost ?? null, min_stock: input.minStock || 0, measure: input.measure || null, unit: input.unit || null, supplier_id: supplierId }).select('id').single();
      if (error) return NextResponse.json({ error: error.code === '23505' ? 'Ya existe un producto con ese código de barras.' : 'No se pudo guardar el producto.' }, { status: error.code === '23505' ? 409 : 500 });
      return NextResponse.json({ id: data.id }, { status: 201 });
    }
    return NextResponse.json({ id: createProduct(input) }, { status: 201 });
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error && !('code' in error) ? error.message : 'No se pudo guardar' }, { status: 409 }); }
}
