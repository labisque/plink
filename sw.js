// Keeps the whole app on the phone, so it opens with no internet. tools/list.mjs pack writes VERSION.
const VERSION = 'plink-110c8e327f';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/store.js', 'js/physics.js', 'js/pinball.js', 'js/marbles.js', 'js/gems.js', 'js/sound.js', 'js/basics.js',
  'fonts/unbounded-latin.woff2', 'fonts/unbounded-cyrillic.woff2', 'fonts/onest-latin.woff2', 'fonts/onest-cyrillic.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('plink-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('list.enc.json')) return;   // the list always comes from the net
  e.respondWith(caches.open(VERSION).then(async c =>
    await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
