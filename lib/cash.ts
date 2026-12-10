import { z } from 'zod';

export const cashMovementTypes = ['expense', 'withdrawal', 'deposit', 'supplier_payment'] as const;
export type CashMovementType = (typeof cashMovementTypes)[number];
export const cashMovementLabels: Record<CashMovementType, string> = { expense: 'Gasto', withdrawal: 'Retiro', deposit: 'Ingreso de efectivo', supplier_payment: 'Pago a proveedor' };

export const cashMovementSchema = z.object({ type: z.enum(cashMovementTypes), amount: z.coerce.number().finite().positive('Ingresá un monto mayor a 0.').max(1_000_000_000), note: z.string().trim().max(200).optional() });
export const cashCloseSchema = z.object({ counted: z.coerce.number().finite().min(0).max(1_000_000_000).nullable().optional() });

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
