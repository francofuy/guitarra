// Guarda toda la app para que funcione sin conexión. Al cambiar algún archivo, sube VERSION.
const VERSION = 'cejilla-6';
const FILES = [
  './', './index.html', './css/app.css', './manifest.webmanifest',
  './fonts/archivo-notas.woff2', './fonts/inter-latin-wght-normal.woff2',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './js/acabado.js', './js/main.js', './js/audio.js', './js/board.js', './js/capture-worklet.js', './js/chords.js', './js/config.js', './js/diagram.js', './js/disco.js', './js/dsp.js', './js/exercises.js', './js/install.js', './js/lacuerda.js', './js/learn.js', './js/listener.js', './js/music.js', './js/names.js', './js/nativo.js', './js/pluck.js', './js/song.js', './js/songs.js', './js/store.js', './js/strum.js', './js/types.js', './js/ui.js',
  './js/data/lessons.js', './js/data/quizzes.js', './js/data/sequences.js', './js/data/songs.js',
  './js/views/chords.js', './js/views/guide.js', './js/views/home.js', './js/views/identify.js', './js/views/lesson.js', './js/views/player.js', './js/views/practice.js', './js/views/search.js', './js/views/settings.js', './js/views/songs.js', './js/views/tuner.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('cejilla-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Primero lo guardado: todos los archivos de una versión van juntos y nunca se mezclan.
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('./index.html'))) || fetch(e.request)));
});
