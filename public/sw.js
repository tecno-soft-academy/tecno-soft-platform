/* Tecno Soft Academy — service worker.
   Scope: static assets under /public/ only.
   HTML pages, /admin, /login, /register, /pay, /learn, /stream (video tokens)
   and anything personalized are never intercepted or cached here. */
const CACHE = 'ts-static-v14';
const PRECACHE = [
  '/public/styles.css?v=17',
  '/public/app.js',
  '/public/pwa.js',
  '/public/assistant.js',
  '/public/icon-192.png',
  '/public/logo-mark-128.png',
  '/public/favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/public/')) return;

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
        }
        return res;
      });
    })
  );
});
