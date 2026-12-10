import type { TenantContext } from '@/lib/tenant';
import { buildRecommendations, weekdayLabels, type DashboardData, type DashboardProduct } from '@/lib/analytics';
import type { PriceChange, PriceUpdateInput, PriceUpdateResult } from '@/lib/pricing';
import { normalizeCashSummary, type CashMovementType, type CashSummary } from '@/lib/cash';

export async function getCloudProducts(ctx: TenantContext, query = '', page = 1, pageSize = 25) {
  let request = ctx.supabase.from('products').select('id,barcode,name,brand,price,cost,min_stock,measure,unit,supplier_id,suppliers(name)', { count: 'exact' }).eq('organization_id', ctx.organizationId).eq('active', true);
  const safe = query.trim().replace(/[%,()_]/g, ' '); if (safe) request = request.or(`name.ilike.%${safe}%,brand.ilike.%${safe}%,barcode.ilike.%${safe}%`);
  const { data, error, count } = await request.order('name').range((page - 1) * pageSize, page * pageSize - 1); if (error) throw error;
  const products = data || []; const ids = products.map((product: { id: string }) => product.id); const stock = new Map<string, number>();
  if (ids.length) { const lots = await ctx.supabase.from('inventory_lots').select('product_id,quantity').eq('organization_id', ctx.organizationId).eq('location_id', ctx.locationId).in('product_id', ids); if (lots.error) throw lots.error; for (const lot of lots.data || []) stock.set(lot.product_id, (stock.get(lot.product_id) || 0) + Number(lot.quantity || 0)); }
  return { rows: products.map(({ suppliers, ...product }: { id: string; suppliers?: { name?: string } | { name?: string }[] | null }) => { const supplier = Array.isArray(suppliers) ? suppliers[0] : suppliers; return { ...product, supplier: supplier?.name || null, stock: stock.get(product.id) || 0 }; }), total: count || 0, page, pageSize };
}

