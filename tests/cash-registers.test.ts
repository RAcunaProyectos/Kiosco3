import { describe, expect, it } from 'vitest';
import { buildOverview, normalizeCashOverview, sumTotals, type RegisterSummary } from '../lib/cash';

const base = { transfer: 0, card: 0, credit: 0, expenses: 0, withdrawals: 0, deposits: 0, supplierPayments: 0, opening: 0, movements: [], lastClosed: null };
const reg = (id: string, cash: number, total: number, open = true): RegisterSummary => ({ ...base, registerId: id, name: id, open, cash, total, sales: 1, expectedCash: cash });

describe('caja general', () => {
  it('suma solo las cajas abiertas', () => {
    const o = buildOverview([reg('Caja 1', 1000, 1500), reg('Caja 2', 2000, 2000), reg('Caja 3', 999, 999, false)], [], true);
    expect(o.totals.expectedCash).toBe(3000); expect(o.totals.total).toBe(3500); expect(o.totals.sales).toBe(2);
  });
  it('total de cierres del día', () => {
    const closed = [{ ...reg('Caja 1', 1000, 1500), closedAt: 'x', counted: 900, difference: -100 }, { ...reg('Caja 2', 2000, 2000), closedAt: 'y', counted: null, difference: 0 }];
    const o = buildOverview([], closed, true);
    expect(o.closedTodayTotals).toEqual({ total: 3500, counted: 2900, expectedCash: 3000, difference: -100 });
  });
  it('sumTotals de lista vacía da ceros', () => { expect(sumTotals([]).expectedCash).toBe(0); });
  it('normaliza la respuesta de Supabase (numeric como texto)', () => {
    const o = normalizeCashOverview({ registers: [{ registerId: 'a', name: 'Caja 1', open: true, cash: '500', total: '800', sales: 2, expectedCash: '500', movements: [] }], closedToday: [{ registerId: 'a', name: 'Caja 1', closedAt: '2026-12-10T10:00:00Z', total: '100', expectedCash: '100', counted: '90', difference: '-10' }] });
    expect(o.totals.expectedCash).toBe(500); expect(o.closedToday[0]).toMatchObject({ name: 'Caja 1', counted: 90, difference: -10 });
  });
});
