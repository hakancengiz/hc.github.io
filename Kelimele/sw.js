'use strict';

const cachePrefix = 'kelimele-app-';
const cacheName = cachePrefix + 'v4';
const root = new URL('./', self.location.href);
const indexUrl = new URL('index.html', root);
const assetUrls = [
  'manifest.webmanifest',
  'img/favicon.svg',
  'img/favicon-32.png',
  'img/apple-touch-icon.png',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon-maskable-512.png',
].map(path => new URL(path, root).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const files = [indexUrl.href, ...assetUrls].map(url => new Request(url, { cache: 'reload' }));
    await cache.addAll(files);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function loadGame(request) {
  let response;
  try {
    response = await fetch(request);
  } catch {
    const cache = await caches.open(cacheName);
    return await cache.match(indexUrl.href) || Response.error();
  }

  if (response.ok && !response.redirected) {
    try {
      const cache = await caches.open(cacheName);
      await cache.put(indexUrl.href, response.clone());
    } catch {
      // A cache write failure should not block an online launch.
    }
  }
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== root.origin) return;

  if (request.mode === 'navigate' && (url.pathname === root.pathname || url.pathname === indexUrl.pathname)) {
    event.respondWith(loadGame(request));
  } else if (assetUrls.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return await cache.match(request) || fetch(request);
    })());
  }
});
