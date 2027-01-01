// Offline support: every file the app needs is cached on first visit,
// then served from the device. Bump VERSION when app files change.
// Voice recordings live in their own cache, kept across app updates; the
// app fills it in the background (see cacheVoices in js/app.js).
const VERSION = 'stillwell-v15';
const VOICE_CACHE = 'stillwell-voice';
const FILES = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/content.js',
  './js/engine.js',
  './js/audio.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== VOICE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first: the app never waits on the network once installed.
// In the background, refresh the cached copy when online.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // recordings and music share one cache that survives app updates
  const isVoice = url.pathname.includes('/voice/') || url.pathname.includes('/audio/');
  e.respondWith(
    caches.open(isVoice ? VOICE_CACHE : VERSION).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const refresh = () => fetch(e.request)
        .then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; })
        .catch(() => null);
      // lists of recordings: fresh when online (new lines arrive with app
      // updates), the saved copy otherwise or if the network is slow
      if (url.pathname.endsWith('manifest.json') && isVoice) {
        const net = await Promise.race([refresh(), new Promise((r) => setTimeout(() => r(null), 3000))]);
        if (net) return net;
        if (hit) return hit;
      }
      if (hit) {
        // recordings never change in place (see rev in voice/manifest.json)
        if (!(isVoice && url.pathname.endsWith('.mp3'))) e.waitUntil(refresh());
        return hit;
      }
      const res = await refresh();
      if (res) return res;
      if (isVoice) return Response.error();
      return (await cache.match('./index.html')) || Response.error();
    })
  );
});
