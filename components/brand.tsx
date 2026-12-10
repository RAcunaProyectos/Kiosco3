import Link from 'next/link';

/** Logo de Kioscontrol: una "K" geométrica con un punto de acento (el "control"). */
export function LogoGlyph({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 4v16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <path d="M17 4.5 9.5 12l7.5 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="18.5" cy="12" r="2.3" fill="#818cf8" />
  </svg>;
}

export const BRAND_NAME = 'Kioscontrol';

export function Brand({ href, size = 16 }: { href?: string; size?: number }) {
  const inner = <><span className="brand-mark"><LogoGlyph size={size} /></span><span>{BRAND_NAME}</span></>;
  return href ? <Link href={href} className="brand">{inner}</Link> : <span className="brand">{inner}</span>;
}