export async function getCloudCustomers(ctx: TenantContext) { const { data, error } = await ctx.supabase.from('customers').select('id,name,balance').eq('organization_id', ctx.organizationId).eq('active', true).order('name'); if (error) throw error; return data || []; }
export async function getCloudSuppliers(ctx: TenantContext) { const { data, error } = await ctx.supabase.from('suppliers').select('id,name,phone,visit_days').eq('organization_id', ctx.organizationId).order('name'); if (error) throw error; return (data || []).map((supplier: { id: string; name: string; phone?: string; visit_days?: string }) => ({ id: supplier.id, name: supplier.name, phone: supplier.phone || '', visit: supplier.visit_days || '' })); }
export async function importCloudProducts(ctx: TenantContext, rows: { name: string; barcode?: string; brand?: string; price?: number; measure?: number; unit?: string; supplier?: string; cost?: number; minStock?: number }[]) { const supplierIds = await resolveCloudSuppliers(ctx, rows.map((row) => row.supplier || '')); const normalized = new Map<string, (typeof rows)[number]>(); const withoutBarcode: (typeof rows)[number][] = []; for (const row of rows) { const name = row.name.trim(); if (!name) continue; const barcode = row.barcode?.trim(); if (barcode) normalized.set(barcode, { ...row, name, barcode }); else withoutBarcode.push({ ...row, name }); } let created = 0; for (const batch of [...normalized.values()].reduce<(typeof rows)[number][][]>((chunks, row, index) => { const chunk = Math.floor(index / 500); (chunks[chunk] ||= []).push(row); return chunks; }, [])) { const barcodes = batch.map((row) => row.barcode as string); const existing = await ctx.supabase.from('products').select('barcode,price,supplier_id,cost,min_stock').eq('organization_id', ctx.organizationId).in('barcode', barcodes); if (existing.error) throw existing.error; const oldPrices = new Map((existing.data || []).map((row: { barcode: string; price: number }) => [row.barcode, Number(row.price || 0)])); const oldSuppliers = new Map((existing.data || []).map((row: { barcode: string; supplier_id: string | null }) => [row.barcode, row.supplier_id])); const oldExtra = new Map((existing.data || []).map((row: { barcode: string; cost: number | null; min_stock: number }) => [row.barcode, row])); const { error } = await ctx.supabase.from('products').upsert(batch.map((row) => ({ organization_id: ctx.organizationId, barcode: row.barcode, name: row.name, brand: row.brand?.trim() || null, price: row.price === undefined ? oldPrices.get(row.barcode as string) || 0 : row.price, measure: row.measure || null, unit: row.unit?.trim() || null, supplier_id: supplierIds.get(supplierKey(row.supplier)) || oldSuppliers.get(row.barcode as string) || null, cost: Number.isFinite(row.cost) ? row.cost : oldExtra.get(row.barcode as string)?.cost ?? null, min_stock: Number.isFinite(row.minStock) ? Math.max(0, Math.round(row.minStock as number)) : oldExtra.get(row.barcode as string)?.min_stock ?? 0, active: true })), { onConflict: 'organization_id,barcode' }); if (error) throw error; created += batch.length; } for (const row of withoutBarcode) { const { error } = await ctx.supabase.from('products').insert({ organization_id: ctx.organizationId, barcode: null, name: row.name, brand: row.brand?.trim() || null, price: Number(row.price || 0), measure: row.measure || null, unit: row.unit?.trim() || null, supplier_id: supplierIds.get(supplierKey(row.supplier)) || null, cost: Number.isFinite(row.cost) ? row.cost : null, min_stock: Number.isFinite(row.minStock) ? Math.max(0, Math.round(row.minStock as number)) : 0 }); if (error) throw error; created++; } return { created, updated: 0 }; }
export async function getCloudStock(ctx: TenantContext, query = '') {
  const { data, error } = await ctx.supabase.from('inventory_lots').select('id,product_id,lot_code,expires_on,quantity,products!inner(name,brand),suppliers(name)').eq('organization_id', ctx.organizationId).eq('location_id', ctx.locationId).order('expires_on', { ascending: true, nullsFirst: false }); if (error) throw error;
  const normalized = query.trim().toLocaleLowerCase(); return (data || []).filter((row: { products?: { name?: string; brand?: string } | { name?: string; brand?: string }[] }) => { if (!normalized) return true; const product = Array.isArray(row.products) ? row.products[0] : row.products; return `${product?.name || ''} ${product?.brand || ''}`.toLocaleLowerCase().includes(normalized); }).map((row: { id: string; product_id: string; lot_code?: string; expires_on?: string; quantity: number; products?: { name?: string } | { name?: string }[]; suppliers?: { name?: string } | { name?: string }[] }) => { const product = Array.isArray(row.products) ? row.products[0] : row.products; const supplier = Array.isArray(row.suppliers) ? row.suppliers[0] : row.suppliers; return { id: row.id, name: product?.name || 'Producto', lot: row.lot_code || '', expiry: row.expires_on || '', quantity: Number(row.quantity || 0), supplier: supplier?.name || 'Sin proveedor' }; });
}

export async function getCloudSales(ctx: TenantContext) { const { data, error } = await ctx.supabase.from('sales').select('id,sale_number,created_at,payment_method,total').eq('organization_id', ctx.organizationId).eq('location_id', ctx.locationId).order('created_at', { ascending: false }).limit(100); if (error) throw error; return (data || []).map((sale: { id: string; sale_number: number; created_at: string; payment_method: string; total: number }) => ({ id: sale.sale_number ? `#V-${sale.sale_number}` : sale.id, date: sale.created_at, method: sale.payment_method, total: Number(sale.total || 0), paid: 1 })); }

