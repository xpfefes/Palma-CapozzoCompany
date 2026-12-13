const CACHE = 'nex-shell-omni68-private1';
const ASSETS = [
  './',
  './index.html',
  './style.css?v=68',
  './app.js?v=68',
  './model-display.js?v=68',
  './model-caps.js?v=67vision',
  ...['app', 'agent', 'intelligence', 'artifacts', 'omni-shell', 'model-caps', 'quota', 'task', 'themes', 'sync-state', 'context65'].map(
    (x) => './' + x + '.js?v=67',
  ),
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then(async (c) => {
        await c.addAll(ASSETS);
        await Promise.allSettled(
          ['config.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'].map((x) =>
            c.add('./' + x),
          ),
        );
      })
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('nex-shell-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
