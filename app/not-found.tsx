import Link from 'next/link';
import { ArrowLeft, ScanBarcode, ShoppingCart } from 'lucide-react';
import { Brand } from '@/components/brand';

export const metadata = { title: 'Página no encontrada · Kioscontrol' };

/** 404 propia: misma estética que la portada (fondo oscuro con grilla y brillo violeta). */
export default function NotFound() {
  return <main className="landing not-found">
    <div className="hero-bg" /><div className="hero-grid" />
    <nav className="marketing-nav container"><Brand href="/" /></nav>
    <section className="nf-body container">
      <div className="nf-code" aria-hidden="true">
        <span>4</span>
        <span className="nf-scan"><ScanBarcode size={120} strokeWidth={1.4} /></span>
        <span>4</span>
      </div>
      <span className="eyebrow"><b>Error 404</b> Código sin registrar</span>
      <h1>Este producto no está en el catálogo.</h1>
      <p>La página que buscás no existe o se movió. Escaneá de nuevo o volvé al mostrador.</p>
      <div className="actions">
        <Link href="/app/pos" className="btn btn-primary btn-lg"><ShoppingCart size={16} /> Ir al punto de venta</Link>
        <Link href="/" className="btn btn-secondary btn-lg"><ArrowLeft size={16} /> Volver al inicio</Link>
      </div>
    </section>
  </main>;
}
