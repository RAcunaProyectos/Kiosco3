import path from 'node:path';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { buildRecommendations, weekdayLabels, type DashboardData, type DashboardProduct } from '@/lib/analytics';
import { computeNewPrice, type PriceScope, type PriceUpdateInput, type PriceUpdateResult } from '@/lib/pricing';

type Db = InstanceType<typeof Database>;
let db: Db | null | undefined;

function getDb() {
  if (db !== undefined) return db;
  try {
    const dataDir = path.resolve(process.cwd(), '.data');
    const devPath = path.join(dataDir, 'kiosco-empty.db');
    fs.mkdirSync(dataDir, { recursive: true });
    db = new Database(devPath);
    db.pragma('foreign_keys = ON');
    db.exec(`
      create table if not exists productos (id integer primary key autoincrement, codigo_barra text unique, nombre text not null, marca text, precio real not null default 0, medida real, unidad_medida text);
      create table if not exists comerciante (id integer primary key autoincrement, nombre text not null, telefono text, dias_visita text);
      create table if not exists clientes (id integer primary key autoincrement, nombre text not null, saldo real not null default 0);
      create table if not exists stock (id integer primary key autoincrement, id_producto integer not null references productos(id), id_comerciante integer references comerciante(id), lote integer, fecha_vencimiento text, cantidad integer not null default 0, created_at text not null default current_timestamp);
      create table if not exists pagos (id integer primary key autoincrement, metodo_pago text not null, monto_total real not null, cliente_id integer references clientes(id), pagado integer not null default 1, tipo text not null default 'VENTA', fecha text not null default current_timestamp);
      create table if not exists movimientos (id integer primary key autoincrement, id_pago integer not null references pagos(id), id_producto integer not null references productos(id), cantidad integer not null, precio_unitario real not null, subtotal real not null, created_at text not null default current_timestamp);
      create table if not exists local_sale_keys (idempotency_key text primary key, payment_id integer not null, created_at text not null default current_timestamp);
      create table if not exists cierres_caja (id integer primary key autoincrement, cerrado_at text not null default current_timestamp, ventas integer not null, efectivo real not null, transferencia real not null, tarjeta real not null, fiado real not null, total real not null);
    `);
    try { db.exec('alter table cierres_caja add column ultimo_pago_id integer not null default 0'); } catch { /* la columna ya existe */ }
    try { db.exec('alter table productos add column medida real'); } catch { /* la columna ya existe */ }
    try { db.exec('alter table productos add column unidad_medida text'); } catch { /* la columna ya existe */ }
    try { db.exec('alter table productos add column id_comerciante integer references comerciante(id)'); } catch { /* la columna ya existe */ }
  } catch {
    db = null;
  }
  return db;
}

export type { DashboardData } from '@/lib/analytics';

function emptyDashboard(): DashboardData {
  return { salesCount: 0, revenue: 0, average: 0, credit: 0, daily: [], recent: [], topProducts: [], weekdays: [], hours: [], payments: [], recommendations: [{ level: 'info', title: 'Todavía no hay datos suficientes', detail: 'Registrá ventas para que el sistema detecte patrones del kiosco.' }], source: 'local-empty' };
}

export function getDashboardData(): DashboardData {
  const sqlite = getDb();
  if (!sqlite) return emptyDashboard();
  const now = new Date(); const to = now.toISOString().slice(0, 10); const from = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
  return getSummaryByRange(from, to);
}