export async function getCloudSummary(ctx: TenantContext, from: string, to: string) {
  const start = `${from}T00:00:00.000Z`; const end = `${to}T23:59:59.999Z`; const { data, error } = await ctx.supabase.from('sales').select('id,created_at,payment_method,total').eq('organization_id', ctx.organizationId).eq('location_id', ctx.locationId).gte('created_at', start).lte('created_at', end).order('created_at', { ascending: false }).limit(10000); if (error) throw error;
  const rows = (data || []) as { id: string; created_at: string; payment_method: string; total: number }[];
  const revenue = rows.reduce((sum, sale) => sum + Number(sale.total || 0), 0); const credit = rows.filter((sale) => sale.payment_method === 'credit').reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  const daily = new Map<string, number>(); const weekdays = weekdayLabels.map((day) => ({ day, value: 0, sales: 0 })); const hours = new Map<string, { value: number; sales: number }>(); const payments = new Map<string, { value: number; sales: number }>();
  for (const sale of rows) { const date = new Date(sale.created_at); const day = sale.created_at.slice(0, 10); daily.set(day, (daily.get(day) || 0) + Number(sale.total || 0)); const weekday = new Intl.DateTimeFormat('es-AR', { weekday: 'long', timeZone: 'America/Argentina/Buenos_Aires' }).format(date); const weekdayRow = weekdays.find((item) => item.day.toLocaleLowerCase() === weekday.toLocaleLowerCase()); if (weekdayRow) { weekdayRow.value += Number(sale.total || 0); weekdayRow.sales++; } const hour = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' }).format(date).padStart(2, '0'); const hourRow = hours.get(hour) || { value: 0, sales: 0 }; hourRow.value += Number(sale.total || 0); hourRow.sales++; hours.set(hour, hourRow); const payment = payments.get(sale.payment_method) || { value: 0, sales: 0 }; payment.value += Number(sale.total || 0); payment.sales++; payments.set(sale.payment_method, payment); }
  const ids = rows.map((sale) => sale.id); let itemRows: { sale_id: string; product_id: string; quantity: number; subtotal: number; unit_cost: number | null; products?: { name?: string; brand?: string; measure?: number; unit?: string } | { name?: string; brand?: string; measure?: number; unit?: string }[] }[] = [];
  if (ids.length) { const items = await ctx.supabase.from('sale_items').select('sale_id,product_id,quantity,subtotal,unit_cost,products(name,brand,measure,unit)').eq('organization_id', ctx.organizationId).in('sale_id', ids); if (items.error) throw items.error; itemRows = (items.data || []) as typeof itemRows; }
  const stockByProduct = new Map<string, number>(); const productIds = [...new Set(itemRows.map((item) => item.product_id))]; if (productIds.length) { const lots = await ctx.supabase.from('inventory_lots').select('product_id,quantity').eq('organization_id', ctx.organizationId).eq('location_id', ctx.locationId).in('product_id', productIds); if (lots.error) throw lots.error; for (const lot of lots.data || []) stockByProduct.set(lot.product_id, (stockByProduct.get(lot.product_id) || 0) + Number(lot.quantity || 0)); }
  const daysInRange = Math.max(1, Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1); const products = new Map<string, DashboardProduct>();
  for (const item of itemRows) { const product = Array.isArray(item.products) ? item.products[0] : item.products; const existing = products.get(item.product_id) || { id: item.product_id, name: product?.name || 'Producto', brand: product?.brand || '', measure: product?.measure, unit: product?.unit, units: 0, revenue: 0, profit: null, stock: stockByProduct.get(item.product_id) || 0, avgDailyUnits: 0, weekdayUnits: {} } as DashboardProduct; existing.units += Number(item.quantity || 0); existing.revenue += Number(item.subtotal || 0); if (item.unit_cost !== null && item.unit_cost !== undefined) existing.profit = (existing.profit || 0) + Number(item.subtotal || 0) - Number(item.unit_cost) * Number(item.quantity || 0); const sale = rows.find((row) => row.id === item.sale_id); if (sale) { const weekday = new Intl.DateTimeFormat('es-AR', { weekday: 'long', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(sale.created_at)); existing.weekdayUnits[weekday] = (existing.weekdayUnits[weekday] || 0) + Number(item.quantity || 0); } products.set(item.product_id, existing); }
  const topProducts = [...products.values()].map((product) => ({ ...product, avgDailyUnits: product.units / daysInRange })).sort((a, b) => b.units - a.units).slice(0, 12);
  const costed = itemRows.filter((item) => item.unit_cost !== null && item.unit_cost !== undefined); const profit = costed.reduce((sum, item) => sum + Number(item.subtotal || 0) - Number(item.unit_cost) * Number(item.quantity || 0), 0);
  const result: DashboardData = { salesCount: rows.length, revenue, average: rows.length ? revenue / rows.length : 0, credit, profit, costedRevenue: costed.reduce((sum, item) => sum + Number(item.subtotal || 0), 0), itemsRevenue: itemRows.reduce((sum, item) => sum + Number(item.subtotal || 0), 0), daily: [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ day, value })), recent: rows.slice(0, 20).map((sale) => ({ id: sale.id, time: sale.created_at, method: sale.payment_method, total: Number(sale.total || 0) })), topProducts, weekdays, hours: [...hours.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([hour, row]) => ({ hour: `${hour}:00`, ...row })), payments: [...payments.entries()].sort(([, a], [, b]) => b.value - a.value).map(([method, row]) => ({ method, ...row })), recommendations: buildRecommendations(topProducts, weekdays), source: 'cloud' };
  return result;
}

