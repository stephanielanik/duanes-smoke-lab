const scope = new URL(self.registration.scope);
const cachePrefix = 'duanes-smoke-lab-' + encodeURIComponent(scope.pathname) + '-';
const cacheName = cachePrefix + 'shell-v44';
const shell = [
  './', './index.html', './offline.html', './style.css', './print.css', './manifest.webmanifest',
  './assets/logo.png', './assets/print-logo.png', './assets/recipe-placeholder.webp',
  './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png',
  './js/app.js', './js/data.js', './js/storage.js', './js/views.js', './js/printing.js', './js/photo-editor.js', './js/guides.js',
  './content/recipes.json', './content/guides.json'
];

async function cacheRelease() {
  const cache = await caches.open(cacheName);
  const requestFor = path => new Request(new URL(path, scope), { cache: 'reload' });
  await cache.addAll(shell.map(requestFor));

  const catalog = await cache.match(new URL('./content/recipes.json', scope));
  const { recipes } = await catalog.json();
  const paths = new Set();
  for (const recipe of Array.isArray(recipes) ? recipes : []) {
    if (recipe?.reviewStatus !== 'reviewed') continue;
    const serving = Array.isArray(recipe.servingImages) ? recipe.servingImages : [];
    for (const image of [recipe.primaryImage, ...serving]) {
      // Keep this path constraint aligned with bundledImage in js/data.js.
      if (typeof image?.src === 'string' &&
          /^assets\/recipes\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(image.src) &&
          typeof image.alt === 'string' && image.alt.trim()) paths.add(image.src);
    }
  }
  const guideFile = await cache.match(new URL('./content/guides.json', scope));
  const guideSections = await guideFile.json();
  for (const section of Object.values(guideSections).filter(Array.isArray)) {
    for (const entry of section) {
      if (entry?.reviewStatus !== 'reviewed' || !Array.isArray(entry.blocks)) continue;
      for (const block of entry.blocks) {
        // Same local path constraint as guideImage in js/guides.js.
        if (block?.type === 'image' && typeof block.src === 'string' &&
            /^assets\/guides\/[a-z0-9-]+\/[-a-z0-9]+\.webp$/.test(block.src) &&
            typeof block.alt === 'string' && block.alt.trim()) paths.add(block.src);
      }
    }
  }
  await cache.addAll([...paths].map(requestFor));
}

self.addEventListener('install', event => {
  event.waitUntil(cacheRelease());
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