export function getSummaryByRange(from: string, to: string): DashboardData {
  const sqlite = getDb();
  if (!sqlite) return emptyDashboard();
  const totals = sqlite.prepare("select count(*) as count, coalesce(sum(monto_total),0) as revenue from pagos where lower(tipo)='venta' and date(fecha) between date(?) and date(?)").get(from, to) as { count: number; revenue: number };
  const credit = sqlite.prepare("select coalesce(sum(monto_total),0) as credit from pagos where lower(tipo)='venta' and lower(metodo_pago)='fiado' and date(fecha) between date(?) and date(?)").get(from, to) as { credit: number };
  const daily = sqlite.prepare("select date(fecha) as day, coalesce(sum(monto_total),0) as value from pagos where lower(tipo)='venta' and date(fecha) between date(?) and date(?) group by date(fecha) order by day").all(from, to) as { day: string; value: number }[];
  const recent = sqlite.prepare("select id, metodo_pago, monto_total, fecha from pagos where lower(tipo)='venta' and date(fecha) between date(?) and date(?) order by fecha desc limit 20").all(from, to) as { id: number; metodo_pago: string; monto_total: number; fecha: string }[];
  const products = sqlite.prepare("select p.id,p.nombre as name,coalesce(p.marca,'') as brand,p.medida as measure,p.unidad_medida as unit,sum(m.cantidad) as units,sum(m.subtotal) as revenue,coalesce((select sum(s.cantidad) from stock s where s.id_producto=p.id),0) as stock from movimientos m join pagos pa on pa.id=m.id_pago join productos p on p.id=m.id_producto where lower(pa.tipo)='venta' and date(pa.fecha) between date(?) and date(?) group by p.id order by units desc limit 12").all(from, to) as { id: number; name: string; brand: string; measure: number | null; unit: string | null; units: number; revenue: number; stock: number }[];
  const daysInRange = Math.max(1, Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1);
  const weekdayRows = sqlite.prepare("select strftime('%w',pa.fecha) as dow,coalesce(sum(pa.monto_total),0) as value,count(distinct pa.id) as sales from pagos pa where lower(pa.tipo)='venta' and date(pa.fecha) between date(?) and date(?) group by strftime('%w',pa.fecha)").all(from, to) as { dow: string; value: number; sales: number }[];
  const weekdayUnits = sqlite.prepare("select m.id_producto as product_id,strftime('%w',pa.fecha) as dow,sum(m.cantidad) as units from movimientos m join pagos pa on pa.id=m.id_pago where lower(pa.tipo)='venta' and date(pa.fecha) between date(?) and date(?) group by m.id_producto,strftime('%w',pa.fecha)").all(from, to) as { product_id: number; dow: string; units: number }[];
  const hours = sqlite.prepare("select strftime('%H',pa.fecha) as hour,coalesce(sum(pa.monto_total),0) as value,count(*) as sales from pagos pa where lower(pa.tipo)='venta' and date(pa.fecha) between date(?) and date(?) group by strftime('%H',pa.fecha) order by hour").all(from, to) as { hour: string; value: number; sales: number }[];
  const payments = sqlite.prepare("select lower(metodo_pago) as method,coalesce(sum(monto_total),0) as value,count(*) as sales from pagos where lower(tipo)='venta' and date(fecha) between date(?) and date(?) group by lower(metodo_pago) order by value desc").all(from, to) as { method: string; value: number; sales: number }[];
  const enriched: DashboardProduct[] = products.map((product) => {
    const byDay: Record<string, number> = {}; for (const row of weekdayUnits.filter((item) => item.product_id === product.id)) byDay[weekdayLabels[Number(row.dow)]] = Number(row.units || 0);
    return { id: String(product.id), name: product.name, brand: product.brand || '', measure: product.measure, unit: product.unit, units: Number(product.units || 0), revenue: Number(product.revenue || 0), stock: Number(product.stock || 0), avgDailyUnits: Number(product.units || 0) / daysInRange, weekdayUnits: byDay };
  });
  const weekdays = weekdayLabels.map((day, index) => { const row = weekdayRows.find((item) => Number(item.dow) === index); return { day, value: Number(row?.value || 0), sales: Number(row?.sales || 0) }; });
  return { salesCount: Number(totals.count || 0), revenue: Number(totals.revenue || 0), average: totals.count ? Number(totals.revenue) / Number(totals.count) : 0, credit: Number(credit.credit || 0), daily, recent: recent.map((row) => ({ id: `#V-${row.id}`, time: row.fecha, method: row.metodo_pago, total: Number(row.monto_total) })), topProducts: enriched, weekdays, hours: hours.map((row) => ({ hour: `${row.hour}:00`, value: Number(row.value || 0), sales: Number(row.sales || 0) })), payments: payments.map((row) => ({ method: row.method, value: Number(row.value || 0), sales: Number(row.sales || 0) })), recommendations: buildRecommendations(enriched, weekdays), source: 'local-empty' };
}

export function getProductPage(query = '', page = 1, pageSize = 25) { const sqlite = getDb(); if (!sqlite) return { rows: [], total: 0, page, pageSize }; const like = `%${query}%`; const where = query ? 'where nombre like ? or marca like ? or codigo_barra like ?' : ''; const args = query ? [like, like, like] : []; const total = (sqlite.prepare(`select count(*) as count from productos ${where}`).get(...args) as { count: number }).count; const rows = sqlite.prepare(`select id,codigo_barra as barcode,nombre as name,marca as brand,precio as price,medida as measure,unidad_medida as unit,(select nombre from comerciante c where c.id=productos.id_comerciante) as supplier,coalesce((select sum(cantidad) from stock s where s.id_producto=productos.id),0) as stock from productos ${where} order by nombre limit ? offset ?`).all(...args, pageSize, (page - 1) * pageSize); return { rows, total, page, pageSize }; }

