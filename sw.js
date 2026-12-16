/* Вкъщи service worker: the app works offline; data syncs when the connection returns. */
const V = 'vk-v17';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'cal-core.js', 'fonts.css', 'manifest.json', 'vendor/supabase.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['lidl.bg','kaufland.bg','billa.bg','tmarket.bg','fantastico.bg','metro.bg','dm-drogeriemarkt.bg','lillydrogerie.bg','subra.bg','praktiker.bg','mr-bricolage.bg','jysk.bg','technopolis.bg'].map((d) => 'logos/' + d + '.png')];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return; // data always live
  // app files: network first (fresh after an update), cache when offline; fonts & logos: cache first
  const cacheFirst = u.pathname.includes('/fonts/') || u.hostname === 'www.google.com';
  e.respondWith(cacheFirst
    ? caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { const c = res.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); return res; }))
    : fetch(e.request, { cache: 'no-cache' }).then((res) => { if (res.ok && u.origin === location.origin) { const c = res.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); } return res; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

// ---- известия ----
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Вкъщи', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || './' },
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'bg',
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) return c.navigate(url).then((w) => (w || c).focus());
    return self.clients.openWindow(url);
  }));
});
