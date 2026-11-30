/* Släktvis service worker – genererad av build.py för v1.21.04. Ändra inte för hand. */
const VERSION = '1.21.04';
const APP_CACHE = 'slaktvis-app-v' + VERSION;   // byts vid varje version, gamla raderas
const LIB_CACHE = 'slaktvis-libs-v1';           // cdnjs-bibliotek, versionerade URL:er, behålls
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const app = await caches.open(APP_CACHE);
    await Promise.all(SHELL.map(u => app.add(u).catch(() => {})));
    const lib = await caches.open(LIB_CACHE);
    await Promise.all(LIBS.map(async u => {
      try {
        const req = new Request(u, { mode: 'no-cors' });
        if (await lib.match(req)) return;
        const res = await fetch(req);
        await lib.put(req, res);          // opaque svar går bra att spara med put
      } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(k => k.startsWith('slaktvis-app-v') && k !== APP_CACHE)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('.pdf')) { e.respondWith(pdfFetch(req)); return; }   // manualen: nätet först, annars sparad kopia
    if (req.mode === 'navigate') e.respondWith(networkFirst(req));
    else e.respondWith(cacheFirst(req, APP_CACHE));
    return;
  }
  if (url.hostname === 'cdnjs.cloudflare.com') e.respondWith(cacheFirst(req, LIB_CACHE));
  // övrigt (t.ex. kartplattor) går direkt mot nätet
});

async function networkFirst(req) {
  const cache = await caches.open(APP_CACHE);
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(req, { signal: ctrl.signal });
    clearTimeout(t);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./'));
    if (hit) return hit;
    throw err;
  }
}

async function pdfFetch(req) {
  const cache = await caches.open(APP_CACHE);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
}
