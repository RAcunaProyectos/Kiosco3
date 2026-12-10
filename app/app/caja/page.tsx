'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, LockKeyhole, Pencil, Plus, RefreshCw, Trash2, WalletCards, X } from 'lucide-react';
import { formatARS } from '@/lib/domain';
import { cashMovementLabels, type CashMovementType, type CashOverview, type RegisterSummary } from '@/lib/cash';
import { getCurrentRegister } from '@/lib/current-register';

const outgoing = new Set<CashMovementType>(['expense', 'withdrawal', 'supplier_payment']);
const parseAmount = (value: string) => Number(value.replace(/\./g, '').replace(',', '.'));
const timeAR = (iso: string) => { const date = new Date(iso.includes('T') || iso.includes('+') ? iso : `${iso.replace(' ', 'T')}Z`); return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
const hourAR = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); };
const diffText = (diff: number) => diff === 0 ? 'Coincide' : `${diff > 0 ? 'Sobran' : 'Faltan'} ${formatARS(Math.abs(diff))}`;

async function post(url: string, body: unknown) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la acción.');
  return data;
}

/** Caja: varias cajas por sucursal, cada una con su arqueo, más la caja general con el total. */
export default function CajaPage() {
  const [data, setData] = useState<CashOverview | null>(null); const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [closingAll, setClosingAll] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const response = await fetch('/api/cash');
    if (response.ok) {
      const next: CashOverview = await response.json(); setData(next);
      setSelected((prev) => next.registers.some((r) => r.registerId === prev) ? prev : (next.registers.find((r) => r.registerId === getCurrentRegister())?.registerId || next.registers[0]?.registerId || null));
    }
    setLoading(false);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void refresh(); }, [refresh]);

  async function manage(body: Record<string, unknown>, ok: string) {
    setMessage(null);
    try { await post('/api/registers', body); setMessage({ ok: true, text: ok }); window.dispatchEvent(new Event('kiosko-cajas-actualizadas')); await refresh(); } catch (e) { setMessage({ ok: false, text: (e as Error).message }); }
  }
  const addRegister = () => { const name = prompt('Nombre de la nueva caja:', `Caja ${(data?.registers.length || 0) + 1}`); if (name !== null) void manage({ action: 'create', name }, `Caja “${name || 'nueva'}” agregada. En el equipo que la use, elegila arriba.`); };

  if (!data) return <div className="empty">{loading ? 'Cargando caja…' : 'No se pudo cargar la caja.'}</div>;
  const multi = data.registers.length > 1;
  const current = data.registers.find((r) => r.registerId === selected) || data.registers[0];
  const openRegisters = data.registers.filter((r) => r.open);

  return <>
    <div className="page-heading"><div><h1>Caja</h1><p>{multi ? `${data.registers.length} cajas · ${openRegisters.length} abiertas` : current?.open ? `Caja abierta · ${current.sales} ${current.sales === 1 ? 'venta' : 'ventas'}` : 'La caja se abre sola con la primera venta o movimiento.'}</p></div>
      <div className="actions" style={{ display: 'flex', gap: 10 }}><button className="btn btn-secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> Actualizar</button>{data.canManage && <button className="btn btn-primary" onClick={addRegister}><Plus size={15} /> Agregar caja</button>}</div></div>
    {message && <p role="status" style={{ color: message.ok ? 'var(--accent-dark)' : 'var(--danger)', fontSize: 13 }}>{message.text}</p>}

    {multi && <section className="panel" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12, flexWrap: 'wrap' }}><div><h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><WalletCards size={19} /> Caja general</h2><p className="panel-subtitle">Lo que está abierto ahora, sumando todas las cajas.</p></div>{openRegisters.length > 0 && <button className="btn btn-primary" onClick={() => setClosingAll(true)}><LockKeyhole size={15} /> Cerrar todas</button>}</div>
      <div className="kpi-grid" style={{ margin: '6px 0 14px' }}>
        <div className="kpi"><span>Efectivo en los cajones</span><strong>{formatARS(data.totals.expectedCash)}</strong><small>esperado entre todas</small></div>
        <div className="kpi"><span>Total vendido</span><strong>{formatARS(data.totals.total)}</strong><small>{data.totals.sales} ventas</small></div>
        <div className="kpi"><span>Transferencia + tarjeta</span><strong>{formatARS(data.totals.transfer + data.totals.card)}</strong><small>fiado {formatARS(data.totals.credit)}</small></div>
      </div>
      <div style={{ overflowX: 'auto' }}><table className="data-table"><thead><tr><th>Caja</th><th>Estado</th><th>Ventas</th><th>Total vendido</th><th>Efectivo esperado</th></tr></thead><tbody>
        {data.registers.map((r) => <tr key={r.registerId} onClick={() => setSelected(r.registerId)} style={{ cursor: 'pointer', background: r.registerId === current?.registerId ? 'var(--accent-soft)' : undefined }}><td><strong>{r.name}</strong></td><td>{r.open ? <span className="badge badge-green">Abierta</span> : <span className="badge" style={{ background: 'var(--bg)', color: 'var(--muted)' }}>Cerrada</span>}</td><td>{r.sales}</td><td>{formatARS(r.total)}</td><td>{formatARS(r.expectedCash)}</td></tr>)}
        <tr style={{ fontWeight: 700 }}><td>Total</td><td></td><td>{data.totals.sales}</td><td>{formatARS(data.totals.total)}</td><td>{formatARS(data.totals.expectedCash)}</td></tr>
      </tbody></table></div>
    </section>}

    {multi && <div role="tablist" aria-label="Elegir caja" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>{data.registers.map((r) => <button key={r.registerId} role="tab" aria-selected={r.registerId === current?.registerId} className={r.registerId === current?.registerId ? 'btn btn-primary' : 'btn btn-secondary'} onClick={() => setSelected(r.registerId)}>{r.name}{r.open ? ' ●' : ''}</button>)}</div>}

    {current && <RegisterPanel key={current.registerId} register={current} multi={multi} canManage={data.canManage} onDone={async (text, ok = true) => { setMessage({ ok, text }); await refresh(); }}
      onRename={() => { const name = prompt('Nuevo nombre de la caja:', current.name); if (name) void manage({ action: 'rename', id: current.registerId, name }, 'Nombre actualizado.'); }}
      onRemove={() => { if (confirm(`¿Eliminar ${current.name}? Sus cierres anteriores se conservan.`)) void manage({ action: 'remove', id: current.registerId }, `${current.name} eliminada.`); }} />}

    <ClosedToday data={data} />
    {closingAll && <CloseAllModal registers={openRegisters} onClose={() => setClosingAll(false)} onDone={async (text) => { setClosingAll(false); setMessage({ ok: true, text }); await refresh(); }} />}
  </>;
}