export async function getCloudCash(ctx: TenantContext): Promise<CashSummary> { const { data, error } = await ctx.supabase.rpc('open_cash_summary', { target_org: ctx.organizationId, target_location: ctx.locationId }); if (error) throw error; return normalizeCashSummary(data as Record<string, unknown>); }
export async function addCloudCashMovement(ctx: TenantContext, input: { type: CashMovementType; amount: number; note?: string }) { const { data, error } = await ctx.supabase.rpc('add_cash_movement', { target_org: ctx.organizationId, target_location: ctx.locationId, kind: input.type, movement_amount: input.amount, movement_note: input.note || null }); if (error) throw error; return String(data); }
export async function closeCloudCash(ctx: TenantContext, counted: number | null) { const { data, error } = await ctx.supabase.rpc('close_cash_register', { target_org: ctx.organizationId, target_location: ctx.locationId, counted }); if (error) throw error; return data as Record<string, unknown>; }
export async function getCloudAlerts(ctx: TenantContext) { const { data, error } = await ctx.supabase.rpc('stock_alerts', { target_org: ctx.organizationId, target_location: ctx.locationId, days_ahead: 30 }); if (error) throw error; return data as { lowStock: unknown[]; expiring: unknown[] }; }
export async function updateCloudProduct(ctx: TenantContext, id: string, input: { name: string; barcode?: string; brand?: string; price: number; measure?: number; unit?: string; supplierId?: string; cost?: number | null; minStock?: number }) {
  const supplierId = await assertCloudSupplier(ctx, input.supplierId || null);
  const { data, error } = await ctx.supabase.from('products').update({ name: input.name, barcode: input.barcode || null, brand: input.brand || null, price: input.price, measure: input.measure || null, unit: input.unit || null, supplier_id: supplierId, cost: input.cost ?? null, min_stock: input.minStock || 0, updated_at: new Date().toISOString() }).eq('id', id).eq('organization_id', ctx.organizationId).eq('active', true).select('id');
  if (error) throw error; if (!data?.length) throw new Error('El producto no existe en esta cuenta.');
}
export async function deactivateCloudProduct(ctx: TenantContext, id: string) {
  // Se desactiva (no se borra) para no romper el historial de ventas; se libera el código de barras para reutilizarlo.
  const { data, error } = await ctx.supabase.from('products').update({ active: false, barcode: null, updated_at: new Date().toISOString() }).eq('id', id).eq('organization_id', ctx.organizationId).eq('active', true).select('id');
  if (error) throw error; if (!data?.length) throw new Error('El producto no existe en esta cuenta.');
}

const supplierKey = (name?: string) => (name || '').trim().toLocaleLowerCase('es-AR');

