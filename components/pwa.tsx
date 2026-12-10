'use client';

import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

/** Registra el service worker (solo en producción) para que la app se pueda instalar y abra sin conexión. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);
  return null;
}

/** Borra las pantallas guardadas en el equipo (al cerrar sesión, para que otro usuario no las vea). */
export async function clearCachedPages() {
  if (!('caches' in window)) return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key.startsWith('kiosko-pages-')).map((key) => caches.delete(key)));
}

/** Botón "Instalar app": usa el aviso nativo en Android/Chrome y muestra los pasos en iPhone. */
export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  if (installed || (!prompt && !ios)) return null;
  async function install() { if (ios) { setShowIosHelp(true); return; } if (!prompt) return; await prompt.prompt(); const choice = await prompt.userChoice; if (choice.outcome === 'accepted') setInstalled(true); setPrompt(null); }
  return <>
    <button className="nav-item" onClick={() => void install()} style={{ background: 'rgba(20,184,166,.16)', border: 0, textAlign: 'left', color: '#fff', width: '100%', cursor: 'pointer' }} title="Instalar la app en este equipo"><Download size={17} />{!compact && <span>Instalar app</span>}</button>
    {showIosHelp && <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Instalar en iPhone"><div className="modal-card" style={{ color: 'var(--ink)' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2>Instalar en iPhone</h2><button className="btn btn-ghost" onClick={() => setShowIosHelp(false)} aria-label="Cerrar"><X size={16} /></button></div><ol style={{ lineHeight: 1.8, paddingLeft: 20 }}><li>Abrí esta página en <strong>Safari</strong>.</li><li>Tocá el botón <strong>Compartir</strong> <Share size={14} style={{ verticalAlign: 'middle' }} />.</li><li>Elegí <strong>“Agregar a inicio”</strong>.</li></ol><p className="panel-subtitle">Va a quedar el ícono de Kioscontrol en tu pantalla, como cualquier app.</p></div></div>}
  </>;
}
