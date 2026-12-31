const scope = new URL(self.registration.scope);
const prefix = `tools-please-offline:${scope.pathname}:`;
const cacheName = prefix + BUILD_ID;
const files = APP_FILES.map(file => new URL(file, scope).href);
const home = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      await cache.addAll(files.map(url => new Request(url, { cache: 'reload' })));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const asset = url.origin + url.pathname;
  if (request.mode === 'navigate' && (asset === scope.href || asset === home)) {
    event.respondWith((async () => {
      try { return await fetch(request); }
      catch {
        const cached = await (await caches.open(cacheName)).match(home);
        if (!cached) throw new Error('Offline app files are unavailable. Reopen online to prepare offline access.');
        return cached;
      }
    })());
  } else if (files.includes(asset)) {
    event.respondWith((async () => {
      const cached = await (await caches.open(cacheName)).match(asset);
      return cached ?? fetch(request);
    })());
  }
});
