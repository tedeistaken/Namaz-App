const C = 'namaz-v2';
const FILES = ['./', './index.html', './icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  const isPage = e.request.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/');

  if (isPage) {
    // Önce güncel sayfa (3,5 sn), olmazsa telefondaki kopya.
    // Giriş/özel site sayfası gelirse kopyanın üstüne yazılmaz.
    e.respondWith((async () => {
      const c = await caches.open(C);
      const cached = await c.match('./index.html');
      try {
        const ac = new AbortController();
        const t = setTimeout(() => ac.abort(), 3500);
        const r = await fetch(u.href, { signal: ac.signal, cache: 'no-store' });
        clearTimeout(t);
        if (r.ok) {
          const txt = await r.clone().text();
          if (txt.includes('<title>Namaz</title>')) {
            c.put('./index.html', r.clone());
            return r;
          }
        }
      } catch (_) {}
      return cached || fetch(e.request);
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(C);
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && r.type === 'basic') c.put(e.request, r.clone());
    return r;
  })());
});
