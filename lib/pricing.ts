import { z } from 'zod';

export const priceScopes = ['barcode', 'brand', 'supplier', 'all'] as const;
export type PriceScope = (typeof priceScopes)[number];
/** percent: sube/baja un %; fixed: valor exacto (solo por código); margin: precio = costo + margen %. */
export type PriceMode = 'percent' | 'fixed' | 'margin';
/** Qué se cambia: el precio de venta, el costo, o ambos (mantiene el margen). */
export type PriceField = 'price' | 'cost' | 'both';

/** Pedido de actualización masiva de precios, validado igual en modo local y en la nube. */
export const priceUpdateSchema = z.object({
  scope: z.enum(priceScopes),
  values: z.array(z.string().trim().min(1)).max(5000).default([]),
  supplierId: z.string().trim().optional(),
  mode: z.enum(['percent', 'fixed', 'margin']),
  field: z.enum(['price', 'cost', 'both']).default('price'),
  amount: z.coerce.number().finite(),
  roundTo: z.coerce.number().finite().min(0).max(10000).default(0),
  preview: z.boolean().default(true),
}).superRefine((input, ctx) => {
  if ((input.scope === 'barcode' || input.scope === 'brand') && !input.values.length) ctx.addIssue({ code: 'custom', message: input.scope === 'barcode' ? 'Ingresá al menos un código de barras.' : 'Elegí una marca.' });
  if (input.scope === 'supplier' && !input.supplierId) ctx.addIssue({ code: 'custom', message: 'Elegí un proveedor.' });
  if (input.mode === 'percent' && (input.amount <= -100 || input.amount > 1000)) ctx.addIssue({ code: 'custom', message: 'El porcentaje debe estar entre -99,99% y 1000%.' });
  if (input.mode === 'percent' && input.amount === 0) ctx.addIssue({ code: 'custom', message: 'Ingresá un porcentaje distinto de 0.' });
  if (input.mode === 'margin' && (input.amount < 0 || input.amount > 1000)) ctx.addIssue({ code: 'custom', message: 'El margen debe estar entre 0% y 1000%.' });
  if (input.mode === 'fixed' && input.amount < 0) ctx.addIssue({ code: 'custom', message: 'El valor no puede ser negativo.' });
  if (input.mode === 'fixed' && input.field === 'both') ctx.addIssue({ code: 'custom', message: 'Elegí si el valor exacto es el precio o el costo.' });
});
export type PriceUpdateInput = z.infer<typeof priceUpdateSchema>;

export type PriceChange = { id: string | number; name: string; barcode?: string | null; brand?: string | null; old_price: number; new_price: number; old_cost?: number | null; new_cost?: number | null };
export type PriceUpdateResult = { count: number; items: PriceChange[]; applied: boolean };

const roundUp = (value: number, roundTo: number) => {
  // Se corrige el error de coma flotante antes de redondear hacia arriba (110.00000001 → 110).
  const clean = Math.round(value * 1e6) / 1e6;
  return roundTo > 0 ? Math.ceil(clean / roundTo) * roundTo : Math.round(clean * 100) / 100;
};
const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * Calcula el precio nuevo. Con porcentaje se puede redondear hacia arriba al múltiplo
 * elegido (p. ej. $10) como se acostumbra en los kioscos; el precio fijo se respeta tal cual.
 */
export function computeNewPrice(oldPrice: number, mode: 'percent' | 'fixed', amount: number, roundTo = 0) {
  if (mode === 'fixed') return Math.max(0, cents(amount));
  return Math.max(0, roundUp(oldPrice * (1 + amount / 100), roundTo));
}

/**
 * Precio y costo nuevos de un producto, o null si el cambio no aplica (p. ej. margen sin costo cargado).
 * Debe coincidir con public.update_product_prices (supabase/migrations/0003_cost_alerts_cash.sql).
 */
export function computePriceChange(product: { price: number; cost: number | null }, input: Pick<PriceUpdateInput, 'mode' | 'field' | 'amount' | 'roundTo'>) {
  const { mode, field, amount, roundTo } = input;
  const hasCost = product.cost !== null && product.cost !== undefined;
  if (mode === 'margin') {
    if (!hasCost) return null;
    return { price: Math.max(0, roundUp((product.cost as number) * (1 + amount / 100), roundTo)), cost: product.cost };
  }
  if (field === 'cost' && mode !== 'fixed' && !hasCost) return null;
  const factor = 1 + amount / 100;
  const price = field === 'cost' ? product.price : mode === 'fixed' ? Math.max(0, cents(amount)) : Math.max(0, roundUp(product.price * factor, roundTo));
  const cost = field === 'price' ? product.cost : mode === 'fixed' ? Math.max(0, cents(amount)) : hasCost ? Math.max(0, cents((product.cost as number) * factor)) : null;
  return { price, cost };
}

/** Margen de ganancia sobre el costo, en %. */
export function marginPercent(price: number, cost: number | null | undefined) {
  if (cost === null || cost === undefined || cost <= 0) return null;
  return ((price - cost) / cost) * 100;
}

/** Separa códigos de barras pegados con comas, espacios, punto y coma o saltos de línea. */
export function parseBarcodes(text: string) {
  return [...new Set(text.split(/[\s,;]+/).map((code) => code.trim()).filter(Boolean))];
}
