// Service worker : garde une copie des pages visitées pour un usage hors ligne.
// Stratégie : fichiers de /_astro/ (noms hachés, jamais modifiés) servis depuis
// la copie locale ; pages : réseau d'abord, copie locale si le réseau ne répond pas.
// Préchargement des navigations : la requête part pendant le réveil du worker
// (sinon, sur Android, ce réveil retarde chaque changement de page).
const CACHE = 'synther-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.registration.navigationPreload?.enable())
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).pathname.includes('/_astro/')) {
    event.respondWith(caches.match(request).then((cached) => cached || fromNetwork(request)));
    return;
  }
  event.respondWith(fromNetwork(request, event.preloadResponse));
});

function fromNetwork(request, preloaded) {
  return Promise.resolve(preloaded)
    .then((response) => response || fetch(request))
    .then((response) => {
      if (response.ok && (response.type === 'basic' || response.type === 'cors')) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request).then((cached) => cached || Response.error()));
}
