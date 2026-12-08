const scope = new URL(self.registration.scope);
const cachePrefix = 'duanes-smoke-lab-' + encodeURIComponent(scope.pathname) + '-';
const cacheName = cachePrefix + 'shell-v2';
const shell = [
  './', './index.html', './offline.html', './style.css', './manifest.webmanifest',
  './assets/logo.png', './assets/print-logo.png',
  './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png',
  './js/app.js', './js/data.js', './js/storage.js', './js/views.js',
  './content/recipes.json', './content/guides.json'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(shell.map(path => new Request(new URL(path, scope), { cache: 'reload' })))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === 'navigate') return cache.match('./offline.html');
      throw error;
    }
  }));
});
