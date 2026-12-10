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

import { computePriceChange, marginPercent } from '../lib/pricing';
import { expectedCash } from '../lib/cash';

describe('costo y margen', () => {
  const base = { roundTo: 0 };
  it('fija el precio según el margen sobre el costo y redondea', () => {
    expect(computePriceChange({ price: 1000, cost: 700 }, { ...base, mode: 'margin', field: 'price', amount: 40 })).toEqual({ price: 980, cost: 700 });
    expect(computePriceChange({ price: 1000, cost: 700 }, { mode: 'margin', field: 'price', amount: 40, roundTo: 50 })).toEqual({ price: 1000, cost: 700 });
  });
  it('omite margen y cambio de costo si no hay costo cargado', () => {
    expect(computePriceChange({ price: 1000, cost: null }, { ...base, mode: 'margin', field: 'price', amount: 40 })).toBeNull();
    expect(computePriceChange({ price: 1000, cost: null }, { ...base, mode: 'percent', field: 'cost', amount: 10 })).toBeNull();
  });
  it('sube costo y precio juntos manteniendo el margen', () => {
    expect(computePriceChange({ price: 1400, cost: 1000 }, { ...base, mode: 'percent', field: 'both', amount: 10 })).toEqual({ price: 1540, cost: 1100 });
    expect(marginPercent(1540, 1100)).toBeCloseTo(40);
  });
  it('cambia solo el costo sin tocar el precio', () => {
    expect(computePriceChange({ price: 1400, cost: 1000 }, { ...base, mode: 'percent', field: 'cost', amount: 8 })).toEqual({ price: 1400, cost: 1080 });
    expect(computePriceChange({ price: 1400, cost: null }, { ...base, mode: 'fixed', field: 'cost', amount: 900 })).toEqual({ price: 1400, cost: 900 });
  });
  it('sube solo el precio y conserva el costo', () => {
    expect(computePriceChange({ price: 1000, cost: 600 }, { mode: 'percent', field: 'price', amount: 3, roundTo: 10 })).toEqual({ price: 1030, cost: 600 });
  });
  it('no calcula margen sin costo', () => { expect(marginPercent(100, null)).toBeNull(); expect(marginPercent(100, 0)).toBeNull(); });
});

describe('caja', () => {
  it('calcula el efectivo esperado en el cajón', () => {
    expect(expectedCash({ opening: 0, cash: 50000, deposits: 5000, expenses: 3000, withdrawals: 20000, supplierPayments: 10000 })).toBe(22000);
  });
});
