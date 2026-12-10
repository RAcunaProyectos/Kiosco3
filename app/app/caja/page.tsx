'use client';

import { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, LockKeyhole, RefreshCw, WalletCards } from 'lucide-react';
import { formatARS } from '@/lib/domain';
import { cashMovementLabels, type CashMovementType, type CashSummary } from '@/lib/cash';

const empty: CashSummary = { open: false, cash: 0, transfer: 0, card: 0, credit: 0, total: 0, sales: 0, expenses: 0, withdrawals: 0, deposits: 0, supplierPayments: 0, expectedCash: 0, opening: 0, movements: [], lastClosed: null };
const outgoing = new Set<CashMovementType>(['expense', 'withdrawal', 'supplier_payment']);
const parseAmount = (value: string) => Number(value.replace(/\./g, '').replace(',', '.'));
const timeAR = (iso: string) => { const date = new Date(iso.includes('T') || iso.includes('+') ? iso : `${iso.replace(' ', 'T')}Z`); return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };

export default function CajaPage() {
  const [cash, setCash] = useState<CashSummary>(empty); const [loading, setLoading] = useState(true);
  const [type, setType] = useState<CashMovementType>('expense'); const [amount, setAmount] = useState(''); const [note, setNote] = useState(''); const [saving, setSaving] = useState(false);
  const [counted, setCounted] = useState(''); const [closing, setClosing] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function refresh() { setLoading(true); const response = await fetch('/api/cash'); if (response.ok) setCash(await response.json()); setLoading(false); }
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refresh(); }, []);

  async function addMovement(event: React.FormEvent) {
    event.preventDefault(); const value = parseAmount(amount);
    if (!Number.isFinite(value) || value <= 0) { setMessage({ ok: false, text: 'Ingresá un monto mayor a 0.' }); return; }
    setSaving(true); setMessage(null);
    const response = await fetch('/api/cash/movements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, amount: value, note }) });
    const body = await response.json().catch(() => ({}));
    if (response.ok) { setMessage({ ok: true, text: `${cashMovementLabels[type]} registrado.` }); setAmount(''); setNote(''); await refresh(); } else setMessage({ ok: false, text: body.error || 'No se pudo registrar.' });
    setSaving(false);
  }

  async function closeRegister() {
    const value = counted.trim() ? parseAmount(counted) : null;
    if (value !== null && (!Number.isFinite(value) || value < 0)) { setMessage({ ok: false, text: 'El efectivo contado no es válido.' }); return; }
    setClosing(true); setMessage(null);
    const response = await fetch('/api/cash', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ counted: value }) });
    const body = await response.json().catch(() => ({}));
    if (response.ok) { const diff = Number(body.difference || 0); setMessage({ ok: true, text: value === null ? 'Caja cerrada.' : diff === 0 ? 'Caja cerrada: el efectivo coincide. 👌' : `Caja cerrada con ${diff > 0 ? 'sobrante' : 'faltante'} de ${formatARS(Math.abs(diff))}.` }); setCounted(''); await refresh(); }
    else setMessage({ ok: false, text: body.error || 'No se pudo cerrar la caja.' });
    setClosing(false);
  }

  const countedValue = counted.trim() ? parseAmount(counted) : null;
  const liveDiff = countedValue !== null && Number.isFinite(countedValue) ? countedValue - cash.expectedCash : null;
  return <>
    <div className="page-heading"><div><h1>Caja</h1><p>{cash.open ? `Caja abierta · ${cash.sales} ${cash.sales === 1 ? 'venta' : 'ventas'} · ${cash.movements.length} movimientos` : 'La caja se abre sola con la primera venta o movimiento.'}</p></div><button className="btn btn-secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> Actualizar</button></div>
    {message && <p role="status" style={{ color: message.ok ? 'var(--accent-dark)' : 'var(--danger)', fontSize: 13 }}>{message.text}</p>}
    <div className="content-grid">
      <section className="panel">
        <div className="kpi-top"><span>Efectivo que debería haber en el cajón</span><WalletCards size={18} color="var(--accent-dark)" /></div>
        <strong style={{ display: 'block', fontSize: 40, margin: '12px 0 4px' }}>{formatARS(cash.expectedCash)}</strong>
        <p className="panel-subtitle">Ventas en efectivo + ingresos − gastos − retiros − pagos a proveedores</p>
        <div className="cash-breakdown">
          <CashLine label="Ventas en efectivo" value={cash.cash} />
          {cash.deposits > 0 && <CashLine label="Ingresos de efectivo" value={cash.deposits} />}
          {cash.expenses > 0 && <CashLine label="Gastos" value={-cash.expenses} />}
          {cash.supplierPayments > 0 && <CashLine label="Pagos a proveedores" value={-cash.supplierPayments} />}
          {cash.withdrawals > 0 && <CashLine label="Retiros" value={-cash.withdrawals} />}
        </div>
        <h3 style={{ margin: '22px 0 4px', fontSize: 14 }}>Otros medios (no van al cajón)</h3>
        <div className="cash-breakdown" style={{ marginTop: 4 }}><CashLine label="Transferencia" value={cash.transfer} /><CashLine label="Tarjeta" value={cash.card} /><CashLine label="Fiado" value={cash.credit} /><CashLine label="Total vendido" value={cash.total} strong /></div>
        <div className="field" style={{ marginTop: 22 }}><label htmlFor="counted">Efectivo contado (arqueo)</label><input id="counted" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Contá el cajón y escribí el total (opcional)" />
          {liveDiff !== null && <small style={{ color: liveDiff === 0 ? 'var(--accent-dark)' : 'var(--danger)', fontWeight: 700 }}>{liveDiff === 0 ? 'Coincide con lo esperado.' : `${liveDiff > 0 ? 'Sobran' : 'Faltan'} ${formatARS(Math.abs(liveDiff))}`}</small>}</div>
        <button className="btn btn-primary" onClick={() => void closeRegister()} disabled={!cash.open || closing}><LockKeyhole size={15} /> {closing ? 'Cerrando…' : 'Cerrar caja'}</button>
        {!cash.open && <p style={{ marginTop: 10, fontSize: 12, color: 'var(--muted)' }}>No hay nada para cerrar todavía.</p>}
      </section>

      <section className="panel">
        <h2>Registrar movimiento</h2><p className="panel-subtitle">Anotá lo que sale o entra del cajón para que el cierre dé bien.</p>
        <form onSubmit={(e) => void addMovement(e)}>
          <div className="field"><label htmlFor="mtype">Tipo</label><select id="mtype" value={type} onChange={(e) => setType(e.target.value as CashMovementType)}>{(Object.keys(cashMovementLabels) as CashMovementType[]).map((key) => <option key={key} value={key}>{cashMovementLabels[key]}</option>)}</select></div>
          <div className="field"><label htmlFor="mamount">Monto</label><input id="mamount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Ej: 15000" required /></div>
          <div className="field"><label htmlFor="mnote">Detalle (opcional)</label><input id="mnote" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={type === 'supplier_payment' ? 'Ej: Distribuidora Sur, factura 123' : type === 'expense' ? 'Ej: artículos de limpieza' : type === 'withdrawal' ? 'Ej: retiro de la dueña' : 'Ej: cambio inicial'} /></div>
          <button className="btn btn-secondary" style={{ width: '100%' }} disabled={saving}>{saving ? 'Guardando…' : 'Registrar'}</button>
        </form>
        <h3 style={{ margin: '22px 0 6px', fontSize: 14 }}>Movimientos de esta caja</h3>
        {cash.movements.length ? <div>{cash.movements.map((m) => <div key={String(m.id)} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>{outgoing.has(m.type) ? <ArrowDownCircle size={16} color="var(--danger)" /> : <ArrowUpCircle size={16} color="var(--accent-dark)" />}<div style={{ flex: 1 }}><strong>{cashMovementLabels[m.type]}</strong>{m.note ? ` · ${m.note}` : ''}<small style={{ display: 'block', color: 'var(--muted)' }}>{timeAR(m.createdAt)}</small></div><strong style={{ color: outgoing.has(m.type) ? 'var(--danger)' : 'var(--accent-dark)' }}>{outgoing.has(m.type) ? '−' : '+'}{formatARS(m.amount)}</strong></div>)}</div> : <div className="empty">Sin movimientos todavía.</div>}
      </section>
    </div>

    {cash.lastClosed && <section className="panel" style={{ marginTop: 20 }}><h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={18} color="var(--accent-dark)" /> Último cierre</h2><p className="panel-subtitle">{timeAR(cash.lastClosed.closedAt)} · {cash.lastClosed.sales} ventas · total vendido {formatARS(cash.lastClosed.total)}</p>
      <div className="cash-breakdown"><CashLine label="Efectivo esperado" value={cash.lastClosed.expectedCash} /><CashLine label="Efectivo contado" value={cash.lastClosed.counted ?? cash.lastClosed.expectedCash} />{cash.lastClosed.difference !== null && cash.lastClosed.difference !== 0 && <CashLine label={cash.lastClosed.difference > 0 ? 'Sobrante' : 'Faltante'} value={cash.lastClosed.difference} strong />}<CashLine label="Gastos y pagos" value={-(cash.lastClosed.expenses + cash.lastClosed.supplierPayments)} /><CashLine label="Retiros" value={-cash.lastClosed.withdrawals} /></div></section>}
  </>;
}

function CashLine({ label, value, strong }: { label: string; value: number; strong?: boolean }) { return <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 14, fontWeight: strong ? 700 : undefined }}><span>{label}</span><strong style={{ color: value < 0 ? 'var(--danger)' : undefined }}>{value < 0 ? '−' : ''}{formatARS(Math.abs(value))}</strong></div>; }
