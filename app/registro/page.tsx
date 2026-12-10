import { Brand } from '@/components/brand';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { supportLink } from '@/lib/support';

export const metadata = { title: 'Pedí tu acceso · Kioscontrol' };

/** El alta es solo por pedido: el administrador crea la cuenta y te pasa usuario y contraseña. */
export default function AccessRequestPage() {
  const whatsapp = supportLink('Hola! Quiero usar Kioscontrol en mi kiosco.');
  return <main className="auth-solo"><section className="auth-card">
    <Brand href="/" />
    <h1>Pedí tu acceso</h1>
    <p>Las cuentas se crean a pedido. Escribinos, te armamos el kiosco y te pasamos tu usuario y contraseña para empezar a vender hoy mismo.</p>
    {whatsapp ? <a className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Escribir por WhatsApp</a> : <p className="panel-subtitle">Comunicate con quien te recomendó Kioscontrol para pedir tu cuenta.</p>}
    <p style={{ marginTop: 18, fontSize: 14 }}>¿Ya tenés usuario? <Link href="/login">Ingresá acá</Link></p>
  </section></main>;
}
