// Service worker: deixa o catálogo funcionando offline (inclusive as fotos já vistas).
const VERSION = 'catalogo-v15';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];
const IMGS = 'catalogo-img';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  let haviaVelha = false;
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('catalogo-v') && k !== VERSION).map(k => { haviaVelha = true; return caches.delete(k); })
  )).then(() => self.clients.claim()).then(() => { if (haviaVelha) atualizarJanelas().catch(() => {}); }));
});
// Janela aberta com versão antiga não se atualiza sozinha: pergunta a versão e recarrega a que não responder certo.
async function atualizarJanelas() {
  for (const c of await self.clients.matchAll({ type: 'window' })) {
    const canal = new MessageChannel();
    const ok = await new Promise(r => { canal.port1.onmessage = e => r(e.data === 'cuido'); c.postMessage('versao-nova', [canal.port2]); setTimeout(() => r(false), 1500); });
    if (!ok) await c.navigate(c.url).catch(() => {});
  }
}
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}
// Fotos: usa a cópia salva; se não tiver, baixa do site. Se o site falhar ou passar de 3 s, busca a mesma foto nos servidores reserva.
const RESERVAS = ['https://cdn.jsdelivr.net/gh/renilsonjunior15-glitch/catalogo-baianao@main/', 'https://raw.githubusercontent.com/renilsonjunior15-glitch/catalogo-baianao/main/'];
const espera = ms => new Promise(r => setTimeout(r, ms));
async function baixarFoto(url, op = {}) {
  const res = await fetch(url, { ...op, signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
  if (!res.ok) throw new Error('status ' + res.status);
  const b = await res.blob(); // espera a foto inteira: download cortado no meio conta como falha
  if (!b.size || !b.type.startsWith('image/')) throw new Error('resposta inválida');
  return new Response(b, { headers: { 'Content-Type': b.type } });
}
async function foto(e) {
  const url = e.request.url.split('?')[0]; // "?r=" é só nova tentativa: guarda sempre com o nome original
  const cache = await Promise.race([caches.open(IMGS).catch(() => null), espera(2000)]);
  const hit = cache && await Promise.race([cache.match(url).catch(() => null), espera(2000)]); // memória do aparelho travada não pode travar a foto
  if (hit) return hit;
  let pronto = false;
  const site = baixarFoto(url).then(r => { pronto = true; return r; });
  const reserva = Promise.race([site.then(() => {}, () => {}), espera(3000)])
    .then(() => { if (pronto) throw 0; const [r1, r2] = RESERVAS.map(r => url.replace(self.registration.scope, r)); return baixarFoto(r1).catch(() => baixarFoto(r2)); });
  let res;
  try { res = await Promise.any([site, reserva]); }
  catch { await espera(1000); res = await baixarFoto(url, { cache: 'reload' }); }
  if (cache) cache.put(url, res.clone()).catch(() => {}); // aparelho sem espaço não pode impedir a foto de abrir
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
  if (url.origin === self.location.origin && url.pathname.includes('/img/')) e.respondWith(foto(e));
  else if (url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('gstatic.com')) e.respondWith(cacheFirst(req, 'catalogo-fonts'));
  else if (url.origin === self.location.origin) e.respondWith(shellFirst(req));
});
