'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Store } from 'lucide-react';
import { useRouter } from 'next/navigation';

const EMAIL_KEY = 'kiosko-email';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState(''); const [remember, setRemember] = useState(true); const [showPassword, setShowPassword] = useState(false);
  // Solo se recuerda el email en el equipo; la contraseña la guarda el gestor del navegador/teléfono (cifrada).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { try { const saved = localStorage.getItem(EMAIL_KEY); if (saved) setEmail(saved); } catch { /* sin storage */ } }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: data.email, password: data.password, remember }) });
    if (response.ok) {
      try { if (remember) localStorage.setItem(EMAIL_KEY, String(data.email)); else localStorage.removeItem(EMAIL_KEY); } catch { /* sin storage */ }
      const returnTo = new URLSearchParams(window.location.search).get('returnTo');
      router.push(returnTo && returnTo.startsWith('/app') ? returnTo : '/app/pos'); router.refresh();
      return;
    }
    const body = await response.json().catch(() => ({}));
    setError(body.error || 'Revisá tu email y contraseña.'); setLoading(false);
  }

  return <main className="auth-page"><section className="auth-card">
    <Link href="/" className="brand"><span className="brand-mark"><Store size={18} /></span><span>Kioskontrol</span></Link>
    <h1>Bienvenido de nuevo</h1><p>Ingresá a tu cuenta para continuar con la operación de tu kiosco.</p>
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" inputMode="email" placeholder="vos@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="field"><label htmlFor="password">Contraseña</label><div style={{ position: 'relative' }}><input id="password" name="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" placeholder="••••••••" style={{ width: '100%', paddingRight: 44 }} autoFocus={Boolean(email)} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, padding: 8, cursor: 'pointer', color: 'var(--muted)' }}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></div>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, margin: '6px 0 4px', cursor: 'pointer' }}><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent-dark)' }} /> Recordarme en este equipo</label>
      <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 6px' }}>{remember ? 'La próxima vez entrás directo, sin escribir nada.' : 'Destildalo en equipos compartidos: la sesión se cierra al cerrar el navegador.'}</p>
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: 13, margin: '12px 0' }}>{error}</p>}
      <button className="btn btn-primary" style={{ width: '100%', marginTop: 12 }} disabled={loading}>{loading ? 'Ingresando…' : 'Ingresar'} <LockKeyhole size={16} /></button>
    </form>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20, fontSize: 13 }}><Link href="/recuperar" style={{ color: 'var(--accent-dark)', fontWeight: 700 }}>¿Olvidaste tu contraseña?</Link><Link href="/registro" style={{ color: 'var(--accent-dark)', fontWeight: 700 }}>Pedí tu acceso</Link></div>
    <Link href="/" className="btn btn-ghost" style={{ marginTop: 22, paddingLeft: 0 }}><ArrowLeft size={15} /> Volver al inicio</Link>
  </section></main>;
}
