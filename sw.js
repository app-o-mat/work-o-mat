// Serves the whole app from its own cache so it opens with no network.
// Bump VERSION on every deploy. The new version installs in the background and waits;
// the shell tells it to take over when the app is launched or brought back to the front.

const VERSION = 2;
// Cache Storage is shared across the origin, so the name includes this copy's scope.
const PREFIX = `work-o-mat ${self.registration.scope} `;
const CACHE = `${PREFIX}v${VERSION}`;

const FILES = [
  './',
  'styles.css',
  'app.js',
  'tools/timer.js',
  'tools/timer-view.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

// Bypass the HTTP cache so a new version never caches old files, and strip the
// "redirected" flag (e.g. a host redirecting to "/"), which WebKit refuses for navigations.
async function fetchFresh(url) {
  const response = await fetch(new Request(url, { cache: 'reload' }));
  if (!response.ok) throw new Error(`Failed to cache ${url}: ${response.status}`);
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, headers: response.headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(FILES.map(async (url) => cache.put(url, await fetchFresh(url)))),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))),
    ),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'take-over') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // Every page navigation inside the app gets the one cached page.
      const key = event.request.mode === 'navigate' ? './' : event.request;
      const cached = await cache.match(key, { ignoreSearch: true });
      return cached ?? fetch(event.request);
    }),
  );
});
