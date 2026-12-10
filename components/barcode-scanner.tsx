'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = { new (options: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'];

/** Pitido corto + vibración al leer un código, como un lector de mostrador. */
function feedback() {
  try { navigator.vibrate?.(60); } catch { /* sin vibración */ }
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx(); const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.frequency.value = 1400; gain.gain.value = 0.08; osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.09); osc.onended = () => void ctx.close();
  } catch { /* sin audio */ }
}

/**
 * Escáner de códigos de barras con la cámara del celular.
 * Usa el lector nativo del navegador (Android/Chrome) y, si no existe (iPhone), la librería ZXing.
 * Con `continuous` sigue escaneando (ideal para vender): ignora el mismo código por 1,5 s.
 */
export function BarcodeScanner({ onCode, onClose, continuous = false, title = 'Escanear código' }: { onCode: (code: string) => void; onClose: () => void; continuous?: boolean; title?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(''); const [last, setLast] = useState('');
  // Se guardan en refs para no reiniciar la cámara cada vez que el padre vuelve a renderizar.
  const onCodeRef = useRef(onCode); const onCloseRef = useRef(onClose);
  useEffect(() => { onCodeRef.current = onCode; onCloseRef.current = onClose; }, [onCode, onClose]);

  useEffect(() => {
    let stopped = false; let stream: MediaStream | null = null; let timer: ReturnType<typeof setTimeout> | undefined; let zxingControls: { stop: () => void } | null = null;
    const recent = new Map<string, number>();
    const handle = (raw: string) => {
      const code = raw.trim(); if (!code || stopped) return;
      const now = Date.now(); if ((recent.get(code) || 0) > now - 1500) return; recent.set(code, now);
      feedback(); setLast(code); onCodeRef.current(code);
      if (!continuous) { stopped = true; onCloseRef.current(); }
    };
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) { setError('Este navegador no permite usar la cámara. Probá con Chrome o Safari actualizados.'); return; }
      const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
      const supported = Native?.getSupportedFormats ? await Native.getSupportedFormats().catch(() => []) : [];
      const formats = FORMATS.filter((format) => supported.includes(format));
      try {
        if (Native && formats.length) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
          if (stopped || !videoRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
          videoRef.current.srcObject = stream; await videoRef.current.play();
          const detector = new Native({ formats });
          const tick = async () => { if (stopped || !videoRef.current) return; try { const found = await detector.detect(videoRef.current); if (found[0]?.rawValue) handle(found[0].rawValue); } catch { /* cuadro inválido */ } timer = setTimeout(() => void tick(), 120); };
          void tick();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          if (stopped || !videoRef.current) return;
          const reader = new BrowserMultiFormatReader();
          zxingControls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, videoRef.current, (result) => { if (result) handle(result.getText()); });
          if (stopped) zxingControls.stop();
        }
      } catch (cause) {
        const name = (cause as { name?: string })?.name;
        setError(name === 'NotAllowedError' ? 'No diste permiso para usar la cámara. Habilitalo en la configuración del navegador y volvé a intentar.' : name === 'NotFoundError' ? 'No encontramos una cámara en este equipo.' : 'No se pudo abrir la cámara.');
      }
    }
    void start();
    return () => { stopped = true; if (timer) clearTimeout(timer); zxingControls?.stop(); stream?.getTracks().forEach((track) => track.stop()); };
  }, [continuous]);

  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} style={{ zIndex: 60 }}>
    <div className="modal-card" style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}><h2 style={{ margin: 0, fontSize: 17 }}>{title}</h2><button className="btn btn-ghost" onClick={onClose} aria-label="Cerrar escáner"><X size={18} /></button></div>
      {error ? <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</p> : <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000', aspectRatio: '4 / 3' }}>
        <video ref={videoRef} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div aria-hidden style={{ position: 'absolute', left: '10%', right: '10%', top: '38%', height: '24%', border: '3px solid rgba(20,184,166,.9)', borderRadius: 10, boxShadow: '0 0 0 2000px rgba(0,0,0,.25)' }} />
      </div>}
      <p className="panel-subtitle" style={{ marginTop: 10 }}>{last ? <>Último leído: <strong>{last}</strong>{continuous ? ' · seguí escaneando o cerrá.' : ''}</> : 'Apuntá al código de barras y mantené el celular quieto.'}</p>
    </div>
  </div>;
}

/** Botón con ícono de cámara que abre el escáner. */
export function ScanButton({ onCode, continuous = false, label, title }: { onCode: (code: string) => void; continuous?: boolean; label?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)} title={title || 'Escanear con la cámara'} aria-label={title || 'Escanear con la cámara'}><Camera size={17} />{label && <span>{label}</span>}</button>
    {open && <BarcodeScanner onCode={onCode} onClose={() => setOpen(false)} continuous={continuous} title={title} />}
  </>;
}
