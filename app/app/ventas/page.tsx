import { TablePage } from '@/components/table-page';
import { getCloudSales } from '@/lib/cloud-store';
import { getTenantContext } from '@/lib/tenant';
import { getSales } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export default async function SalesPage() { const tenant = await getTenantContext(); const rows = tenant ? await getCloudSales(tenant) : getSales(); return <TablePage title="Ventas" subtitle="Historial de operaciones, comprobantes y cobros" action="Nueva venta" searchPlaceholder="Buscar por número o medio…" columns={[{ key: 'id', label: 'Operación' }, { key: 'date', label: 'Fecha y hora' }, { key: 'method', label: 'Medio' }, { key: 'total', label: 'Total' }, { key: 'status', label: 'Estado' }]} rows={rows.map((sale: any) => ({ id: sale.id, date: sale.date, method: sale.method, total: Number(sale.total || 0), status: sale.paid ? 'Completada' : 'Pendiente' }))} />; }
