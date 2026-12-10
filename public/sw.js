/* Service worker de Kioskontrol: guarda los archivos de la app para que abra rápido y,
   si se corta internet, muestre la última versión de cada pantalla en vez de un error. */
const VERSION = 'v1';
const STATIC_CACHE = `kiosko-static-${VERSION}`;
const PAGES_CACHE = `kiosko-pages-${VERSION}`;

self.addEventListener('install', (event) => { event.waitUntil(caches.open(PAGES_CACHE).then((cache) => cache.addAll(['/offline.html'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('kiosko-') && !key.endsWith(VERSION)).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Archivos con hash de Next (JS, CSS, fuentes) e íconos: primero caché.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(caches.open(STATIC_CACHE).then(async (cache) => {
      const hit = await cache.match(request); if (hit) return hit;
      const response = await fetch(request); if (response.ok) cache.put(request, response.clone()); return response;
    }));
    return;
  }

  // Pantallas: primero red; sin conexión, la última copia guardada o el aviso "sin conexión".
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok && !response.redirected && url.pathname.startsWith('/app')) { const copy = response.clone(); caches.open(PAGES_CACHE).then((cache) => cache.put(request, copy)); }
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match('/offline.html'))));
  }
});
