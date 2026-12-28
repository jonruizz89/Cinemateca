// Service worker de Cinemateca
const CACHE = 'cinemateca-v2';
const IMG_CACHE = 'cinemateca-img-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './zxing.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // caches es común a todo jonruizz89.github.io: borrar solo las de esta app
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('cinemateca-') && k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) {
    // Red primero (siempre la última versión); sin conexión, la copia guardada
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const res = await fetch(e.request, e.request.mode === 'navigate' ? {cache: 'no-cache'} : undefined);
        if (res.ok) { e.waitUntil(c.put(e.request, res.clone())); return res; }
        return (await c.match(e.request)) || res;
      } catch (err) {
        return (await c.match(e.request)) || (e.request.mode === 'navigate' && await c.match('./index.html')) || Response.error();
      }
    })());
  } else if (u.hostname === 'image.tmdb.org') {
    e.respondWith(caches.open(IMG_CACHE).then(async c => {
      const cached = await c.match(e.request);
      if (cached) return cached;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') e.waitUntil(c.put(e.request, res.clone()));
      return res;
    }));
  }
});
