'use client';

import { FormEvent, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';

function strength(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score <= 1 ? { label: 'Débil', color: 'var(--danger)', width: '25%' } : score <= 3 ? { label: 'Aceptable', color: 'var(--warning)', width: '60%' } : { label: 'Fuerte', color: 'var(--accent-dark)', width: '100%' };
}

/** Mi cuenta: cada usuario cambia su propia contraseña. */
export default function AccountPage() {
  const [current, setCurrent] = useState(''); const [next, setNext] = useState(''); const [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false); const [error, setError] = useState(''); const [done, setDone] = useState(false); const [saving, setSaving] = useState(false);
  const meter = strength(next);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setDone(false);
    if (next.length < 8) { setError('La contraseña nueva debe tener al menos 8 caracteres.'); return; }
    if (next !== repeat) { setError('Las contraseñas nuevas no coinciden.'); return; }
    setSaving(true);
    const response = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: current, newPassword: next }) });
    const body = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) { setError(body.error || 'No se pudo cambiar la contraseña.'); return; }
    setDone(true); setCurrent(''); setNext(''); setRepeat('');
  }

  const type = show ? 'text' : 'password';
  return <>
    <div className="page-heading"><div><h1>Mi cuenta</h1><p>Cambiá tu contraseña cuando quieras.</p></div></div>
    <div style={{ display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', alignItems: 'start' }}>
      <form className="panel" onSubmit={submit}>
        <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><KeyRound size={19} /> Cambiar contraseña</h2>
        <input type="text" name="username" autoComplete="username" hidden readOnly />
        <div className="field"><label htmlFor="cp-current">Contraseña actual</label><input id="cp-current" type={type} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></div>
        <div className="field"><label htmlFor="cp-new">Contraseña nueva</label><input id="cp-new" type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          {next && <div style={{ marginTop: 6 }}><div style={{ height: 5, background: 'var(--line)', borderRadius: 4 }}><div style={{ height: 5, width: meter.width, background: meter.color, borderRadius: 4, transition: 'width .2s' }} /></div><small style={{ color: meter.color, fontWeight: 700 }}>{meter.label}</small><small style={{ color: 'var(--muted)' }}> · usá 8 o más caracteres, mezclando letras y números</small></div>}
        </div>
        <div className="field"><label htmlFor="cp-repeat">Repetí la contraseña nueva</label><input id="cp-repeat" type={type} autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required />{repeat && next !== repeat && <small style={{ color: 'var(--danger)' }}>No coinciden</small>}</div>
        <button type="button" className="btn btn-ghost" style={{ paddingLeft: 0 }} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />} {show ? 'Ocultar' : 'Mostrar'} contraseñas</button>
        {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}
        {done && <p role="status" style={{ color: 'var(--accent-dark)', fontSize: 14, display: 'flex', gap: 6, alignItems: 'center' }}><CheckCircle2 size={16} /> Listo, tu contraseña cambió. Cerramos la sesión en los demás equipos.</p>}
        <button className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} disabled={saving}>{saving ? 'Guardando…' : 'Guardar contraseña nueva'}</button>
      </form>
      <section className="panel">
        <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={19} /> Tu contraseña es privada</h2>
        <ul style={{ lineHeight: 1.7, paddingLeft: 18, color: 'var(--ink)', fontSize: 14 }}>
          <li>Se guarda <strong>cifrada</strong>: nadie puede verla, ni siquiera el administrador de Kioskontrol.</li>
          <li>Si la olvidás, el administrador solo puede darte una <strong>nueva</strong>; nunca puede saber cuál es la tuya.</li>
          <li>Al cambiarla, se cierra la sesión en cualquier otro teléfono o compu donde hayas entrado.</li>
        </ul>
      </section>
    </div>
  </>;
}
