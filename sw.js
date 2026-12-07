// Service worker: deixa o catálogo funcionando offline (inclusive as fotos já vistas).
const VERSION = 'catalogo-v10';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];
const IMGS = 'catalogo-img';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('catalogo-v') && k !== VERSION).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}
// Rede primeiro: com internet, sempre pega a versão nova; sem internet, usa a cópia salva.
async function shellFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
  }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.includes('/img/')) e.respondWith(cacheFirst(req, IMGS));
  else if (url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('gstatic.com')) e.respondWith(cacheFirst(req, 'catalogo-fonts'));
  else if (url.origin === self.location.origin) e.respondWith(shellFirst(req));
});