function RegisterPanel({ register: cash, multi, canManage, onDone, onRename, onRemove }: { register: RegisterSummary; multi: boolean; canManage: boolean; onDone: (text: string, ok?: boolean) => Promise<void>; onRename: () => void; onRemove: () => void }) {
  const [type, setType] = useState<CashMovementType>('expense'); const [amount, setAmount] = useState(''); const [note, setNote] = useState(''); const [saving, setSaving] = useState(false);
  const [counted, setCounted] = useState(''); const [closing, setClosing] = useState(false);
  const label = multi ? cash.name : 'la caja';

  async function addMovement(event: React.FormEvent) {
    event.preventDefault(); const value = parseAmount(amount);
    if (!Number.isFinite(value) || value <= 0) { await onDone('Ingresá un monto mayor a 0.', false); return; }
    setSaving(true);
    try { await post('/api/cash/movements', { type, amount: value, note, registerId: cash.registerId }); setAmount(''); setNote(''); await onDone(`${cashMovementLabels[type]} registrado en ${label}.`); } catch (e) { await onDone((e as Error).message, false); }
    setSaving(false);
  }
  async function closeRegister() {
    const value = counted.trim() ? parseAmount(counted) : null;
    if (value !== null && (!Number.isFinite(value) || value < 0)) { await onDone('El efectivo contado no es válido.', false); return; }
    setClosing(true);
    try { const body = await post('/api/cash', { counted: value, registerId: cash.registerId }); const diff = Number(body.difference || 0); setCounted(''); await onDone(value === null ? `${multi ? cash.name : 'Caja'} cerrada.` : diff === 0 ? `${multi ? cash.name : 'Caja'} cerrada: el efectivo coincide. 👌` : `${multi ? cash.name : 'Caja'} cerrada con ${diff > 0 ? 'sobrante' : 'faltante'} de ${formatARS(Math.abs(diff))}.`); }
    catch (e) { await onDone((e as Error).message, false); }
    setClosing(false);
  }

  const countedValue = counted.trim() ? parseAmount(counted) : null;
  const liveDiff = countedValue !== null && Number.isFinite(countedValue) ? countedValue - cash.expectedCash : null;
  return <>
    <div className="content-grid">
      <section className="panel">
        <div className="kpi-top"><span>{multi ? `${cash.name}: efectivo que debería haber` : 'Efectivo que debería haber en el cajón'}</span>{multi && canManage ? <span style={{ display: 'flex', gap: 2 }}><button className="btn btn-ghost" onClick={onRename} title="Renombrar caja" aria-label="Renombrar caja"><Pencil size={15} /></button><button className="btn btn-ghost" onClick={onRemove} title="Eliminar caja" aria-label="Eliminar caja" style={{ color: 'var(--danger)' }}><Trash2 size={15} /></button></span> : <WalletCards size={18} color="var(--accent-dark)" />}</div>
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
        <div className="field" style={{ marginTop: 22 }}><label htmlFor="counted">Efectivo contado en {label} (arqueo)</label><input id="counted" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Contá el cajón y escribí el total (opcional)" />
          {liveDiff !== null && <small style={{ color: liveDiff === 0 ? 'var(--accent-dark)' : 'var(--danger)', fontWeight: 700 }}>{liveDiff === 0 ? 'Coincide con lo esperado.' : diffText(liveDiff)}</small>}</div>
        <button className="btn btn-primary" onClick={() => void closeRegister()} disabled={!cash.open || closing}><LockKeyhole size={15} /> {closing ? 'Cerrando…' : `Cerrar ${multi ? cash.name : 'caja'}`}</button>
        {!cash.open && <p style={{ marginTop: 10, fontSize: 12, color: 'var(--muted)' }}>No hay nada para cerrar todavía.</p>}
      </section>

      <section className="panel">
        <h2>Registrar movimiento</h2><p className="panel-subtitle">Anotá lo que sale o entra del cajón{multi ? ` de ${cash.name}` : ''} para que el cierre dé bien.</p>
        <form onSubmit={(e) => void addMovement(e)}>
          <div className="field"><label htmlFor="mtype">Tipo</label><select id="mtype" value={type} onChange={(e) => setType(e.target.value as CashMovementType)}>{(Object.keys(cashMovementLabels) as CashMovementType[]).map((key) => <option key={key} value={key}>{cashMovementLabels[key]}</option>)}</select></div>
          <div className="field"><label htmlFor="mamount">Monto</label><input id="mamount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Ej: 15000" required /></div>
          <div className="field"><label htmlFor="mnote">Detalle (opcional)</label><input id="mnote" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={type === 'supplier_payment' ? 'Ej: Distribuidora Sur, factura 123' : type === 'expense' ? 'Ej: artículos de limpieza' : type === 'withdrawal' ? 'Ej: retiro de la dueña' : 'Ej: cambio inicial'} /></div>
          <button className="btn btn-secondary" style={{ width: '100%' }} disabled={saving}>{saving ? 'Guardando…' : 'Registrar'}</button>
        </form>
        <h3 style={{ margin: '22px 0 6px', fontSize: 14 }}>Movimientos de {multi ? cash.name : 'esta caja'}</h3>
        {cash.movements.length ? <div>{cash.movements.map((m) => <div key={String(m.id)} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>{outgoing.has(m.type) ? <ArrowDownCircle size={16} color="var(--danger)" /> : <ArrowUpCircle size={16} color="var(--accent-dark)" />}<div style={{ flex: 1 }}><strong>{cashMovementLabels[m.type]}</strong>{m.note ? ` · ${m.note}` : ''}<small style={{ display: 'block', color: 'var(--muted)' }}>{timeAR(m.createdAt)}</small></div><strong style={{ color: outgoing.has(m.type) ? 'var(--danger)' : 'var(--accent-dark)' }}>{outgoing.has(m.type) ? '−' : '+'}{formatARS(m.amount)}</strong></div>)}</div> : <div className="empty">Sin movimientos todavía.</div>}
      </section>
    </div>
    {!multi && cash.lastClosed && <section className="panel" style={{ marginTop: 20 }}><h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={18} color="var(--accent-dark)" /> Último cierre</h2><p className="panel-subtitle">{timeAR(cash.lastClosed.closedAt)} · {cash.lastClosed.sales} ventas · total vendido {formatARS(cash.lastClosed.total)}</p>
      <div className="cash-breakdown"><CashLine label="Efectivo esperado" value={cash.lastClosed.expectedCash} /><CashLine label="Efectivo contado" value={cash.lastClosed.counted ?? cash.lastClosed.expectedCash} />{cash.lastClosed.difference !== null && cash.lastClosed.difference !== 0 && <CashLine label={cash.lastClosed.difference > 0 ? 'Sobrante' : 'Faltante'} value={cash.lastClosed.difference} strong />}<CashLine label="Gastos y pagos" value={-(cash.lastClosed.expenses + cash.lastClosed.supplierPayments)} /><CashLine label="Retiros" value={-cash.lastClosed.withdrawals} /></div></section>}
  </>;
}

