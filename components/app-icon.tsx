/** Dibujo del ícono de la app (una tiendita), usado para generar los PNG con next/og. */
export function AppIconArt({ size, maskable = false }: { size: number; maskable?: boolean }) {
  // maskable: fondo a sangre (el celular recorta círculo o cuadrado) y dibujo más chico dentro de la zona segura.
  const inner = size;
  const glyph = maskable ? 0.46 : 0.62;
  return <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent' }}>
    <div style={{ width: inner, height: inner, borderRadius: maskable ? 0 : inner * 0.22, background: 'linear-gradient(135deg, #14b8a6, #0f766e)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={inner * glyph} height={inner * glyph} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
        <path d="M2 7h20" />
        <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
      </svg>
    </div>
  </div>;
}