type ProductInput = { name: string; barcode?: string; brand?: string; price?: number; measure?: number; unit?: string; supplier?: string };

/** Busca un proveedor por nombre (sin distinguir mayúsculas) y lo crea si no existe. */
function localSupplierId(sqlite: Db, name?: string) {
  const clean = name?.trim(); if (!clean) return null;
  const existing = sqlite.prepare('select id from comerciante where lower(nombre)=lower(?)').get(clean) as { id: number } | undefined;
  if (existing) return existing.id;
  return Number(sqlite.prepare('insert into comerciante (nombre) values (?)').run(clean).lastInsertRowid);
}

function localSupplierExists(sqlite: Db, supplierId?: string) {
  if (!supplierId) return null;
  const row = sqlite.prepare('select id from comerciante where id=?').get(Number(supplierId)) as { id: number } | undefined;
  if (!row) throw new Error('El proveedor no existe');
  return row.id;
}

export function createProduct(input: { name: string; barcode?: string; brand?: string; price: number; measure?: number; unit?: string; supplierId?: string }) { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); const supplierId = localSupplierExists(sqlite, input.supplierId); const result = sqlite.prepare('insert into productos (nombre,codigo_barra,marca,precio,medida,unidad_medida,id_comerciante) values (?,?,?,?,?,?,?)').run(input.name.trim(), input.barcode?.trim() || null, input.brand?.trim() || null, input.price, input.measure || null, input.unit?.trim() || null, supplierId); return String(result.lastInsertRowid); }
export function importProducts(rows: ProductInput[]) { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); let created = 0; let updated = 0; const transaction = sqlite.transaction(() => { for (const row of rows) { const name = row.name.trim(); if (!name) continue; const barcode = row.barcode?.trim() || null; const supplierId = localSupplierId(sqlite, row.supplier); const existing = barcode ? sqlite.prepare('select id from productos where codigo_barra=?').get(barcode) as { id: number } | undefined : sqlite.prepare('select id from productos where lower(nombre)=lower(?)').get(name) as { id: number } | undefined; if (existing) { sqlite.prepare('update productos set nombre=?,codigo_barra=coalesce(?,codigo_barra),marca=coalesce(?,marca),precio=coalesce(?,precio),medida=coalesce(?,medida),unidad_medida=coalesce(?,unidad_medida),id_comerciante=coalesce(?,id_comerciante) where id=?').run(name, barcode, row.brand?.trim() || null, Number.isFinite(row.price) ? row.price : null, Number.isFinite(row.measure) ? row.measure : null, row.unit?.trim() || null, supplierId, existing.id); updated++; } else { sqlite.prepare('insert into productos (nombre,codigo_barra,marca,precio,medida,unidad_medida,id_comerciante) values (?,?,?,?,?,?,?)').run(name, barcode, row.brand?.trim() || null, Number.isFinite(row.price) ? row.price : 0, Number.isFinite(row.measure) ? row.measure : null, row.unit?.trim() || null, supplierId); created++; } } }); transaction(); return { created, updated }; }

export function getBrands() {
  const sqlite = getDb(); if (!sqlite) return [];
  return (sqlite.prepare("select distinct trim(marca) as brand from productos where trim(coalesce(marca,''))<>'' order by 1 collate nocase").all() as { brand: string }[]).map((row) => row.brand);
}

/** Productos alcanzados por un filtro de código(s), marca, proveedor o todos. */
function localProductsInScope(sqlite: Db, scope: PriceScope, values: string[], supplierId?: string) {
  const base = 'select id,nombre as name,codigo_barra as barcode,marca as brand,precio as price from productos';
  if (scope === 'all') return sqlite.prepare(`${base} order by nombre`).all() as LocalScopedProduct[];
  if (scope === 'supplier') return sqlite.prepare(`${base} where id_comerciante=? order by nombre`).all(Number(supplierId)) as LocalScopedProduct[];
  if (!values.length) return [];
  const marks = values.map(() => '?').join(',');
  if (scope === 'barcode') return sqlite.prepare(`${base} where codigo_barra in (${marks}) order by nombre`).all(...values) as LocalScopedProduct[];
  return sqlite.prepare(`${base} where lower(trim(marca)) in (${marks}) order by nombre`).all(...values.map((value) => value.trim().toLowerCase())) as LocalScopedProduct[];
}
type LocalScopedProduct = { id: number; name: string; barcode: string | null; brand: string | null; price: number };

