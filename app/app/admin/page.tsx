'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, CalendarPlus, Check, ChevronDown, ChevronUp, Copy, KeyRound, Plus, RefreshCw, Search, UserPlus, X } from 'lucide-react';

type AdminUser = { id: string; email: string; name: string; role: string; lastSignIn: string | null; blocked: boolean };
type Account = { id: string; name: string; notes: string; createdAt: string; endsAt: string | null; status: string; daysLeft: number; expired: boolean; users: AdminUser[] };
type Credentials = { title: string; email: string; password: string; extra?: string };

const fmt = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
const roleName = (r: string) => r === 'owner' ? 'Dueño' : r === 'manager' ? 'Encargado' : 'Empleado';

function statusBadge(a: Account) {
  if (a.status === 'paused') return <span className="badge badge-red">Suspendida</span>;
  if (a.expired) return <span className="badge badge-red">{a.endsAt ? 'Vencida' : 'Sin activar'}</span>;
  if (a.daysLeft <= 15) return <span className="badge" style={{ background: '#fff4dd', color: '#9a6a14' }}>Vence en {a.daysLeft} {a.daysLeft === 1 ? 'día' : 'días'}</span>;
  return <span className="badge badge-green">Activa · {a.daysLeft} días</span>;
}

async function call(url: string, method: string, body?: unknown) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la acción.');
  return data;
}

