// Rede primeiro (sempre a versão mais nova); sem internet ou com rede lenta, usa a cópia guardada.
const CACHE = 'sorteador-v2';
const ARQUIVOS = ['/', '/estilo.css', '/comum.js', '/filtros.js', '/notas-pires-film.js', '/app.js', '/pwa.js',
  '/logo.svg', '/seta.svg', '/icone-192.png', '/manifest.webmanifest', 
  '/fontes/chakra-petch-700.woff2', '/fontes/plex-mono-500.woff2', '/fontes/instrument-sans.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !ARQUIVOS.includes(url.pathname)) return;
  const rede = fetch(e.request).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(url.pathname, r.clone());
    return r;
  });
  const guardado = () => caches.match(url.pathname);
  const lento = new Promise((ok) => setTimeout(ok, 3000)).then(guardado);
  e.respondWith(Promise.race([rede, lento.then((r) => r || rede)]).catch(async () => (await guardado()) || Response.error()));
  e.waitUntil(rede.catch(() => {}));
});
