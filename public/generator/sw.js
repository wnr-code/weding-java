// Service worker khusus aplikasi Generator Tamu; scope-nya tidak mencakup undangan utama.
const CACHE = 'generator-tamu-offline-4';
const PAGE = '/generator/';
const FILES = [
  PAGE,
  '/generator/manifest.webmanifest?v=generator-pwa-2',
  '/assets/img/pwa/ornamen-192.png',
  '/assets/img/pwa/ornamen-512.png',
  '/assets/css/generator.css?v=generator-11',
  '/assets/js/generator.js?v=generator-11',
  '/assets/js/vendor/xlsx.full.min.js',
  '/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2',
  '/assets/fonts/cormorant-garamond-latin-600-normal.woff2',
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith('generator-tamu-offline-') && key !== CACHE)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const cachedFile = FILES.some((file) => new URL(file, self.location.origin).pathname === url.pathname);
  if (!cachedFile) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(request) || await cache.match(url.pathname);
    if (request.mode !== 'navigate' && cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return cached || Response.error();
    }
  }));
});
