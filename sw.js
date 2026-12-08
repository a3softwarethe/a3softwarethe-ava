const cacheName = 'a3-software-v1';
const filesToCache = [
  './index.html',
  './eventos.html',
  './assets/a3_software.png',
  './assets/eventos_random.jpg',
  './assets/primeiro_encontro_1.jpeg',
  './assets/primeiro_encontro_turma_tarde.jpeg',
  './assets/sala_de_aula_1.jpeg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(cacheName).then((cache) => {
      return cache.addAll(filesToCache);
    })
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((response) => {
      return response || fetch(e.request);
    })
  );
});
