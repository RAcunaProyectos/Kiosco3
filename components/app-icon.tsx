/** Dibujo del ícono de la app (logo de Kioscontrol), usado para generar los PNG con next/og. */
export function AppIconArt({ size, maskable = false }: { size: number; maskable?: boolean }) {
  // maskable: fondo a sangre (el celular recorta círculo o cuadrado) y dibujo más chico dentro de la zona segura.
  const glyph = maskable ? 0.44 : 0.58;
  return <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent' }}>
    <div style={{ width: size, height: size, borderRadius: maskable ? 0 : size * 0.22, background: 'linear-gradient(160deg, #27272a, #09090b)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size * glyph} height={size * glyph} viewBox="0 0 24 24" fill="none">
        <path d="M6 4v16" stroke="white" strokeWidth="3" strokeLinecap="round" />
        <path d="M17 4.5 9.5 12l7.5 7.5" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18.5" cy="12" r="2.3" fill="#818cf8" />
      </svg>
    </div>
  </div>;
}
