// Offline shell. Bump VERSION whenever a shipped file changes.
const VERSION = 'ritual-v46';
// The cut-out for pictures (networks and runtime) is fetched when it is first
// used and then kept across versions. Change the name when it changes.
const CUTOUT = 'ritual-cutout-2';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/fonts.css',
  'css/app.css',
  'js/cutout-worker.js',
  'js/cutout.js',
  'js/dates.js',
  'js/days.js',
  'js/edit.js',
  'js/food-ai.js',
  'js/food-page.js',
  'js/foods.js',
  'js/history.js',
  'js/icons.js',
  'js/items.js',
  'js/digits.js',
  'js/version.js',
  'js/keyboard.js',
  'js/main.js',
  'js/matte.js',
  'js/migrate.js',
  'js/photo-sheet.js',
  'js/picture-sheet.js',
  'js/pictures.js',
  'js/products.js',
  'js/settings.js',
  'js/sound.js',
  'js/spring.js',
  'js/state.js',
  'js/store.js',
  'js/task.js',
  'js/today.js',
  'js/ui.js',
  'js/view.js',
  'fonts/nunito-latin.woff2',
  'img/dumbbells.webp',
  'img/miswak.webp',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icon.svg',
];

// GitHub Pages lets browsers keep files for ten minutes. The shell is always
// fetched past that copy, or a new version would be filled with old files.
self.addEventListener('install', (e) => {
  const fresh = SHELL.map((url) => new Request(url, { cache: 'reload' }));
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== CUTOUT).map((k) => caches.delete(k)))
        .then(() => self.clients.claim())
        .then(() => {
          // versions before 39 cannot reload themselves; do it for them once.
          // Not awaited: the reload itself waits for this worker to be active.
          if (keys.some((k) => k !== CUTOUT && Number(k.split('-v')[1]) < 39)) {
            self.clients.matchAll({ type: 'window' })
              .then((all) => all.forEach((c) => c.navigate(c.url).catch(() => {})));
          }
        })),
  );
});

// The version on the device answers at once, like an installed app. A newer one
// is fetched as a whole in the background (install, above) and takes over.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.url.includes('/vendor/cutout/')) {
    e.respondWith(
      caches.open(CUTOUT).then(async (c) => {
        const kept = await c.match(e.request);
        if (kept) return kept;
        const res = await fetch(e.request);
        if (res.ok) c.put(e.request, res.clone());
        return res;
      }),
    );
    return;
  }
  const url = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(
    caches.open(VERSION).then(async (c) => {
      const kept = await c.match(url);
      if (kept) return kept;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }),
  );
});
