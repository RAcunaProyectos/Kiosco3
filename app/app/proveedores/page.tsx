import { TablePage } from '@/components/table-page';
import { getCloudSuppliers } from '@/lib/cloud-store';
import { getTenantContext } from '@/lib/tenant';
import { getSuppliers } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export default async function SuppliersPage() { const tenant = await getTenantContext(); const rows = tenant ? await getCloudSuppliers(tenant) : getSuppliers(); return <TablePage title="Proveedores" subtitle="Contactos de tus proveedores" action="Nuevo proveedor" createEndpoint="/api/suppliers" createFields={[{ name: 'name', label: 'Nombre', required: true }, { name: 'phone', label: 'Teléfono', required: false }]} searchPlaceholder="Buscar proveedor…" empty="Todavía no hay proveedores." columns={[{ key: 'name', label: 'Proveedor' }, { key: 'phone', label: 'Teléfono' }, { key: 'status', label: 'Estado' }]} rows={rows.map((supplier: any) => ({ id: supplier.id, name: supplier.name, phone: supplier.phone || '—', status: 'Activo' }))} />; }
