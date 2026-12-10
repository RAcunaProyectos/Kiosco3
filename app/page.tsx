import Link from 'next/link';
import { ArrowRight, BarChart3, Boxes, Check, LayoutDashboard, PackageSearch, Percent, ScanBarcode, ShieldCheck, ShoppingCart, Smartphone, Users, WalletCards } from 'lucide-react';
import { Brand, LogoGlyph } from '@/components/brand';

const features = [
  { icon: ScanBarcode, title: 'Venta en segundos', text: 'Escaneá con lector o con la cámara del celular. El ticket se arma solo y cobrás en efectivo, tarjeta, transferencia o fiado.' },
  { icon: Boxes, title: 'Stock que avisa', text: 'Lotes, vencimientos y stock mínimo. Te enterás qué reponer antes de quedarte sin mercadería.' },
  { icon: WalletCards, title: 'Caja sin diferencias', text: 'Gastos, retiros y arqueo al cerrar. Varias cajas a la vez y un total general del día.' },
  { icon: Percent, title: 'Precios al día', text: 'Aumentá por porcentaje, por marca o por proveedor, con vista previa antes de aplicar.' },
  { icon: BarChart3, title: 'Ganancia real', text: 'Lo que vendiste y lo que ganaste, por día, por hora y por producto.' },
  { icon: ShieldCheck, title: 'Dueño y empleados', text: 'Tus empleados venden; los números del negocio los ves solo vos.' },
];

const steps = [
  { title: 'Pedís tu acceso', text: 'Nos escribís y te armamos el kiosco con tus datos.' },
  { title: 'Cargás tus productos', text: 'Importás tu lista desde un Excel o CSV, o los escaneás uno por uno.' },
  { title: 'Empezás a vender', text: 'Desde la compu o desde el celular, el mismo día.' },
];

const bars = [38, 52, 46, 61, 58, 72, 66, 84, 78, 92, 86, 100, 74, 88];

export default function LandingPage() {
  return <main className="landing">
    <div style={{ position: 'relative' }}>
      <div className="hero-bg" /><div className="hero-grid" />
      <nav className="marketing-nav container">
        <Brand href="/" />
        <div className="nav-links"><a href="#funciones">Funciones</a><a href="#como-empezar">Cómo empezar</a></div>
        <div className="actions" style={{ marginTop: 0 }}><Link href="/login" className="btn btn-secondary">Ingresar</Link><Link href="/registro" className="btn btn-primary">Pedí tu acceso</Link></div>
      </nav>

      <section className="hero container">
        <span className="eyebrow"><b>Nuevo</b> Varias cajas y cierre general del día</span>
        <h1><span>El sistema de tu kiosco.</span><br />Sin vueltas.</h1>
        <p>Ventas, stock, caja y fiado en un solo lugar. Kioscontrol ordena el mostrador para que vos te ocupes de vender.</p>
        <div className="actions">
          <Link href="/registro" className="btn btn-primary btn-lg">Pedí tu acceso <ArrowRight size={16} /></Link>
          <Link href="/login" className="btn btn-secondary btn-lg">Ya tengo cuenta</Link>
        </div>
        <div className="hero-checks">
          <span><Smartphone size={14} /> Funciona en el celular</span>
          <span><Check size={14} /> Te armamos la cuenta</span>
          <span><ShieldCheck size={14} /> Tus datos, solo tuyos</span>
        </div>

        <div className="mock" aria-hidden="true">
          <div className="mock-window">
            <div className="mock-side">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, padding: '2px 8px 14px' }}><span className="brand-mark" style={{ width: 22, height: 22, borderRadius: 6, background: '#0b0b0f', color: '#fff' }}><LogoGlyph size={12} /></span><span>Kioscontrol</span></div>
              <i><ShoppingCart size={14} /> Punto de venta</i>
              <i><PackageSearch size={14} /> Productos</i>
              <i><Boxes size={14} /> Stock</i>
              <i><Users size={14} /> Clientes y fiado</i>
              <i><WalletCards size={14} /> Caja</i>
              <i className="on"><LayoutDashboard size={14} /> Resumen</i>
            </div>
            <div className="mock-main">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div><div style={{ fontWeight: 650, fontSize: 16, letterSpacing: '-.02em' }}>Resumen</div><div style={{ color: 'var(--muted)', fontSize: 12 }}>Últimos 14 días · Kiosco Centro</div></div>
                <span className="badge badge-green">En línea</span>
              </div>
              <div className="mock-kpis">
                <div><small>Ventas</small><b>$ 2.846.500</b><em>+18,4%</em></div>
                <div><small>Ganancia</small><b>$ 912.300</b><em>+12,1%</em></div>
                <div><small>Tickets</small><b>1.284</b><em>+6,0%</em></div>
                <div><small>Ticket promedio</small><b>$ 2.217</b><em>+3,2%</em></div>
              </div>
              <div className="mock-chart">{bars.map((h, i) => <span key={i} className={i === bars.length - 1 ? 'dim' : ''} style={{ height: `${h}%` }} />)}</div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <section id="funciones" className="section container">
      <div className="section-head"><small>Funciones</small><h2>Todo lo que pasa en el mostrador, bajo control.</h2><p>Pensado para kioscos y almacenes de barrio: rápido para vender, claro para el dueño.</p></div>
      <div className="feature-grid">{features.map(({ icon: Icon, title, text }) => <div key={title} className="feature"><div className="feature-icon"><Icon size={17} /></div><h3>{title}</h3><p>{text}</p></div>)}</div>
    </section>

    <section id="como-empezar" className="section container">
      <div className="section-head"><small>Cómo empezar</small><h2>Tres pasos y estás vendiendo.</h2></div>
      <div className="steps">{steps.map((s, i) => <div key={s.title} className="step"><b>0{i + 1}</b><h3>{s.title}</h3><p>{s.text}</p></div>)}</div>

      <div className="cta-band">
        <h2>Tu kiosco, ordenado desde hoy.</h2>
        <p>Escribinos y te dejamos la cuenta lista para usar.</p>
        <div className="actions"><Link href="/registro" className="btn btn-primary btn-lg">Pedí tu acceso <ArrowRight size={16} /></Link><Link href="/login" className="btn btn-ghost btn-lg">Ingresar</Link></div>
      </div>

      <footer className="site-footer"><Brand href="/" /><span>© {new Date().getFullYear()} Kioscontrol · Hecho en Argentina</span></footer>
    </section>
  </main>;
}
