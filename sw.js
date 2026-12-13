// Wasleh service worker: the store opens without internet from the last visit.
// - the page (index.html): network first (3 s), else the saved copy, so a new version shows at once when online
// - styles, icons, manifest: the saved copy at once, refreshed in the background
// - Firebase SDK 10.12.2 + fonts: saved once (a fixed version never changes)
// - product pictures: saved copy, refreshed in the background (last 80)
// Firestore / sign-in requests are never touched (Firestore keeps its own offline copy in the browser).
// Change VERSION to drop the old saved copies.
const VERSION = 'v1';
const SHELL = 'wasleh-shell-' + VERSION;
const LIBS = 'wasleh-libs-v1';
const IMGS = 'wasleh-img-v1';
const KEEP = [SHELL, LIBS, IMGS];
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const SHELL_FILES = ['./', './styles.css', './manifest.webmanifest', './icons/icon-192.png', './icons/favicon-32.png'];
const SDK_FILES = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map((f) => SDK + f);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map((u) => shell.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    const libs = await caches.open(LIBS);
    await Promise.all(SDK_FILES.map((u) => libs.add(new Request(u, { mode: 'cors' })).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('wasleh-') && !KEEP.includes(n)).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

function timeout(ms) { return new Promise((resolve) => setTimeout(() => resolve(null), ms)); }

async function pageFirst(request) {
  const cache = await caches.open(SHELL);
  const net = fetch(request).then((res) => {
    if (res && res.ok) cache.put('./', res.clone()).catch(() => null);
    return res;
  }).catch(() => null);
  const res = await Promise.race([net, timeout(3000)]);
  if (res) return res;
  const saved = await cache.match('./');
  if (saved) return saved;
  const late = await net;
  return late || new Response('<h1 dir="rtl" style="font-family:sans-serif;text-align:center;margin-top:40vh">📴 ما في إنترنت</h1>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function savedThenRefresh(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request);
  const net = fetch(request).then(async (res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(request, res.clone()).catch(() => null);
      if (max) {
        const keys = await cache.keys();
        for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
      }
    }
    return res;
  }).catch(() => null);
  return saved || (await net) || Response.error();
}

async function savedForever(request) {
  const cache = await caches.open(LIBS);
  const saved = await cache.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone()).catch(() => null);
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') { event.respondWith(pageFirst(req)); return; }
    if (url.pathname.endsWith('/sw.js')) return;
    if (/\.(css|png|webmanifest|svg|ico)$/.test(url.pathname)) { event.respondWith(savedThenRefresh(req, SHELL)); return; }
    return;
  }
  if (url.href.startsWith(SDK) || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com') {
    event.respondWith(savedForever(req));
    return;
  }
  if (req.destination === 'image') event.respondWith(savedThenRefresh(req, IMGS, 80));
});
