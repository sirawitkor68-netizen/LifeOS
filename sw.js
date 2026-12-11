/* LifeOS sw.js: makes the app work offline.
   RULE: after you change ANY app file, bump CACHE_VERSION (v2 -> v3 -> v4), then deploy. */
const CACHE_VERSION = 'v2';
const CACHE_NAME = 'lifeos-' + CACHE_VERSION;

const ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'css/base.css',
  'css/components.css',
  'css/quests.css',
  'js/store.js',
  'js/ui.js',
  'js/quests.js',
  'js/settings.js',
  'js/quests-ui.js',
  'js/today.js',
  'js/app.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

// Install: download every app file into a new cache.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
});

// Activate: delete caches from older versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('lifeos-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch: serve from the cache first, fall back to the network.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // While developing on your Mac, always load fresh files (no caching).
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return;

  event.respondWith(
    caches.open(CACHE_NAME)
      .then((cache) => cache.match(req, { ignoreSearch: true }))
      .then((hit) => {
        if (hit) return hit;
        return fetch(req).catch(() => {
          if (req.mode === 'navigate') return caches.match('index.html');
          return Response.error();
        });
      })
  );
});