/** Cierre general del día: lo que cerró cada caja y el total. */
function ClosedToday({ data }: { data: CashOverview }) {
  if (!data.closedToday.length || data.registers.length < 2) return null;
  const t = data.closedTodayTotals;
  return <section className="panel" style={{ marginTop: 20 }}>
    <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CheckCircle2 size={18} color="var(--accent-dark)" /> Cierres de hoy</h2>
    <p className="panel-subtitle">Lo que cerró cada caja y el total general del día.</p>
    <div style={{ overflowX: 'auto' }}><table className="data-table"><thead><tr><th>Caja</th><th>Hora</th><th>Vendido</th><th>Efectivo esperado</th><th>Efectivo contado</th><th>Diferencia</th></tr></thead><tbody>
      {data.closedToday.map((c, i) => <tr key={`${c.registerId}-${i}`}><td><strong>{c.name}</strong></td><td>{hourAR(c.closedAt)}</td><td>{formatARS(c.total)}</td><td>{formatARS(c.expectedCash)}</td><td>{formatARS(Number(c.counted ?? c.expectedCash))}</td><td style={{ color: Number(c.difference || 0) === 0 ? 'var(--accent-dark)' : 'var(--danger)', fontWeight: 700 }}>{diffText(Number(c.difference || 0))}</td></tr>)}
      <tr style={{ fontWeight: 700, background: 'var(--bg)' }}><td>Total general</td><td></td><td>{formatARS(t.total)}</td><td>{formatARS(t.expectedCash)}</td><td>{formatARS(t.counted)}</td><td style={{ color: t.difference === 0 ? 'var(--accent-dark)' : 'var(--danger)' }}>{diffText(t.difference)}</td></tr>
    </tbody></table></div>
  </section>;
}

