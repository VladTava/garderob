// Офлайн-кэш приложения. При изменении файлов — увеличь VERSION.
const VERSION = 'v15';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'ai.js', 'manifest.webmanifest',
               'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
// Нейросеть для вырезания фона — кэшируем навсегда после первой загрузки
const LIB_HOSTS = ['cdn.jsdelivr.net', 'staticimgly.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open('shell-' + VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('shell-') && k !== 'shell-' + VERSION).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open('lib').then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin === location.origin) {
    // сначала сеть (чтобы обновления доезжали), без сети — кэш
    e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => {
      if (r.ok) caches.open('shell-' + VERSION).then(c => c.put(e.request, r.clone()));
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true})));
  }
});
