// Cache hanya layar offline. Jangan menyimpan tautan personal atau respons API.
const CACHE = 'undangan-pwa-offline-5';
const GENERATOR_CACHE = 'undangan-generator-offline-15';
const OFFLINE = '/offline.html';
const NOTIFICATION_IMAGE = '/assets/img/pratinjau-mempelai-baru.jpg';
const REMINDER_AUDIO = [
  '/assets/audio/reminder-h-7.mp3', '/assets/audio/reminder-h-3.mp3',
  '/assets/audio/reminder-h-1.mp3', '/assets/audio/reminder-hari-h.mp3',
  '/assets/audio/reminder-h-2-jam.mp3', '/assets/audio/reminder-h-30-menit.mp3',
  '/assets/audio/reminder-test-pengantin.mp3',
];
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
    caches.open(CACHE).then((cache) => cache.addAll([new Request(OFFLINE, { cache: 'reload' }), NOTIFICATION_IMAGE, ...REMINDER_AUDIO])),
    caches.open(GENERATOR_CACHE).then((cache) => cache.addAll(GENERATOR_FILES)),
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => (key.startsWith('undangan-pwa-offline-') && key !== CACHE)
      || (key.startsWith('undangan-generator-offline-') && key !== GENERATOR_CACHE))
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('push', (event) => {
  let payload = {};
  const probe = !event.data;
  try { payload = event.data?.json() || {}; } catch { payload = { body: event.data?.text() || '' }; }
  event.waitUntil((async () => {
    const title = payload.title || (probe ? 'Tes koneksi notifikasi' : 'Pengingat Pernikahan');
    const options = { body: payload.body || (probe ? 'Push tanpa payload berhasil mencapai service worker.' : 'Pengingat acara pernikahan Ja’far & Iklimah.'), icon: '/assets/img/pwa/ukiran-emas-192.png', badge: '/assets/img/pwa/ukiran-emas-192.png', image: NOTIFICATION_IMAGE, tag: payload.tag || 'wedding-reminder-test', data: payload.data || { url: '/', reminderKey: 'test' }, renotify: payload.renotify === true, requireInteraction: true, silent: false, vibrate: [250, 100, 250] };
    const key = probe ? 'probe' : (payload.data?.reminderKey || 'test');
    const requestId = payload.data?.requestId || null;
    let displayRegistered = false;
    let displayError = '';
    try {
      await self.registration.showNotification(title, options);
      const active = await self.registration.getNotifications({ tag: options.tag });
      displayRegistered = active.some((notification) => notification.tag === options.tag);
    } catch (error) {
      displayError = String(error?.message || error);
    }
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) client.postMessage({ type: 'WEDDING_REMINDER', title, body: options.body, key, requestId, displayRegistered, displayError });
  })());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url.startsWith(self.location.origin));
    return existing ? existing.focus() : self.clients.openWindow(target);
  }));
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
  if (REMINDER_AUDIO.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(request)) || fetch(request)));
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
