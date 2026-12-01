'use strict';
/* Still service worker — cache-first shell & catalog so the app opens
   instantly and the silent timer works 100% offline.
   Bump VERSION (and js/store.js VERSION) on every deploy; installed phones
   pick up the update the next time they open Still online. */
const VERSION = 'v1.2.1';
const CACHE = 'still-' + VERSION;
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './js/bell.js',
  './js/store.js',
  './js/player.js',
  './js/app.js',
  './data/catalog.json',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c =>
      c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))
    )
  );
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    await self.clients.claim();
    const keys = await caches.keys();
    // pipeparodi.com hosts other apps (Sudoku, Spotter, Task OS) on the same origin — only touch still-* caches
    await Promise.all(
      keys.filter(k => k.startsWith('still-') && k !== CACHE).map(k => caches.delete(k))
    );
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // Only intercept requests inside Still's own scope (never foreign apps on pipeparodi.com or cross-origin media)
  if (!url.href.startsWith(self.registration.scope)) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.status === 200) cache.put(e.request, res.clone()).catch(() => {});
      return res;
    } catch (_) {
      if (e.request.mode === 'navigate') {
        return (await cache.match('./index.html')) || Response.error();
      }
      return Response.error();
    }
  })());
});