/** Devuelve nombre normalizado → id de proveedor, creando los que todavía no existen. */
async function resolveCloudSuppliers(ctx: TenantContext, names: string[]) {
  const wanted = new Map<string, string>(); for (const name of names) { const key = supplierKey(name); if (key && !wanted.has(key)) wanted.set(key, name.trim()); }
  const ids = new Map<string, string>(); if (!wanted.size) return ids;
  const existing = await ctx.supabase.from('suppliers').select('id,name').eq('organization_id', ctx.organizationId); if (existing.error) throw existing.error;
  for (const supplier of existing.data || []) ids.set(supplierKey(supplier.name), supplier.id);
  const missing = [...wanted].filter(([key]) => !ids.has(key)).map(([, name]) => ({ organization_id: ctx.organizationId, name }));
  if (missing.length) { const created = await ctx.supabase.from('suppliers').insert(missing).select('id,name'); if (created.error) throw created.error; for (const supplier of created.data || []) ids.set(supplierKey(supplier.name), supplier.id); }
  return ids;
}

export async function assertCloudSupplier(ctx: TenantContext, supplierId?: string | null) {
  if (!supplierId) return null;
  const { data, error } = await ctx.supabase.from('suppliers').select('id').eq('id', supplierId).eq('organization_id', ctx.organizationId).maybeSingle();
  if (error || !data) throw new Error('El proveedor no existe en esta cuenta.');
  return data.id as string;
}

export async function getCloudBrands(ctx: TenantContext) {
  const { data, error } = await ctx.supabase.rpc('product_brands', { target_org: ctx.organizationId }); if (error) throw error;
  return (data || []).map((row: { brand: string }) => row.brand);
}

export async function updateCloudPrices(ctx: TenantContext, input: PriceUpdateInput): Promise<PriceUpdateResult> {
  if (input.scope === 'supplier') await assertCloudSupplier(ctx, input.supplierId);
  const { data, error } = await ctx.supabase.rpc('update_product_prices', { target_org: ctx.organizationId, scope: input.scope, match_values: input.values, target_supplier: input.scope === 'supplier' ? input.supplierId : null, price_mode: input.mode, amount: input.amount, round_to: input.roundTo, preview: input.preview, target_field: input.field });
  if (error) throw error;
  const result = data as { count: number; items: PriceChange[] };
  return { count: Number(result.count || 0), items: (result.items || []).map((item) => ({ ...item, old_price: Number(item.old_price), new_price: Number(item.new_price), old_cost: item.old_cost === null || item.old_cost === undefined ? null : Number(item.old_cost), new_cost: item.new_cost === null || item.new_cost === undefined ? null : Number(item.new_cost) })), applied: !input.preview };
}

export async function assignCloudSupplier(ctx: TenantContext, input: { scope: 'barcode' | 'brand'; values: string[]; supplierId: string | null }) {
  const supplierId = await assertCloudSupplier(ctx, input.supplierId);
  let ids: string[] = [];
  if (input.scope === 'barcode') {
    for (let i = 0; i < input.values.length; i += 200) { const { data, error } = await ctx.supabase.from('products').select('id').eq('organization_id', ctx.organizationId).eq('active', true).in('barcode', input.values.slice(i, i + 200)); if (error) throw error; ids.push(...(data || []).map((row: { id: string }) => row.id)); }
  } else {
    const brands = new Set(input.values.map((value) => value.trim().toLocaleLowerCase('es-AR')));
    for (let from = 0; ; from += 1000) { const { data, error } = await ctx.supabase.from('products').select('id,brand').eq('organization_id', ctx.organizationId).eq('active', true).not('brand', 'is', null).range(from, from + 999); if (error) throw error; ids.push(...(data || []).filter((row: { brand: string }) => brands.has(row.brand.trim().toLocaleLowerCase('es-AR'))).map((row: { id: string }) => row.id)); if (!data || data.length < 1000) break; }
  }
  ids = [...new Set(ids)];
  for (let i = 0; i < ids.length; i += 200) { const { error } = await ctx.supabase.from('products').update({ supplier_id: supplierId, updated_at: new Date().toISOString() }).eq('organization_id', ctx.organizationId).in('id', ids.slice(i, i + 200)); if (error) throw error; }
  return { count: ids.length };
}
