'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BellRing, Boxes, Building2, LayoutDashboard, Lock, LogOut, PackageSearch, Receipt, ShoppingCart, Truck, UserCog, Users, WalletCards, X } from 'lucide-react';
import { clearCachedPages, InstallAppButton } from '@/components/pwa';
import { RegisterPicker } from '@/components/register-picker';
import { Brand } from '@/components/brand';
import type { AccountInfo } from '@/lib/account';
import { supportLink } from '@/lib/support';

const operation = [
  { label: 'Punto de venta', href: '/app/pos', icon: ShoppingCart },
  { label: 'Productos', href: '/app/productos', icon: PackageSearch },
  { label: 'Stock', href: '/app/stock', icon: Boxes },
  { label: 'Proveedores', href: '/app/proveedores', icon: Truck },
  { label: 'Clientes y fiado', href: '/app/clientes', icon: Users },
];
const ownerOnly = [
  { label: 'Caja', href: '/app/caja', icon: WalletCards },
  { label: 'Resumen', href: '/app', icon: LayoutDashboard },
  { label: 'Ventas', href: '/app/ventas', icon: Receipt },
];
/** Pantallas que la empleada no puede abrir (además el servidor y la base las bloquean). */
const OWNER_PATHS = ['/app', '/app/ventas', '/app/caja', '/app/configuracion', '/app/facturacion', '/app/onboarding'];
const roleLabel = (a: AccountInfo) => a.isPlatformAdmin ? 'Admin de la plataforma' : a.role === 'owner' ? 'Dueño' : a.role === 'manager' ? 'Encargado' : 'Empleado';
const ALL_LINKS = [...operation, ...ownerOnly, { label: 'Clientes', href: '/app/admin' }, { label: 'Mi cuenta', href: '/app/cuenta' }];
const pageTitle = (path: string) => ALL_LINKS.find((l) => l.href === path)?.label || 'Kioscontrol';
const fmtDate = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export function AppShell({ children, account }: { children: React.ReactNode; account: AccountInfo }) {
  const path = usePathname(); const router = useRouter();
  const sub = account.subscription;
  const blocked = account.mode === 'cloud' && Boolean(sub?.expired) && !(account.isPlatformAdmin && path === '/app/admin');
  const forbidden = (!account.isOwner && OWNER_PATHS.includes(path)) || (path.startsWith('/app/admin') && !account.isPlatformAdmin);
  useEffect(() => { if (forbidden && !blocked) router.replace('/app/pos'); }, [forbidden, blocked, router]);

  async function logout() {
    document.cookie = 'kiosco_session=; Max-Age=0; path=/';
    await clearCachedPages().catch(() => undefined);
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.push('/login'); router.refresh();
  }
  const link = ({ label, href, icon: Icon }: { label: string; href: string; icon: typeof ShoppingCart }) => <Link key={href} href={href} className={'nav-item ' + (path === href ? 'active' : '')}><Icon size={16} /><span>{label}</span></Link>;
  const initials = (account.email || 'U').slice(0, 2).toUpperCase();
  const showSubChip = account.mode === 'cloud' && account.isOwner && sub && !sub.expired && sub.daysLeft <= 15;

  return <div className="app-shell">
    <aside className="sidebar">
      <Brand href="/app/pos" />
      <div className="nav-section">Operación</div>
      {operation.map(link)}
      {account.isOwner && <><div className="nav-section">Dueño</div>{ownerOnly.map(link)}</>}
      {account.isPlatformAdmin && <><div className="nav-section">Plataforma</div>{link({ label: 'Clientes', href: '/app/admin', icon: Building2 })}</>}
      <div className="sidebar-spacer" />
      {showSubChip && <div className="sub-chip" title={`Vence el ${fmtDate(sub.endsAt)}`}><BellRing size={15} /><span>{sub.daysLeft === 1 ? 'Vence mañana' : `Vence en ${sub.daysLeft} días`}</span></div>}
      <div className="nav-section">Sesión</div>
      {link({ label: 'Mi cuenta', href: '/app/cuenta', icon: UserCog })}
      <InstallAppButton />
      <button className="nav-item" onClick={logout} style={{ background: 'transparent', border: 0, textAlign: 'left' }}><LogOut size={17} /><span>Cerrar sesión</span></button>
      <div className="user-chip"><span className="avatar">{initials}</span><div style={{ minWidth: 0 }}><strong>{account.orgName}</strong><span className="role">{roleLabel(account)}</span></div></div>
    </aside>
    <div className="app-main">
      <header className="topbar"><div className="topbar-left"><span className="topbar-title">{pageTitle(path)}</span><span className="crumb">/</span><RegisterPicker /></div><div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span className="topbar-currency" style={{ fontSize: 12, color: 'var(--muted)' }}>{account.email}</span><span className="avatar">{initials}</span></div></header>
      <main className="main-content">{blocked ? <ExpiredScreen account={account} /> : forbidden ? null : children}</main>
    </div>
    {!blocked && account.isOwner && sub?.warn && <RenewalNotice daysLeft={sub.daysLeft} endsAt={sub.endsAt} orgName={account.orgName} />}
  </div>;
}

