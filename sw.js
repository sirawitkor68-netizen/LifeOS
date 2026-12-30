/* LifeOS sw.js: makes the app work offline.
   RULE: after you change ANY app file, bump CACHE_VERSION (v10 -> v11 -> v12), then deploy. */
const CACHE_VERSION = 'v42';
const CACHE_NAME = 'lifeos-' + CACHE_VERSION;

const CORE = [
  './',
  'index.html',
  'manifest.json',
  'css/fonts.css',
  'fonts/DepartureMono-Regular.woff2',
  'fonts/VT323-Regular.ttf',
  'fonts/DotGothic16-Latin.woff2',
  'css/themes.css',
  'css/base.css',
  'css/components.css',
  'css/quests.css',
  'css/tasks.css',
  'css/today.css',
  'css/today-cards.css',
  'css/eat.css',
  'css/checkin.css',
  'css/focus.css',
  'css/buddy.css',
  'css/island.css',
  'css/pick.css',
  'css/money.css',
  'css/charts.css',
  'js/store.js',
  'js/ui.js',
  'js/quests.js',
  'js/settings.js',
  'js/settings-look.js',
  'js/quests-common.js',
  'js/pick.js',
  'js/quest-prompts.js',
  'js/quest-details.js',
  'js/quests-detail.js',
  'js/quests-new.js',
  'js/quests-ui.js',
  'js/tasks.js',
  'js/tasks-form.js',
  'js/focus.js',
  'js/focus-ui.js',
  'js/tasks-ui.js',
  'js/days.js',
  'js/plan.js',
  'js/checkin.js',
  'js/sprites.js',
  'js/buddy.js',
  'js/island-sprites.js',
  'js/island.js',
  'js/island-ui.js',
  'js/buddy-ui.js',
  'js/buddy-ask.js',
  'js/money.js',
  'js/money-form.js',
  'js/money-ui.js',
  'js/money-pick.js',
  'js/money-plan.js',
  'js/money-plan-ui.js',
  'js/money-bills-ui.js',
  'js/money-safe.js',
  'js/money-safe-ui.js',
  'js/pie.js',
  'js/money-stats.js',
  'js/money-stats-ui.js',
  'js/money-debts.js',
  'js/money-debts-people.js',
  'js/money-ledger.js',
  'js/money-wallet-ui.js',
  'js/money-card.js',
  'js/money-card-ui.js',
  'js/money-pot.js',
  'js/money-pot-ui.js',
  'js/money-split.js',
  'js/money-split-ui.js',
  'js/money-home.js',
  'js/progress.js',
  'js/progress-ui.js',
  'js/life-stats.js',
  'js/life-stats-ui.js',
  'js/money-debts-ui.js',
  'js/wake.js',
  'js/wake-ui.js',
  'js/habits.js',
  'js/habits-ui.js',
  'js/habits-edit-ui.js',
  'js/meds.js',
  'js/meds-ui.js',
  'js/day-brief.js',
  'js/moods.js',
  'js/moods-ui.js',
  'js/eat.js',
  'js/eat-setup.js',
  'js/eat-ui.js',
  'js/eat-summary.js',
  'js/meals.js',
  'js/eat-meals-ui.js',
  'js/body.js',
  'js/body-ui.js',
  'js/fatloss.js',
  'js/fatloss-ui.js',
  'js/add-menu.js',
  'js/today.js',
  'js/app.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

// Fonts are optional: if a file is missing, the app still installs.
const OPTIONAL = [
  'fonts/PressStart2P.ttf',
  'fonts/PixelifySans.ttf'
];

// Install: download every app file into a new cache, then take over right away.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' })))
          .then(() => Promise.all(
            OPTIONAL.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {}))
          ))
      )
      .then(() => self.skipWaiting())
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