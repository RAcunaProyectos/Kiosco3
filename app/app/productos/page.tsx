import { PriceTools } from '@/components/price-tools';
import { TablePage } from '@/components/table-page';
import { getCloudBrands, getCloudProducts, getCloudSuppliers } from '@/lib/cloud-store';
import { toProductRow, type ProductRecord } from '@/lib/product-rows';
import { getTenantContext } from '@/lib/tenant';
import { getBrands, getProductPage, getSuppliers } from '@/lib/local-store';

export const dynamic = 'force-dynamic';

export default async function ProductsPage() {
  const tenant = await getTenantContext();
  const [catalog, brands, suppliers] = tenant ? await Promise.all([getCloudProducts(tenant, '', 1, 25), getCloudBrands(tenant), getCloudSuppliers(tenant)]) : [getProductPage('', 1, 25), getBrands(), getSuppliers()];
  const supplierOptions = suppliers.map((supplier: { id: string | number; name: string }) => ({ value: String(supplier.id), label: supplier.name }));
  return <TablePage
    title="Productos"
    subtitle={`${catalog.total.toLocaleString('es-AR')} productos cargados · cargá el costo para ver cuánto ganás con cada uno`}
    action="Nuevo producto" createEndpoint="/api/products" editEndpoint="/api/products" deleteLabel="Eliminar producto"
    createFields={[
      { name: 'name', label: 'Nombre', required: true },
      { name: 'barcode', label: 'Código de barras', type: 'barcode', required: false },
      { name: 'brand', label: 'Marca', required: false },
      { name: 'supplierId', label: 'Proveedor', required: false, options: supplierOptions },
      { name: 'cost', label: 'Costo (lo que te sale)', type: 'number', required: false, hint: 'Opcional. Sirve para calcular tu ganancia y remarcar por margen.' },
      { name: 'price', label: 'Precio de venta', type: 'number', required: true },
      { name: 'minStock', label: 'Stock mínimo', type: 'number', step: '1', required: false, hint: 'Te avisamos cuando quede esta cantidad o menos.' },
      { name: 'measure', label: 'Tamaño / cantidad', type: 'number', required: false },
      { name: 'unit', label: 'Unidad (ml, L, gr, kg…)', required: false },
    ]}
    extraActions={<PriceTools brands={brands} suppliers={suppliers} />}
    exportCsv importCsvEndpoint="/api/products/import" remoteSearchEndpoint="/api/products"
    searchPlaceholder="Buscar por nombre, marca o código de barras…" empty="Todavía no hay productos. Creá el primero para empezar."
    columns={[{ key: 'name', label: 'Producto' }, { key: 'presentation', label: 'Presentación' }, { key: 'barcode', label: 'Código' }, { key: 'brand', label: 'Marca' }, { key: 'supplier', label: 'Proveedor' }, { key: 'cost', label: 'Costo' }, { key: 'price', label: 'Precio' }, { key: 'margin', label: 'Margen' }, { key: 'stock', label: 'Stock' }, { key: 'status', label: 'Estado' }]}
    rows={catalog.rows.map((p) => toProductRow(p as ProductRecord))}
  />;
}
