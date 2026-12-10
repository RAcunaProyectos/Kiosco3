export type Role = 'owner' | 'manager' | 'cashier' | 'viewer';
export type PaymentMethod = 'Efectivo' | 'Tarjeta' | 'Transferencia' | 'Fiado';
export type Product = { id: string|number; barcode?: string; name: string; brand?: string; price: number; stock: number; minStock: number; measure?: number; unit?: string; discount?: number; minDiscountQty?: number };
export type CartItem = Product & { quantity: number; subtotal: number };
export const formatARS = (value: number) => new Intl.NumberFormat('es-AR', { style:'currency', currency:'ARS', maximumFractionDigits:0 }).format(value);
export const formatPresentation = (measure?: number|string|null, unit?: string|null) => { const numericMeasure = Number(measure); const amount = Number.isFinite(numericMeasure) && numericMeasure > 0 ? new Intl.NumberFormat('es-AR', { maximumFractionDigits: 3 }).format(numericMeasure) : ''; const normalizedUnit = unit?.trim() || ''; return [amount, normalizedUnit].filter(Boolean).join(' '); };
export function calculateLine(product: Product, quantity: number) { const discount = product.discount && product.minDiscountQty && quantity >= product.minDiscountQty ? product.discount / 100 : 0; return Math.round(product.price * quantity * (1 - discount)); }
export function calculateCartTotal(items: CartItem[]) { return items.reduce((sum, item) => sum + item.subtotal, 0); }
