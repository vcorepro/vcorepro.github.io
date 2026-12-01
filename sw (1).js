/*
  VCORE Field Inspections - offline helper ("service worker")
  ------------------------------------------------------------
  Keeps a copy of the app's files on the phone so it opens with no signal.
  - The app page is fetched fresh when online (so updates show up right away),
    and the saved copy is used when offline.
  - Icons and the manifest are served from the saved copy.
  Your inspections, photos, and signatures are NOT here - they stay in the
  browser's storage on the phone and are never sent anywhere.

  When you publish a new version, change CACHE_VERSION below (any new text).
*/
const CACHE_VERSION = 'vcore-app-v4';   // Nov 30, 2026: inspector app icon (v3 = first GitHub Pages version)
const APP_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_VERSION).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // Remove saved copies from older versions.
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // The app page: try the network first (latest version), fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Everything else (icons, manifest): saved copy first, network if missing.
  event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
