import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertCloudSupplier, getCloudProducts } from '@/lib/cloud-store';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { createProduct, getProductPage } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

const productSchema = z.object({ name: z.string().trim().min(1), barcode: z.string().trim().optional(), brand: z.string().trim().optional(), price: z.coerce.number().finite().nonnegative(), measure: z.coerce.number().finite().nonnegative().optional(), unit: z.string().trim().optional(), supplierId: z.string().trim().optional() });

export async function GET(request: Request) {
  const url = new URL(request.url); const q = url.searchParams.get('q') || ''; const page = Math.max(1, Number(url.searchParams.get('page') || 1)); const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 25)));
  try {
    const tenant = await getTenantContext();
    return NextResponse.json(tenant ? await getCloudProducts(tenant, q, page, pageSize) : getProductPage(q, page, pageSize));
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo cargar el catálogo.' }, { status: 500 }); }
}

export async function POST(request: Request) {
  const parsed = productSchema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (tenant) {
      if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para crear productos.' }, { status: 403 });
      const supplierId = await assertCloudSupplier(tenant, parsed.data.supplierId || null);
      const { data, error } = await tenant.supabase.from('products').insert({ organization_id: tenant.organizationId, name: parsed.data.name, barcode: parsed.data.barcode || null, brand: parsed.data.brand || null, price: parsed.data.price, measure: parsed.data.measure || null, unit: parsed.data.unit || null, supplier_id: supplierId }).select('id').single();
      if (error) return NextResponse.json({ error: error.code === '23505' ? 'Ya existe un producto con ese código de barras.' : 'No se pudo guardar el producto.' }, { status: error.code === '23505' ? 409 : 500 });
      return NextResponse.json({ id: data.id }, { status: 201 });
    }
    return NextResponse.json({ id: createProduct({ ...parsed.data, supplierId: parsed.data.supplierId || undefined }) }, { status: 201 });
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo guardar' }, { status: 409 }); }
}
