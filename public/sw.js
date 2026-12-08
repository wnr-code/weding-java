// Cache hanya layar offline. Jangan menyimpan tautan personal atau respons API.
const CACHE = 'undangan-pwa-offline-2';
const GENERATOR_CACHE = 'undangan-generator-offline-15';
const OFFLINE = '/offline.html';
const GENERATOR = '/generator/';
const GENERATOR_FILES = [
  GENERATOR,
  '/generator/manifest.webmanifest?v=generator-pwa-2',
  '/assets/img/pwa/ornamen-192.png',
  '/assets/img/pwa/ornamen-512.png',
  '/assets/css/generator.css?v=generator-10',
  '/assets/js/generator.js?v=generator-9',
  '/assets/js/vendor/xlsx.full.min.js',
  '/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2',
  '/assets/fonts/cormorant-garamond-latin-600-normal.woff2',
];
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([
    caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE, { cache: 'reload' }))),
    caches.open(GENERATOR_CACHE).then((cache) => cache.addAll(GENERATOR_FILES)),
  ]));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => (key.startsWith('undangan-pwa-offline-') && key !== CACHE)
      || (key.startsWith('undangan-generator-offline-') && key !== GENERATOR_CACHE))
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  const generatorAsset = GENERATOR_FILES.some((file) => new URL(file, self.location.origin).pathname === url.pathname);
  if (generatorAsset && request.mode !== 'navigate') {
    event.respondWith(caches.open(GENERATOR_CACHE).then(async (cache) =>
      (await cache.match(request)) || fetch(request)));
    return;
  }
  if (request.mode !== 'navigate') return;
  if (url.pathname === GENERATOR || url.pathname === '/generator/index.html') {
    event.respondWith(fetch(request).catch(async () =>
      (await (await caches.open(GENERATOR_CACHE)).match(GENERATOR)) || Response.error()));
    return;
  }
  event.respondWith(fetch(request).catch(async () =>
    (await (await caches.open(CACHE)).match(OFFLINE)) || Response.error()));
});
