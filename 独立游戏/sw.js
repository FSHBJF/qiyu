/* 漆遇离线资源。发布新版本时更新缓存名，让页面和脚本一起换代。 */
const CACHE = 'qiyu-game-v5';
const ASSETS = [
  './index.html',
  './styles.css?v=20261207-2',
  './mobile.css?v=20261207-2',
  './atelier.css?v=20261207-2',
  './app.js?v=20261207-2',
  './mobile.js?v=20261207-2',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];
const assetUrls = new Set(ASSETS.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async cache => {
        await cache.addAll(ASSETS.slice(0, 6));
        await Promise.allSettled(ASSETS.slice(6).map(path => cache.add(path)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('qiyu-game-') && key !== CACHE).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const network = fetch(request).then(async response => {
      if (response.ok) await (await caches.open(CACHE)).put('./index.html', response.clone());
      return response;
    }).catch(() => null);
    event.waitUntil(network.then(() => {}));
    event.respondWith((async () => {
      let timeout;
      const response = await Promise.race([network, new Promise(resolve => {timeout=setTimeout(()=>resolve(null),3500);})]);
      clearTimeout(timeout);
      if(response?.ok)return response;
      const cached=await caches.match('./index.html');
      return cached || response || await network || new Response('工坊暂时无法连接，请联网后重试。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
    return;
  }

  if (!assetUrls.has(url.href)) return;
  event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
    }
    return response;
  })));
});
