import type { Metadata, Viewport } from 'next';
import { ServiceWorkerRegister } from '@/components/pwa';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kioskontrol — Operación simple, negocio bajo control',
  description: 'Punto de venta, stock, caja y fiado para kioscos que quieren crecer.',
  applicationName: 'Kioskontrol',
  appleWebApp: { capable: true, title: 'Kioskontrol', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: '#10243e', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}<ServiceWorkerRegister /></body></html>;
}
