import { z } from 'zod';

export const cashMovementTypes = ['expense', 'withdrawal', 'deposit', 'supplier_payment'] as const;
export type CashMovementType = (typeof cashMovementTypes)[number];
export const cashMovementLabels: Record<CashMovementType, string> = { expense: 'Gasto', withdrawal: 'Retiro', deposit: 'Ingreso de efectivo', supplier_payment: 'Pago a proveedor' };

export const cashMovementSchema = z.object({ type: z.enum(cashMovementTypes), amount: z.coerce.number().finite().positive('Ingresá un monto mayor a 0.').max(1_000_000_000), note: z.string().trim().max(200).optional(), registerId: z.string().trim().max(64).optional() });
export const cashCloseSchema = z.object({ counted: z.coerce.number().finite().min(0).max(1_000_000_000).nullable().optional(), registerId: z.string().trim().max(64).optional() });

export type CashTotals = { cash: number; transfer: number; card: number; credit: number; total: number; sales: number; expenses: number; withdrawals: number; deposits: number; supplierPayments: number; expectedCash: number; opening: number };
export type CashMovement = { id: string | number; type: CashMovementType; amount: number; note: string | null; createdAt: string };
export type CashClosed = CashTotals & { closedAt: string; counted: number | null; difference: number | null };
export type CashSummary = CashTotals & { open: boolean; movements: CashMovement[]; lastClosed: CashClosed | null };

/** Efectivo que debería haber en el cajón: lo inicial + ventas en efectivo + ingresos − gastos − retiros − pagos. */
export function expectedCash(t: Pick<CashTotals, 'opening' | 'cash' | 'deposits' | 'expenses' | 'withdrawals' | 'supplierPayments'>) {
  return t.opening + t.cash + t.deposits - t.expenses - t.withdrawals - t.supplierPayments;
}

const num = (value: unknown) => Number(value || 0);
/** Normaliza el JSON que devuelven las funciones de Supabase (los numeric llegan como texto o número). */
export function normalizeCashSummary(raw: Record<string, unknown>): CashSummary {
  const totals = (r: Record<string, unknown>): CashTotals => ({ cash: num(r.cash), transfer: num(r.transfer), card: num(r.card), credit: num(r.credit), total: num(r.total), sales: num(r.sales), expenses: num(r.expenses), withdrawals: num(r.withdrawals), deposits: num(r.deposits), supplierPayments: num(r.supplierPayments), expectedCash: num(r.expectedCash), opening: num(r.opening) });
  const last = raw.lastClosed as Record<string, unknown> | null;
  return { ...totals(raw), open: Boolean(raw.open), movements: ((raw.movements as Record<string, unknown>[]) || []).map((m) => ({ id: String(m.id), type: m.type as CashMovementType, amount: num(m.amount), note: (m.note as string) || null, createdAt: String(m.createdAt) })), lastClosed: last ? { ...totals(last), closedAt: String(last.closedAt), counted: last.counted === null || last.counted === undefined ? null : num(last.counted), difference: last.difference === null || last.difference === undefined ? null : num(last.difference) } : null };
}

// ---------- Varias cajas ----------
export type CashRegister = { id: string; name: string };
export type RegisterSummary = CashSummary & { registerId: string; name: string };
export type RegisterClosing = CashClosed & { registerId: string; name: string };
/** Todas las cajas de la sucursal: cada una con lo suyo + total general + cierres de hoy. */
export type CashOverview = { registers: RegisterSummary[]; closedToday: RegisterClosing[]; totals: CashTotals; closedTodayTotals: { total: number; counted: number; expectedCash: number; difference: number }; canManage: boolean };

export const registerActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), name: z.string().trim().max(40).optional() }),
  z.object({ action: z.literal('rename'), id: z.string().min(1), name: z.string().trim().min(1, 'Poné un nombre.').max(40) }),
  z.object({ action: z.literal('remove'), id: z.string().min(1) }),
]);

const TOTAL_KEYS = ['cash', 'transfer', 'card', 'credit', 'total', 'sales', 'expenses', 'withdrawals', 'deposits', 'supplierPayments', 'expectedCash', 'opening'] as const;
/** Suma los totales de varias cajas (para la caja general). */
export function sumTotals(list: CashTotals[]): CashTotals {
  const out = Object.fromEntries(TOTAL_KEYS.map((k) => [k, 0])) as CashTotals;
  for (const t of list) for (const k of TOTAL_KEYS) out[k] += Number(t[k] || 0);
  return out;
}

export function buildOverview(registers: RegisterSummary[], closedToday: RegisterClosing[], canManage: boolean): CashOverview {
  return {
    registers, closedToday, canManage,
    totals: sumTotals(registers.filter((r) => r.open)),
    closedTodayTotals: closedToday.reduce((acc, c) => ({ total: acc.total + c.total, counted: acc.counted + Number(c.counted ?? c.expectedCash), expectedCash: acc.expectedCash + c.expectedCash, difference: acc.difference + Number(c.difference || 0) }), { total: 0, counted: 0, expectedCash: 0, difference: 0 }),
  };
}

/** Normaliza el JSON de cash_overview (Supabase). */
export function normalizeCashOverview(raw: Record<string, unknown>): CashOverview {
  const registers = ((raw.registers as Record<string, unknown>[]) || []).map((r) => ({ ...normalizeCashSummary(r), registerId: String(r.registerId), name: String(r.name || 'Caja') }));
  const closedToday = ((raw.closedToday as Record<string, unknown>[]) || []).map((c) => {
    const n = normalizeCashSummary({ ...c, lastClosed: c }).lastClosed as CashClosed;
    return { ...n, registerId: String(c.registerId), name: String(c.name || 'Caja') };
  });
  return buildOverview(registers, closedToday, true);
}
