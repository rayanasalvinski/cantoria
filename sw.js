// Faz o Cantoria abrir sem internet: guarda uma cópia do app e usa a cópia quando a rede falha.
// Com internet, sempre busca a versão nova primeiro (assim as atualizações chegam sozinhas).
const CACHE = 'cantoria';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-180.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  if (e.request.url.includes('/__box/')) return; // vídeo do HD da TV box: o app serve direto, sem guardar cópia
  e.respondWith(
    fetch(e.request)
      .then(resp => {
        if (resp.ok || resp.type === 'opaque') { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return resp;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
