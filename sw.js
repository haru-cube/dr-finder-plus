// DR finder Plus: the service worker that lets the page be installed and opened offline.
// The page (index.html) comes from the network when there is one, so a new version shows at
// once; otherwise from the cache.  app.js carries its version in ?v=, so a cached copy is
// always the right one.  The build writes the version into VERSION and APP below.
const VERSION = 'dev';
const APP = 'app.js';
const CACHE = 'drfp-' + VERSION;
const CORE = ['./', 'index.html', APP, 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('drfp-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if(r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if(r.mode === 'navigate'){
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(k => k.put('index.html', c)); return res; })
      .catch(() => caches.match('index.html').then(m => m || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
    if(res.ok){ const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); }
    return res; })));
});
