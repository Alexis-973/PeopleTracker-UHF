// PeopleTracker — minimal service worker
// Caches only the static app shell (never the Azure API). Lets the
// "new version available" banner in index.html work via SKIP_WAITING.

const CACHE_NAME = 'peopletracker-uhf-shell-v1';
const SHELL_FILES = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

// Network-first for everything. Only fall back to the cached shell for
// same-origin navigation/static requests when offline — API calls to the
// Azure backend are never cached and always hit the network.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // let API/CDN requests pass through untouched

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (req.method === 'GET' && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
