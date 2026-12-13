const CACHE = 'nex-shell-omni701-fontfix';
const ASSETS = ['./','./index.html', './style.css?v=701', './math7-config.js?v=701','./mathjax-tex-svg.js?v=701',
 ...['app','agent','intelligence','artifacts','omni-shell','model-caps','quota','task','themes','sync-state','context65','custom7','thinking7','model-display','math7'].map(x=>'./'+x+'.js?v=701')];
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
