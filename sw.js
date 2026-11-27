// Serves the whole app from its own cache so it opens with no network.
// Bump VERSION on every deploy. The new version installs in the background and waits;
// the shell tells it to take over when the app is launched or brought back to the front.
//
// On a development host there's no cache: if an older version of this worker is still
// installed there, this one replaces it at once, clears the caches, unregisters itself
// and reloads the page, so the page runs the latest files.

// When you change VERSION, change the number in the README's Version section to match (ADR 0003).
const VERSION = 35;

const FILES = [
  './',
  'styles.css',
  'app.js',
  'controls.js',
  'wake-lock.js',
  'footer.js',
  'tools/timer.js',
  'tools/timer-view.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

// Same rule as in app.js.
const isDevelopmentHost = (host) =>
  ['localhost', '127.0.0.1', '[::1]'].includes(host) || host.endsWith('.localhost');

if (isDevelopmentHost(self.location.hostname)) {
  removeSelf();
} else {
  serveFromCache();
}

function removeSelf() {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key.startsWith('work-o-mat')).map((key) => caches.delete(key)));
        await self.registration.unregister();
        // Refresh the browser's HTTP cache too, so the reload can't pick up the old files
        // (which would register this worker again).
        await Promise.allSettled(FILES.map((url) => fetch(new Request(url, { cache: 'reload' }))));
        const pages = await self.clients.matchAll({ type: 'window' });
        // Older pages may already be reloading themselves; a failed navigate doesn't matter.
        await Promise.allSettled(pages.map((page) => page.navigate(page.url)));
      })(),
    );
  });
}

function serveFromCache() {
  // Cache Storage is shared across the origin, so the name includes this copy's scope.
  const PREFIX = `work-o-mat ${self.registration.scope} `;
  const CACHE = `${PREFIX}v${VERSION}`;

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
    // The page asks which version served it, to show it in the Footer.
    if (event.data === 'version') event.ports[0]?.postMessage(VERSION);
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
}