/** Panel del administrador de la plataforma: alta de clientes, vencimientos y usuarios. */
export default function AdminPage() {
  const [rows, setRows] = useState<Account[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<'all' | 'soon' | 'expired'>('all');
  const [creating, setCreating] = useState(false); const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [busy, setBusy] = useState('');

  const load = useCallback(async () => { setLoading(true); setError(''); try { const data = await call('/api/admin/accounts', 'GET'); setRows(data.rows || []); } catch (e) { setError((e as Error).message); } finally { setLoading(false); } }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function act(key: string, fn: () => Promise<void>) { setBusy(key); setError(''); try { await fn(); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(''); } }
  const extend = (a: Account, months: number, days = 0) => act(`${a.id}-ext`, async () => { await call(`/api/admin/accounts/${a.id}`, 'PATCH', { action: 'extend', months, days }); });
  const setDate = (a: Account) => { const until = prompt(`Nueva fecha de vencimiento para ${a.name} (AAAA-MM-DD):`, (a.endsAt || new Date().toISOString()).slice(0, 10)); if (until) void act(`${a.id}-ext`, async () => { await call(`/api/admin/accounts/${a.id}`, 'PATCH', { action: 'set', until }); }); };
  const suspend = (a: Account) => { if (confirm(`¿Suspender ${a.name}? No van a poder usar la app hasta que le cargues tiempo.`)) void act(`${a.id}-ext`, async () => { await call(`/api/admin/accounts/${a.id}`, 'PATCH', { action: 'suspend' }); }); };
  const editNotes = (a: Account) => { const notes = prompt(`Notas de ${a.name} (teléfono, cómo paga, etc.):`, a.notes); if (notes !== null) void act(`${a.id}-notes`, async () => { await call(`/api/admin/accounts/${a.id}`, 'PATCH', { action: 'update', notes }); }); };
  const resetPassword = (u: AdminUser) => { if (confirm(`¿Generar una contraseña nueva para ${u.email}? La anterior deja de funcionar.`)) void act(`${u.id}-pw`, async () => { const data = await call(`/api/admin/users/${u.id}`, 'PATCH', { action: 'password' }); setCredentials({ title: 'Contraseña nueva', email: u.email, password: data.password }); }); };
  const toggleBlock = (u: AdminUser) => { if (u.blocked || confirm(`¿Bloquear a ${u.email}? No va a poder ingresar.`)) void act(`${u.id}-block`, async () => { await call(`/api/admin/users/${u.id}`, 'PATCH', { action: u.blocked ? 'unblock' : 'block' }); }); };

  const stats = useMemo(() => ({ active: rows.filter((r) => !r.expired).length, soon: rows.filter((r) => !r.expired && r.daysLeft <= 15).length, expired: rows.filter((r) => r.expired).length }), [rows]);
  const visible = rows.filter((r) => {
    const q = query.trim().toLowerCase();
    if (q && !(r.name.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q) || r.users.some((u) => u.email.toLowerCase().includes(q)))) return false;
    if (filter === 'soon') return !r.expired && r.daysLeft <= 15;
    if (filter === 'expired') return r.expired;
    return true;
  }).sort((a, b) => (a.expired === b.expired ? a.daysLeft - b.daysLeft : a.expired ? -1 : 1));

  return <>
    <div className="page-heading"><div><h1>Clientes</h1><p>Creá cuentas, cargá tiempo cuando te pagan y controlá los vencimientos.</p></div><div className="actions" style={{ display: 'flex', gap: 10 }}><button className="btn btn-secondary" onClick={() => void load()}><RefreshCw size={16} /> Actualizar</button><button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> Nuevo cliente</button></div></div>
    <div className="kpi-grid" style={{ marginBottom: 18 }}>
      <button className="kpi" style={{ textAlign: 'left', cursor: 'pointer', border: filter === 'all' ? '2px solid var(--accent)' : undefined }} onClick={() => setFilter('all')}><span>Activos</span><strong>{stats.active}</strong><small>de {rows.length} clientes</small></button>
      <button className="kpi" style={{ textAlign: 'left', cursor: 'pointer', border: filter === 'soon' ? '2px solid var(--warning)' : undefined }} onClick={() => setFilter('soon')}><span>Vencen en 15 días</span><strong>{stats.soon}</strong><small>Recordales que renueven</small></button>
      <button className="kpi" style={{ textAlign: 'left', cursor: 'pointer', border: filter === 'expired' ? '2px solid var(--danger)' : undefined }} onClick={() => setFilter('expired')}><span>Vencidos</span><strong>{stats.expired}</strong><small>No pueden usar la app</small></button>
    </div>
    {error && <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
    <section className="panel">
      <div className="filter-row"><div style={{ position: 'relative', flex: '1 1 240px' }}><Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--muted)' }} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por negocio, email o nota…" style={{ paddingLeft: 36, width: '100%' }} /></div></div>
      {loading && !rows.length ? <div className="empty">Cargando clientes…</div> : !visible.length ? <div className="empty">{rows.length ? 'No hay clientes con ese filtro.' : 'Todavía no hay clientes. Creá el primero con “Nuevo cliente”.'}</div> :
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10 }}>{visible.map((a) => {
          const owner = a.users.find((u) => u.role === 'owner'); const isOpen = open === a.id; const working = busy.startsWith(a.id);
          return <article key={a.id} style={{ minWidth: 0, border: '1px solid var(--line)', borderRadius: 12, padding: 14, opacity: working ? 0.6 : 1 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ minWidth: 200, flex: '1 1 220px' }}><strong style={{ fontSize: 15 }}>{a.name}</strong><div className="panel-subtitle" style={{ margin: '3px 0 0' }}>{owner?.email || 'Sin dueño'} · vence {fmt(a.endsAt)}</div>{a.notes && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>📝 {a.notes}</div>}</div>
              {statusBadge(a)}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button className="btn btn-primary" disabled={working} onClick={() => void extend(a, 1)} title="Sumar 1 mes"><CalendarPlus size={15} /> +1 mes</button>
                <button className="btn btn-secondary" disabled={working} onClick={() => void extend(a, 3)}>+3</button>
                <button className="btn btn-secondary" disabled={working} onClick={() => void extend(a, 12)}>+12</button>
                <button className="btn btn-secondary" onClick={() => setOpen(isOpen ? null : a.id)} aria-expanded={isOpen}>{isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Más</button>
              </div>
            </div>
            {isOpen && <div style={{ borderTop: '1px solid var(--line)', marginTop: 12, paddingTop: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                <button className="btn btn-secondary" onClick={() => void extend(a, 0, 7)}>+7 días</button>
                <button className="btn btn-secondary" onClick={() => setDate(a)}>Fijar fecha…</button>
                <button className="btn btn-secondary" onClick={() => editNotes(a)}>Notas</button>
                <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => suspend(a)}><Ban size={15} /> Suspender</button>
              </div>
              <div style={{ overflowX: "auto" }}><table className="data-table"><thead><tr><th>Usuario</th><th>Rol</th><th>Último ingreso</th><th>Estado</th><th></th></tr></thead><tbody>{a.users.map((u) => <tr key={u.id}><td>{u.email}{u.name && <small style={{ display: 'block', color: 'var(--muted)' }}>{u.name}</small>}</td><td>{roleName(u.role)}</td><td>{u.lastSignIn ? fmt(u.lastSignIn) : 'Nunca'}</td><td>{u.blocked ? <span className="badge badge-red">Bloqueado</span> : <span className="badge badge-green">Activo</span>}</td><td style={{ whiteSpace: 'nowrap' }}><button className="btn btn-ghost" onClick={() => resetPassword(u)} title="Generar contraseña nueva"><KeyRound size={15} /></button><button className="btn btn-ghost" onClick={() => toggleBlock(u)} title={u.blocked ? 'Desbloquear' : 'Bloquear'} style={{ color: u.blocked ? 'var(--accent-dark)' : 'var(--danger)' }}>{u.blocked ? <Check size={15} /> : <Ban size={15} />}</button></td></tr>)}</tbody></table></div>
              <AddUserForm account={a} onDone={async (c) => { setCredentials(c); await load(); }} />
            </div>}
          </article>;
        })}</div>}
    </section>
    {creating && <CreateAccountModal onClose={() => setCreating(false)} onCreated={async (c) => { setCreating(false); setCredentials(c); await load(); }} />}
    {credentials && <CredentialsModal credentials={credentials} onClose={() => setCredentials(null)} />}
  </>;
}

function CreateAccountModal({ onClose, onCreated }: { onClose: () => void; onCreated: (c: Credentials) => void }) {
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try { const r = await call('/api/admin/accounts', 'POST', { ...data, months: Number(data.months) }); onCreated({ title: `Cuenta creada: ${data.businessName}`, email: r.email, password: r.password, extra: r.endsAt ? `Activa hasta el ${fmt(r.endsAt)}` : 'Sin tiempo cargado todavía' }); }
    catch (e) { setError((e as Error).message); setSaving(false); }
  }
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Nuevo cliente"><form className="modal-card" onSubmit={submit}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>Nuevo cliente</h2><button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Cerrar"><X size={16} /></button></div>
    <div className="field"><label htmlFor="na-business">Nombre del negocio</label><input id="na-business" name="businessName" required placeholder="Kiosco Don Pepe" /></div>
    <div className="field"><label htmlFor="na-owner">Nombre del dueño (opcional)</label><input id="na-owner" name="ownerName" /></div>
    <div className="field"><label htmlFor="na-email">Email del dueño (es su usuario)</label><input id="na-email" name="email" type="email" required autoComplete="off" /></div>
    <div className="field"><label htmlFor="na-pass">Contraseña (opcional)</label><input id="na-pass" name="password" minLength={8} autoComplete="new-password" placeholder="Si lo dejás vacío se genera una" /></div>
    <div className="field"><label htmlFor="na-months">Tiempo inicial</label><select id="na-months" name="months" defaultValue="1"><option value="1">1 mes</option><option value="3">3 meses</option><option value="6">6 meses</option><option value="12">12 meses</option><option value="0">Sin tiempo (la activo después)</option></select></div>
    <div className="field"><label htmlFor="na-notes">Notas (opcional)</label><input id="na-notes" name="notes" placeholder="Teléfono, cómo paga…" /></div>
    {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}
    <button className="btn btn-primary" style={{ width: '100%' }} disabled={saving}>{saving ? 'Creando…' : 'Crear cuenta'}</button>
  </form></div>;
}

