import { TablePage } from '@/components/table-page';
import { getCloudStock } from '@/lib/cloud-store';
import { getTenantContext } from '@/lib/tenant';
import { getStockPage } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export default async function StockPage() {
  const tenant = await getTenantContext(); const rows = tenant ? await getCloudStock(tenant) : getStockPage();
  return <TablePage title="Stock e inventario" subtitle="Cargá cantidades, lotes y vencimientos" action="Agregar stock" createEndpoint="/api/stock" createFields={[{ name: 'productId', label: 'Producto', required: true, searchEndpoint: '/api/products' }, { name: 'lot', label: 'Lote', type: 'number', required: false }, { name: 'expiry', label: 'Vencimiento', type: 'date', required: false }, { name: 'quantity', label: 'Cantidad', type: 'number', required: true }]} searchPlaceholder="Buscar producto o lote…" empty="Todavía no hay stock cargado." columns={[{ key: 'name', label: 'Producto' }, { key: 'lot', label: 'Lote' }, { key: 'expiry', label: 'Vencimiento' }, { key: 'quantity', label: 'Cantidad' }, { key: 'supplier', label: 'Proveedor' }, { key: 'status', label: 'Estado' }]} rows={rows.map((row: any) => ({ id: row.id, name: row.name, lot: row.lot || '—', expiry: row.expiry || '—', quantity: `${row.quantity} u.`, supplier: row.supplier, status: row.quantity > 0 ? 'Activo' : 'Sin stock' }))} />;
}
