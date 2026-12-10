import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getTenantContext, TenantError } from '@/lib/tenant';
import { createProduct, getProductPage } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

const productSchema = z.object({ name: z.string().trim().min(1), barcode: z.string().trim().optional(), brand: z.string().trim().optional(), price: z.coerce.number().finite().nonnegative(), measure: z.coerce.number().finite().nonnegative().optional(), unit: z.string().trim().optional() });

export async function GET(request: Request) {
  const url = new URL(request.url); const q = url.searchParams.get('q') || ''; const page = Math.max(1, Number(url.searchParams.get('page') || 1)); const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 25)));
  try {
    const tenant = await getTenantContext();
    if (!tenant) return NextResponse.json(getProductPage(q, page, pageSize));
    let query = tenant.supabase.from('products').select('id,barcode,name,brand,price,measure,unit', { count: 'exact' }).eq('organization_id', tenant.organizationId).eq('active', true);
    const safe = q.trim().replace(/[%,()_]/g, ' '); if (safe) query = query.or(`name.ilike.%${safe}%,brand.ilike.%${safe}%,barcode.ilike.%${safe}%`);
    const { data, error, count } = await query.order('name', { ascending: true }).range((page - 1) * pageSize, page * pageSize - 1);
    if (error) return NextResponse.json({ error: 'No se pudo cargar el catálogo.' }, { status: 500 });
    const products = data || []; const ids = products.map((product: { id: string }) => product.id); const stockByProduct = new Map<string, number>();
    if (ids.length) { const lots = await tenant.supabase.from('inventory_lots').select('product_id,quantity').eq('organization_id', tenant.organizationId).eq('location_id', tenant.locationId).in('product_id', ids); if (!lots.error) for (const lot of lots.data || []) stockByProduct.set(lot.product_id, (stockByProduct.get(lot.product_id) || 0) + Number(lot.quantity || 0)); }
    return NextResponse.json({ rows: products.map((product: { id: string }) => ({ ...product, stock: stockByProduct.get(product.id) || 0 })), total: count || 0, page, pageSize });
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: 'No se pudo cargar el catálogo.' }, { status: 500 }); }
}

export async function POST(request: Request) {
  const parsed = productSchema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
  try {
    const tenant = await getTenantContext();
    if (tenant) { if (!['owner', 'manager'].includes(tenant.role)) return NextResponse.json({ error: 'No tenés permisos para crear productos.' }, { status: 403 }); const { data, error } = await tenant.supabase.from('products').insert({ organization_id: tenant.organizationId, name: parsed.data.name, barcode: parsed.data.barcode || null, brand: parsed.data.brand || null, price: parsed.data.price, measure: parsed.data.measure || null, unit: parsed.data.unit || null }).select('id').single(); if (error) return NextResponse.json({ error: error.code === '23505' ? 'Ya existe un producto con ese código de barras.' : 'No se pudo guardar el producto.' }, { status: error.code === '23505' ? 409 : 500 }); return NextResponse.json({ id: data.id }, { status: 201 }); }
    return NextResponse.json({ id: createProduct(parsed.data) }, { status: 201 });
  } catch (error) { if (error instanceof TenantError) return NextResponse.json({ error: error.message }, { status: error.status }); return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo guardar' }, { status: 409 }); }
}
