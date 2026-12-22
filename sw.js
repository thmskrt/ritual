// Offline shell. Bump VERSION whenever a shipped file changes.
const VERSION = 'ritual-v40';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/fonts.css',
  'css/app.css',
  'js/main.js',
  'js/card.js',
  'js/dates.js',
  'js/emblem.js',
  'js/icons.js',
  'js/odometer.js',
  'js/sound.js',
  'js/spring.js',
  'js/store.js',
  'js/streak.js',
  'js/tiers.js',
  'fonts/archivo-latin.woff2',
  'fonts/archivo-latin-ext.woff2',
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
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
        .then(() => self.clients.claim())
        .then(() => {
          // versions before 39 cannot reload themselves; do it for them once.
          // Not awaited: the reload itself waits for this worker to be active.
          if (keys.some((k) => Number(k.split('-v')[1]) < 39)) {
            self.clients.matchAll({ type: 'window' })
              .then((all) => all.forEach((c) => c.navigate(c.url).catch(() => {})));
          }
        })),
  );
});

// Network first so updates arrive, asking the server every time whether a file
// changed; the cache answers when offline.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))),
  );
});
