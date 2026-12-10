import type { MetadataRoute } from 'next';

/** Hace que la app se pueda instalar en el celular o la compu (ícono propio y pantalla completa). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kioscontrol — Punto de venta para kioscos',
    short_name: 'Kioscontrol',
    description: 'Ventas, stock, caja y fiado de tu kiosco desde el celular o la compu.',
    id: '/app/pos',
    start_url: '/app/pos',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f6f8fb',
    theme_color: '#09090b',
    lang: 'es-AR',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/icons/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Vender', short_name: 'Vender', url: '/app/pos', icons: [{ src: '/icons/192', sizes: '192x192' }] },
      { name: 'Caja', short_name: 'Caja', url: '/app/caja', icons: [{ src: '/icons/192', sizes: '192x192' }] },
      { name: 'Productos', short_name: 'Productos', url: '/app/productos', icons: [{ src: '/icons/192', sizes: '192x192' }] },
    ],
  };
}
