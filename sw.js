// Uygulama dosyalarini telefonda saklar; internet yokken de acilir. Kanal verisine karismaz.
const AD = 'dm-1', DOSYA = ['./', 'stil.css', 'uygulama.js', 'manifest.webmanifest', 'rakam.woff2', 'rakam-ek.woff2', 'simge-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(AD).then((c) => c.addAll(DOSYA)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((a) => a.startsWith('dm-') && a !== AD).map((a) => caches.delete(a)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); caches.open(AD).then((c) => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, {ignoreSearch: true}).then((r) => r || caches.match('./'))));
});
