'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CalendarClock, PackageX } from 'lucide-react';

type Low = { id: string | number; name: string; brand?: string | null; min_stock: number; stock: number };
type Expiring = { id: string | number; name: string; brand?: string | null; lot_code?: string | null; expires_on: string; quantity: number; days: number };

const dateAR = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
const whenLabel = (days: number) => days < 0 ? `venció hace ${-days} ${days === -1 ? 'día' : 'días'}` : days === 0 ? 'vence hoy' : `vence en ${days} ${days === 1 ? 'día' : 'días'}`;

/** "Hoy reponé esto / esto vence pronto": stock bajo el mínimo y lotes vencidos o por vencer (30 días). */
export function AlertsPanel() {
  const [low, setLow] = useState<Low[]>([]); const [expiring, setExpiring] = useState<Expiring[]>([]); const [loaded, setLoaded] = useState(false);
  useEffect(() => { fetch('/api/alerts').then((r) => r.ok ? r.json() : { lowStock: [], expiring: [] }).then((data) => { setLow(data.lowStock || []); setExpiring(data.expiring || []); }).catch(() => undefined).finally(() => setLoaded(true)); }, []);
  if (!loaded || (!low.length && !expiring.length)) return null;
  const expired = expiring.filter((lot) => lot.days < 0);
  return <div className="content-grid" style={{ marginBottom: 20 }}>
    <section className="panel" aria-label="Productos para reponer"><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><PackageX size={18} color="var(--warning)" /><h2 style={{ margin: 0 }}>Para reponer {low.length > 0 && <span className="badge badge-yellow">{low.length}</span>}</h2></div><p className="panel-subtitle">Productos con stock igual o menor al mínimo que definiste.</p>
      {low.length ? <table className="data-table"><thead><tr><th>Producto</th><th style={{ textAlign: 'right' }}>Stock</th><th style={{ textAlign: 'right' }}>Mínimo</th></tr></thead><tbody>{low.slice(0, 8).map((p) => <tr key={String(p.id)}><td><strong>{p.name}</strong>{p.brand ? <small style={{ display: 'block', color: 'var(--muted)' }}>{p.brand}</small> : null}</td><td style={{ textAlign: 'right', color: p.stock <= 0 ? 'var(--danger)' : undefined }}><strong>{p.stock}</strong></td><td style={{ textAlign: 'right' }}>{p.min_stock}</td></tr>)}</tbody></table> : <div className="empty">Nada para reponer. 👌</div>}
      {low.length > 8 && <p style={{ fontSize: 12, color: 'var(--muted)' }}>Y {low.length - 8} más. <Link href="/app/productos">Ver productos</Link></p>}
    </section>
    <section className="panel" aria-label="Vencimientos"><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><CalendarClock size={18} color={expired.length ? 'var(--danger)' : 'var(--warning)'} /><h2 style={{ margin: 0 }}>Vencimientos {expiring.length > 0 && <span className={'badge ' + (expired.length ? 'badge-red' : 'badge-yellow')}>{expiring.length}</span>}</h2></div><p className="panel-subtitle">Lotes vencidos o que vencen en los próximos 30 días.</p>
      {expiring.length ? <div className="recommendation-list">{expiring.slice(0, 6).map((lot) => <div className={`recommendation ${lot.days < 0 ? 'warning' : 'info'}`} key={String(lot.id)}><span className="recommendation-icon"><AlertTriangle size={15} /></span><div><strong>{lot.name} · {lot.quantity} u.</strong><p>{whenLabel(lot.days)} ({dateAR(lot.expires_on)}){lot.lot_code ? ` · lote ${lot.lot_code}` : ''}. {lot.days < 0 ? 'Retiralo de la góndola.' : 'Ponelo adelante o hacé una promo.'}</p></div></div>)}</div> : <div className="empty">No hay vencimientos próximos.</div>}
      {expiring.length > 6 && <p style={{ fontSize: 12, color: 'var(--muted)' }}>Y {expiring.length - 6} más. <Link href="/app/stock">Ver stock</Link></p>}
    </section>
  </div>;
}