export function updateLocalPrices(input: PriceUpdateInput): PriceUpdateResult {
  const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible');
  const changes = localProductsInScope(sqlite, input.scope, input.values, input.supplierId).map((product) => ({ id: product.id, name: product.name, barcode: product.barcode, brand: product.brand, old_price: Number(product.price || 0), new_price: computeNewPrice(Number(product.price || 0), input.mode, input.amount, input.roundTo) }));
  if (!input.preview && changes.length) { const update = sqlite.prepare('update productos set precio=? where id=?'); sqlite.transaction(() => { for (const change of changes) update.run(change.new_price, change.id); })(); }
  return { count: changes.length, items: changes.slice(0, 200), applied: !input.preview };
}

export function assignLocalSupplier(input: { scope: 'barcode' | 'brand'; values: string[]; supplierId: string | null }) {
  const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible');
  const supplierId = input.supplierId ? localSupplierExists(sqlite, input.supplierId) : null;
  const products = localProductsInScope(sqlite, input.scope, input.values);
  const update = sqlite.prepare('update productos set id_comerciante=? where id=?');
  sqlite.transaction(() => { for (const product of products) update.run(supplierId, product.id); })();
  return { count: products.length };
}
export function createStock(input: { productId: number; lot?: number; expiry?: string; quantity: number }) { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); if (!sqlite.prepare('select id from productos where id=?').get(input.productId)) throw new Error('El producto no existe'); const result = sqlite.prepare('insert into stock (id_producto,lote,fecha_vencimiento,cantidad) values (?,?,?,?)').run(input.productId, input.lot || null, input.expiry || null, input.quantity); return String(result.lastInsertRowid); }
export function getCustomers() { const sqlite = getDb(); if (!sqlite) return []; return sqlite.prepare('select id,nombre as name,saldo as balance from clientes order by nombre').all() as { id: number; name: string; balance: number }[]; }
export function createCustomer(input: { name: string }) { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); const result = sqlite.prepare('insert into clientes (nombre) values (?)').run(input.name.trim()); return String(result.lastInsertRowid); }
export function recordCustomerPayment(input: { customerId: number; amount: number }) { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); const customer = sqlite.prepare('select saldo from clientes where id=?').get(input.customerId) as { saldo: number } | undefined; if (!customer) throw new Error('El cliente no existe'); if (input.amount <= 0 || input.amount > Number(customer.saldo || 0)) throw new Error('El importe supera el saldo pendiente'); const transaction = sqlite.transaction(() => { sqlite.prepare('update clientes set saldo=saldo-? where id=?').run(input.amount, input.customerId); const payment = sqlite.prepare("insert into pagos (metodo_pago,monto_total,cliente_id,pagado,tipo) values ('Efectivo',?,?,1,'COBRO_FIADO')").run(input.amount, input.customerId); return String(payment.lastInsertRowid); }); return transaction(); }
export function getSuppliers() { const sqlite = getDb(); if (!sqlite) return []; return sqlite.prepare('select id,nombre as name,telefono as phone,dias_visita as visit from comerciante order by nombre').all() as { id: number; name: string; phone: string; visit: string }[]; }
export function createSupplier(input: { name: string; phone?: string; visit?: string }) { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); const result = sqlite.prepare('insert into comerciante (nombre,telefono,dias_visita) values (?,?,?)').run(input.name.trim(), input.phone?.trim() || null, input.visit?.trim() || null); return String(result.lastInsertRowid); }
export function getSales() { const sqlite = getDb(); if (!sqlite) return []; return sqlite.prepare("select id,fecha as date,metodo_pago as method,monto_total as total,pagado as paid from pagos where lower(tipo)='venta' order by fecha desc limit 100").all() as { id: number; date: string; method: string; total: number; paid: number }[]; }
export function getCashSummary() { const sqlite = getDb(); if (!sqlite) return { cash: 0, transfer: 0, card: 0, credit: 0, total: 0, sales: 0, lastClosedAt: null, lastClosed: null, canClose: false }; const last = sqlite.prepare('select cerrado_at as closedAt, ultimo_pago_id as lastPaymentId, ventas, efectivo, transferencia, tarjeta, fiado, total from cierres_caja order by id desc limit 1').get() as { closedAt: string; lastPaymentId: number; ventas: number; efectivo: number; transferencia: number; tarjeta: number; fiado: number; total: number } | undefined; const rows = sqlite.prepare("select lower(metodo_pago) as method, coalesce(sum(monto_total),0) as amount, count(*) as sales from pagos where lower(tipo)='venta' and id>? group by lower(metodo_pago)").all(last?.lastPaymentId || 0) as { method: string; amount: number; sales: number }[]; const amount = (method: string) => Number(rows.find((row) => row.method === method)?.amount || 0); const sales = rows.reduce((sum, row) => sum + Number(row.sales || 0), 0); const cash = amount('efectivo'); const transfer = amount('transferencia'); const card = amount('tarjeta'); const credit = amount('fiado'); const lastClosed = last ? { closedAt: last.closedAt, sales: Number(last.ventas), cash: Number(last.efectivo), transfer: Number(last.transferencia), card: Number(last.tarjeta), credit: Number(last.fiado), total: Number(last.total) } : null; return { cash, transfer, card, credit, total: cash + transfer + card + credit, sales, lastClosedAt: last?.closedAt || null, lastClosed, canClose: sales > 0 }; }
export function closeCash() { const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible'); const summary = getCashSummary(); if (!summary.canClose) throw new Error('No hay ventas para cerrar la caja.'); const lastPayment = sqlite.prepare("select max(id) as id from pagos where lower(tipo)='venta'").get() as { id: number }; const result = sqlite.prepare('insert into cierres_caja (ultimo_pago_id,ventas,efectivo,transferencia,tarjeta,fiado,total) values (?,?,?,?,?,?,?)').run(lastPayment.id, summary.sales, summary.cash, summary.transfer, summary.card, summary.credit, summary.total); return { id: String(result.lastInsertRowid), ...summary }; }
export function getStockPage(query = '') { const sqlite = getDb(); if (!sqlite) return []; const like = `%${query}%`; return sqlite.prepare("select s.id,p.nombre as name,s.lote as lot,s.fecha_vencimiento as expiry,s.cantidad as quantity,coalesce(c.nombre,'Sin proveedor') as supplier from stock s join productos p on p.id=s.id_producto left join comerciante c on c.id=s.id_comerciante where p.nombre like ? or coalesce(p.marca,'') like ? order by p.nombre,s.fecha_vencimiento").all(like, like) as { id: number; name: string; lot: number; expiry: string; quantity: number; supplier: string }[]; }

export function recordLocalSale(input: { paymentMethod: string; total: number; customerId?: number; idempotencyKey: string; items: { productId: number; unitPrice: number; quantity: number; subtotal: number }[] }) {
  const sqlite = getDb(); if (!sqlite) throw new Error('Base local no disponible');
  const existing = sqlite.prepare('select payment_id from local_sale_keys where idempotency_key=?').get(input.idempotencyKey) as { payment_id: number } | undefined; if (existing) return { id: String(existing.payment_id), idempotent: true };
  const transaction = sqlite.transaction(() => { const method = input.paymentMethod === 'credit' ? 'Fiado' : input.paymentMethod === 'cash' ? 'Efectivo' : input.paymentMethod === 'card' ? 'Tarjeta' : 'Transferencia'; const payment = sqlite.prepare("insert into pagos (metodo_pago,monto_total,cliente_id,pagado,tipo) values (?,?,?,?, 'VENTA')").run(method, input.total, input.customerId || null, input.paymentMethod !== 'credit' ? 1 : 0);
    for (const item of input.items) { const lots = sqlite.prepare('select id,cantidad from stock where id_producto=? and cantidad>0 order by fecha_vencimiento is null, fecha_vencimiento, created_at').all(item.productId) as { id: number; cantidad: number }[]; if (lots.reduce((sum, lot) => sum + lot.cantidad, 0) < item.quantity) throw new Error(`Stock insuficiente para producto ${item.productId}`); sqlite.prepare('insert into movimientos (id_pago,id_producto,cantidad,precio_unitario,subtotal) values (?,?,?,?,?)').run(payment.lastInsertRowid, item.productId, item.quantity, item.unitPrice, item.subtotal); let remaining = item.quantity; for (const lot of lots) { if (remaining <= 0) break; const used = Math.min(remaining, lot.cantidad); sqlite.prepare('update stock set cantidad=cantidad-? where id=?').run(used, lot.id); remaining -= used; } }
    if (input.paymentMethod === 'credit' && input.customerId) sqlite.prepare('update clientes set saldo=coalesce(saldo,0)+? where id=?').run(input.total, input.customerId); sqlite.prepare('insert into local_sale_keys(idempotency_key,payment_id) values (?,?)').run(input.idempotencyKey, payment.lastInsertRowid); return String(payment.lastInsertRowid); });
  return { id: transaction(), idempotent: false };
}
