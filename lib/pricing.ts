import { z } from 'zod';

export const priceScopes = ['barcode', 'brand', 'supplier', 'all'] as const;
export type PriceScope = (typeof priceScopes)[number];
export type PriceMode = 'percent' | 'fixed';

/** Pedido de actualización masiva de precios, validado igual en modo local y en la nube. */
export const priceUpdateSchema = z.object({
  scope: z.enum(priceScopes),
  values: z.array(z.string().trim().min(1)).max(5000).default([]),
  supplierId: z.string().trim().optional(),
  mode: z.enum(['percent', 'fixed']),
  amount: z.coerce.number().finite(),
  roundTo: z.coerce.number().finite().min(0).max(10000).default(0),
  preview: z.boolean().default(true),
}).superRefine((input, ctx) => {
  if ((input.scope === 'barcode' || input.scope === 'brand') && !input.values.length) ctx.addIssue({ code: 'custom', message: input.scope === 'barcode' ? 'Ingresá al menos un código de barras.' : 'Elegí una marca.' });
  if (input.scope === 'supplier' && !input.supplierId) ctx.addIssue({ code: 'custom', message: 'Elegí un proveedor.' });
  if (input.mode === 'percent' && (input.amount <= -100 || input.amount > 1000)) ctx.addIssue({ code: 'custom', message: 'El porcentaje debe estar entre -99,99% y 1000%.' });
  if (input.mode === 'percent' && input.amount === 0) ctx.addIssue({ code: 'custom', message: 'Ingresá un porcentaje distinto de 0.' });
  if (input.mode === 'fixed' && input.amount < 0) ctx.addIssue({ code: 'custom', message: 'El precio no puede ser negativo.' });
});
export type PriceUpdateInput = z.infer<typeof priceUpdateSchema>;

export type PriceChange = { id: string | number; name: string; barcode?: string | null; brand?: string | null; old_price: number; new_price: number };
export type PriceUpdateResult = { count: number; items: PriceChange[]; applied: boolean };

/**
 * Calcula el precio nuevo. Con porcentaje se puede redondear hacia arriba al múltiplo
 * elegido (p. ej. $10) como se acostumbra en los kioscos; el precio fijo se respeta tal cual.
 * Debe coincidir con public.update_product_prices (supabase/migrations/0002_price_updates.sql).
 */
export function computeNewPrice(oldPrice: number, mode: PriceMode, amount: number, roundTo = 0) {
  if (mode === 'fixed') return Math.max(0, Math.round(amount * 100) / 100);
  const raw = oldPrice * (1 + amount / 100);
  // Se corrige el error de coma flotante antes de redondear hacia arriba (110.00000001 → 110).
  const clean = Math.round(raw * 1e6) / 1e6;
  const value = roundTo > 0 ? Math.ceil(clean / roundTo) * roundTo : Math.round(clean * 100) / 100;
  return Math.max(0, value);
}

/** Separa códigos de barras pegados con comas, espacios, punto y coma o saltos de línea. */
export function parseBarcodes(text: string) {
  return [...new Set(text.split(/[\s,;]+/).map((code) => code.trim()).filter(Boolean))];
}
