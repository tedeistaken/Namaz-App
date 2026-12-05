const C = 'namaz-v1';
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

// Önce telefondaki kopya açılır, arkada güncelleme denenir.
// Site özel/kapalı olsa bile uygulama telefondaki kopyadan açılır.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    const cached = (await c.match(e.request, { ignoreSearch: true })) ||
      (e.request.mode === 'navigate' ? await c.match('./index.html') : null);
    const net = fetch(e.request).then(async r => {
      if (r.ok && r.type === 'basic') {
        const isPage = e.request.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/');
        if (!isPage) {
          c.put(e.request, r.clone());
        } else {
          const t = await r.clone().text();
          // Giriş/özel site sayfası kopyanın üstüne yazılmasın
          if (t.includes('<title>Namaz</title>')) c.put(e.request, r.clone());
        }
      }
      return r;
    }).catch(() => cached);
    return cached || net;
  })());
});
