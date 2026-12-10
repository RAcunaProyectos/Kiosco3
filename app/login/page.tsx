'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { ArrowLeft, LockKeyhole, Store } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter(); const [error,setError] = useState(''); const [loading,setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setLoading(true); setError(''); const data = Object.fromEntries(new FormData(event.currentTarget)); const response = await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}); if(response.ok) router.push('/app/pos'); else setError('Revisá tu email y contraseña.'); setLoading(false); }
  return <main className="auth-page"><section className="auth-card"><Link href="/" className="brand"><span className="brand-mark"><Store size={18}/></span><span>Kioskontrol</span></Link><h1>Bienvenido de nuevo</h1><p>Ingresá a tu cuenta para continuar con la operación de tu kiosco.</p><form onSubmit={submit}><div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" placeholder="vos@ejemplo.com" /></div><div className="field"><label htmlFor="password">Contraseña</label><input id="password" name="password" type="password" required autoComplete="current-password" placeholder="••••••••" /></div>{error && <p role="alert" style={{color:'var(--danger)',fontSize:13,margin:'12px 0'}}>{error}</p>}<button className="btn btn-primary" style={{width:'100%',marginTop:12}} disabled={loading}>{loading?'Ingresando…':'Ingresar'} <LockKeyhole size={16}/></button></form><div style={{display:'flex',justifyContent:'space-between',marginTop:20,fontSize:13}}><Link href="/recuperar" style={{color:'var(--accent-dark)',fontWeight:700}}>¿Olvidaste tu contraseña?</Link><Link href="/registro" style={{color:'var(--accent-dark)',fontWeight:700}}>Pedí tu acceso</Link></div><Link href="/" className="btn btn-ghost" style={{marginTop:22,paddingLeft:0}}><ArrowLeft size={15}/> Volver al inicio</Link></section></main>;
}
