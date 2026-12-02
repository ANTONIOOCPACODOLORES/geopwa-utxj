//•	sw.js: administra el almacenamiento en caché y las solicitudes de recursos.
const CACHE_NAME = 'geopwa-v1';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.json', './icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

// Limpia cachés de versiones anteriores
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Caché primero; si no está, red y se guarda (Leaflet y tiles incluidos)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request).then((resp) => {
        if (resp.ok || resp.type === 'opaque') {
          const copia = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, copia));
        }
        return resp;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
