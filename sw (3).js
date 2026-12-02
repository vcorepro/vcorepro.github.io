/*
  VCORE Field Inspections - offline helper ("service worker")
  ------------------------------------------------------------
  Keeps a copy of the app's files on the phone so it opens fast and with no signal.
  - Dec 2, 2026: the app page now opens from the saved copy right away (fast launch,
    short Android launch screen). At the same time it checks the internet for a newer
    version. If it finds one, it saves it and the app shows a
    "New version ready - tap to update" bar.
  - Icons and the manifest are served from the saved copy.
  Your inspections, photos, and signatures are NOT here - they stay in the
  browser's storage on the phone and are never sent anywhere.

  When icons or the manifest change, change CACHE_VERSION below (any new text).
*/
const CACHE_VERSION = 'vcore-app-v7';   // Dec 2, 2026: open from saved copy, update in background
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

// Download the app page and, if it is different from the saved copy, save it and
// tell the open app so it can show the "New version ready" bar.
async function refreshAppPage() {
  const cache = await caches.open(CACHE_VERSION);
  const fresh = await fetch('./index.html', { cache: 'no-store' });
  if (!fresh.ok) return;
  const old = await cache.match('./index.html');
  const newText = await fresh.clone().text();
  const oldText = old ? await old.text() : '';
  if (newText === oldText) return;
  await cache.put('./index.html', fresh);
  if (!old) return;                                   // first save: nothing to announce
  const wins = await self.clients.matchAll({ type: 'window' });
  // Give the page a moment to finish starting before sending the message.
  setTimeout(() => wins.forEach(w => w.postMessage('vcore-update')), 3000);
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // The app page: saved copy first (instant), check for a newer version in the background.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then(hit => hit || fetch(req))
    );
    event.waitUntil(refreshAppPage().catch(() => {}));  // no signal: just keep the saved copy
    return;
  }

  // Everything else (icons, manifest): saved copy first, network if missing.
  event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
