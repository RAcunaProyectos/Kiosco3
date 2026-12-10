import { formatPresentation } from '@/lib/domain';
import { marginPercent } from '@/lib/pricing';

export type ProductRecord = { id: string | number; name: string; barcode?: string | null; brand?: string | null; price?: number | string | null; cost?: number | string | null; min_stock?: number | null; measure?: number | string | null; unit?: string | null; supplier?: string | null; supplier_id?: string | number | null; stock?: number | string | null };

const formatPercent = (value: number) => `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(value)}%`;

/** Convierte un producto de la API en una fila de la tabla de Productos (con los datos para editarlo). */
export function toProductRow(p: ProductRecord): Record<string, string | number> {
  const price = Number(p.price || 0); const cost = p.cost === null || p.cost === undefined || p.cost === '' ? null : Number(p.cost);
  const stock = Number(p.stock || 0); const minStock = Number(p.min_stock || 0); const margin = marginPercent(price, cost);
  const status = stock <= 0 ? 'Sin stock' : minStock > 0 && stock <= minStock ? 'Bajo mínimo' : 'Activo';
  return {
    id: String(p.id), name: p.name, presentation: formatPresentation(p.measure as number, p.unit) || '—', barcode: p.barcode || '—', brand: p.brand || '—', supplier: p.supplier || '—',
    cost: cost === null ? '—' : cost, price, margin: margin === null ? '—' : formatPercent(margin), stock: `${stock} u.`, status,
    _edit: JSON.stringify({ name: p.name, barcode: p.barcode || '', brand: p.brand || '', supplierId: p.supplier_id ? String(p.supplier_id) : '', cost: cost ?? '', price, minStock: minStock || '', measure: p.measure ?? '', unit: p.unit || '' }),
  };
}
