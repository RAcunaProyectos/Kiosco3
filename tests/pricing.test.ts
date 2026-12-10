import { describe, expect, it } from 'vitest';
import { computeNewPrice, parseBarcodes, priceUpdateSchema } from '../lib/pricing';

describe('actualización de precios', () => {
  it('sube por porcentaje sin redondeo', () => { expect(computeNewPrice(1000, 'percent', 3.5)).toBe(1035); expect(computeNewPrice(999, 'percent', 1)).toBe(1008.99); });
  it('baja por porcentaje', () => { expect(computeNewPrice(1000, 'percent', -10)).toBe(900); });
  it('redondea hacia arriba al múltiplo elegido', () => { expect(computeNewPrice(1000, 'percent', 1, 10)).toBe(1010); expect(computeNewPrice(1234, 'percent', 1, 50)).toBe(1250); expect(computeNewPrice(1000, 'percent', 1, 100)).toBe(1100); });
  it('no sube de más por error de coma flotante', () => { expect(computeNewPrice(100, 'percent', 10, 10)).toBe(110); expect(computeNewPrice(200, 'percent', 10, 1)).toBe(220); });
  it('respeta el precio fijo tal cual', () => { expect(computeNewPrice(1000, 'fixed', 1499.999)).toBe(1500); expect(computeNewPrice(1000, 'fixed', 750)).toBe(750); });
  it('separa códigos pegados de varias formas y quita repetidos', () => { expect(parseBarcodes('779001, 779002\n779003;779001  779004')).toEqual(['779001', '779002', '779003', '779004']); });
  it('valida el pedido', () => {
    expect(priceUpdateSchema.safeParse({ scope: 'brand', values: [], mode: 'percent', amount: 5 }).success).toBe(false);
    expect(priceUpdateSchema.safeParse({ scope: 'supplier', mode: 'percent', amount: 5 }).success).toBe(false);
    expect(priceUpdateSchema.safeParse({ scope: 'all', mode: 'percent', amount: -100 }).success).toBe(false);
    expect(priceUpdateSchema.safeParse({ scope: 'all', mode: 'percent', amount: 0 }).success).toBe(false);
    expect(priceUpdateSchema.safeParse({ scope: 'all', mode: 'percent', amount: 2 }).success).toBe(true);
  });
});
