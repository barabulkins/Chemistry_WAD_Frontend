const CACHE_PREFIX = 'chemlab-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}v1.4`;
const scope = new URL(self.registration.scope);
const shell = new URL('index.html', scope);
const apiPath = new URL('api', scope).pathname;

const STATIC_ASSETS = [
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './default.jpg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './media/limestone.jpg',
  './media/marble.jpg',
  './media/zinc.jpg',
];

async function precacheApp() {
  const response = await fetch(new URL('pwa-assets.json', scope), { cache: 'no-store' });
  if (!response.ok) throw new Error(`Список файлов сборки: HTTP ${response.status}`);

  const manifest = await response.json();
  const buildFiles = Object.values(manifest).flatMap(({ file, css = [], assets = [] }) => [file, ...css, ...assets]);
  const files = [...new Set([...STATIC_ASSETS, ...buildFiles])];
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(files.map((file) => new Request(new URL(file, scope), { cache: 'reload' })));
  await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheApp());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const obsolete = names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME);
    await Promise.all(obsolete.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function serveNavigation(request, url) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok && (url.pathname === scope.pathname || url.pathname === shell.pathname)) {
      await cache.put(shell, response.clone());
    }
    return response;
  } catch {
    return (await cache.match(shell)) ?? Response.error();
  }
}

async function serveAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  // REST API использует текущую сессию. При недоступности сети клиент переключается на MockStore.
  if (url.pathname === apiPath || url.pathname.startsWith(`${apiPath}/`) || request.headers.has('Range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(serveNavigation(request, url));
  } else if (['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) {
    event.respondWith(serveAsset(request));
  }
});