function AddUserForm({ account, onDone }: { account: Account; onDone: (c: Credentials) => void }) {
  const [show, setShow] = useState(false); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  if (!show) return <button className="btn btn-secondary" style={{ marginTop: 10 }} onClick={() => setShow(true)}><UserPlus size={15} /> Agregar usuario</button>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try { const r = await call(`/api/admin/accounts/${account.id}/users`, 'POST', data); setShow(false); onDone({ title: `${roleName(r.role)} agregado a ${account.name}`, email: r.email, password: r.password }); }
    catch (e) { setError((e as Error).message); } finally { setSaving(false); }
  }
  return <form onSubmit={submit} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end', marginTop: 12 }}>
    <div className="field" style={{ flex: '1 1 200px', margin: 0 }}><label htmlFor={`au-email-${account.id}`}>Email</label><input id={`au-email-${account.id}`} name="email" type="email" required autoComplete="off" /></div>
    <div className="field" style={{ flex: '1 1 140px', margin: 0 }}><label htmlFor={`au-name-${account.id}`}>Nombre</label><input id={`au-name-${account.id}`} name="name" /></div>
    <div className="field" style={{ flex: '0 1 150px', margin: 0 }}><label htmlFor={`au-role-${account.id}`}>Rol</label><select id={`au-role-${account.id}`} name="role" defaultValue="cashier"><option value="cashier">Empleado (solo vende)</option><option value="owner">Dueño (ve todo)</option></select></div>
    <button className="btn btn-primary" disabled={saving}>{saving ? 'Creando…' : 'Crear'}</button><button type="button" className="btn btn-ghost" onClick={() => setShow(false)}>Cancelar</button>
    {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 13, width: '100%' }}>{error}</p>}
  </form>;
}

function CredentialsModal({ credentials, onClose }: { credentials: Credentials; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Tu acceso a Kioscontrol 🛒\nEntrá en: ${typeof window !== 'undefined' ? window.location.origin : ''}/login\nUsuario: ${credentials.email}\nContraseña: ${credentials.password}\n\nTip: desde el celular abrí el link y tocá "Instalar app".`;
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Datos de acceso"><div className="modal-card" style={{ maxWidth: 460 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>{credentials.title}</h2><button className="btn btn-ghost" onClick={onClose} aria-label="Cerrar"><X size={16} /></button></div>
    <p className="panel-subtitle">Pasale estos datos al cliente. La contraseña no se vuelve a mostrar (si la pierde, generale una nueva).</p>
    <div style={{ background: 'var(--bg)', borderRadius: 10, padding: 14, fontSize: 14, lineHeight: 1.8 }}><div>Usuario: <strong>{credentials.email}</strong></div><div>Contraseña: <strong style={{ fontFamily: 'monospace', fontSize: 15 }}>{credentials.password}</strong></div>{credentials.extra && <div style={{ color: 'var(--muted)' }}>{credentials.extra}</div>}</div>
    <button className="btn btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true)); }}>{copied ? <><Check size={16} /> Copiado: pegalo en WhatsApp</> : <><Copy size={16} /> Copiar mensaje para enviar</>}</button>
  </div></div>;
}