/** Pantalla cuando venció la suscripción: no se puede usar nada hasta renovar. */
function ExpiredScreen({ account }: { account: AccountInfo }) {
  const whatsapp = supportLink(`Hola! Quiero renovar la suscripción de Kioscontrol para "${account.orgName}".`);
  return <section className="panel" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center' }}>
    <div style={{ width: 54, height: 54, borderRadius: '50%', background: '#fdecec', color: 'var(--danger)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}><Lock size={24} /></div>
    <h1 style={{ fontSize: 24 }}>Suscripción vencida</h1>
    <p className="panel-subtitle" style={{ fontSize: 15 }}>{account.subscription?.endsAt ? `La suscripción de ${account.orgName} venció el ${fmtDate(account.subscription.endsAt)}.` : `${account.orgName} todavía no tiene una suscripción activa.`} Tus datos están guardados: apenas se renueve, seguís usando Kioscontrol como siempre.</p>
    {account.isOwner ? (whatsapp ? <a className="btn btn-primary" href={whatsapp} target="_blank" rel="noreferrer" style={{ marginTop: 10 }}>Renovar por WhatsApp</a> : <p style={{ marginTop: 10 }}>Comunicate con el administrador para renovar.</p>) : <p style={{ marginTop: 10 }}>Avisale al dueño del kiosco para que renueve la suscripción.</p>}
  </section>;
}

/** Aviso de renovación 15, 3, 2 y 1 día antes. Se muestra una vez por día. */
function RenewalNotice({ daysLeft, endsAt, orgName }: { daysLeft: number; endsAt: string | null; orgName: string }) {
  const [open, setOpen] = useState(false);
  const key = `kiosko-aviso-${new Date().toISOString().slice(0, 10)}`;
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { try { if (!localStorage.getItem(key)) setOpen(true); } catch { setOpen(true); } }, [key]);
  if (!open) return null;
  const close = () => { try { localStorage.setItem(key, '1'); } catch { /* sin storage */ } setOpen(false); };
  const whatsapp = supportLink(`Hola! Quiero renovar la suscripción de Kioscontrol para "${orgName}".`);
  const urgent = daysLeft <= 3;
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Aviso de vencimiento"><div className="modal-card" style={{ maxWidth: 440 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}><h2 style={{ display: 'flex', gap: 8, alignItems: 'center', color: urgent ? 'var(--danger)' : 'var(--ink)' }}><BellRing size={20} />{daysLeft === 1 ? 'Tu suscripción vence mañana' : `Tu suscripción vence en ${daysLeft} días`}</h2><button className="btn btn-ghost" onClick={close} aria-label="Cerrar"><X size={16} /></button></div>
    <p>Vence el <strong>{fmtDate(endsAt)}</strong>. Renovala antes para que tu kiosco no se quede sin sistema. No vas a tener que cargar nada nuevo: apenas se acredite el pago se extiende sola.</p>
    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}><button className="btn btn-secondary" onClick={close}>Más tarde</button>{whatsapp && <a className="btn btn-primary" href={whatsapp} target="_blank" rel="noreferrer" onClick={close}>Renovar ahora</a>}</div>
  </div></div>;
}