/** Cerrar todas las cajas abiertas de una vez, con el arqueo de cada una. */
function CloseAllModal({ registers, onClose, onDone }: { registers: RegisterSummary[]; onClose: () => void; onDone: (text: string) => Promise<void> }) {
  const [counts, setCounts] = useState<Record<string, string>>({}); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  const values = registers.map((r) => { const raw = counts[r.registerId]?.trim(); const v = raw ? parseAmount(raw) : null; return { r, v, diff: v !== null && Number.isFinite(v) ? v - r.expectedCash : null }; });
  const totalExpected = registers.reduce((s, r) => s + r.expectedCash, 0);
  const totalCounted = values.reduce((s, x) => s + (x.v ?? x.r.expectedCash), 0);
  async function submit() {
    if (values.some((x) => x.v !== null && (!Number.isFinite(x.v) || x.v < 0))) { setError('Revisá los montos contados.'); return; }
    setSaving(true); setError('');
    const failed: string[] = [];
    for (const x of values) { try { await post('/api/cash', { counted: x.v, registerId: x.r.registerId }); } catch { failed.push(x.r.name); } }
    setSaving(false);
    if (failed.length) { setError(`No se pudo cerrar: ${failed.join(', ')}.`); return; }
    const diff = totalCounted - totalExpected;
    await onDone(`Cerraste ${registers.length} cajas. Efectivo total ${formatARS(totalCounted)}${diff === 0 ? ' 👌' : ` (${diff > 0 ? 'sobrante' : 'faltante'} de ${formatARS(Math.abs(diff))})`}.`);
  }
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Cerrar todas las cajas"><div className="modal-card" style={{ maxWidth: 520 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>Cerrar todas las cajas</h2><button className="btn btn-ghost" onClick={onClose} aria-label="Cerrar"><X size={16} /></button></div>
    <p className="panel-subtitle">Contá el efectivo de cada cajón. Si dejás uno vacío, se toma el esperado.</p>
    {values.map(({ r, diff }) => <div key={r.registerId} className="field"><label htmlFor={`ca-${r.registerId}`}>{r.name} · esperado {formatARS(r.expectedCash)}</label><input id={`ca-${r.registerId}`} inputMode="decimal" value={counts[r.registerId] || ''} onChange={(e) => setCounts({ ...counts, [r.registerId]: e.target.value })} placeholder="Efectivo contado" />{diff !== null && <small style={{ color: diff === 0 ? 'var(--accent-dark)' : 'var(--danger)', fontWeight: 700 }}>{diffText(diff)}</small>}</div>)}
    <div className="cash-breakdown"><CashLine label="Total esperado" value={totalExpected} /><CashLine label="Total contado" value={totalCounted} strong /></div>
    {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}
    <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => void submit()} disabled={saving}>{saving ? 'Cerrando…' : `Cerrar ${registers.length} cajas`}</button>
  </div></div>;
}

function CashLine({ label, value, strong }: { label: string; value: number; strong?: boolean }) { return <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 14, fontWeight: strong ? 700 : undefined }}><span>{label}</span><strong style={{ color: value < 0 ? 'var(--danger)' : undefined }}>{value < 0 ? '−' : ''}{formatARS(Math.abs(value))}</strong></div>; }
