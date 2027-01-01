'use strict';
// Only the game and its own assets are cached, never other GitHub Pages projects.
const prefix = 'mime-a-la-carte-';
const cacheName = prefix + '2.2';
const absolute = path => new URL(path, self.registration.scope).href;
const home = absolute('./');
const entry = absolute('index.html');
const assets = ['manifest.webmanifest','icons/mimes.svg','icons/mimes-180.png',
                'icons/mimes-192.png','icons/mimes-512.png'].map(absolute);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Use a release URL to avoid an older cached page on the first install.
    const response = await fetch(entry + '?v=2.2', {cache:'reload'});
    if (!response.ok || !(await response.clone().text()).includes('name="mimes-app"')) {
      throw new Error('Jeu indisponible');
    }
    await cache.addAll(assets.map(url => new Request(url, {cache:'reload'})));
    await cache.put(entry, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
                          .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function navigate(request) {
  const cache = await caches.open(cacheName);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(request, {cache:'no-cache',signal:controller.signal});
    if (response.ok && !response.redirected && (await response.clone().text()).includes('name="mimes-app"')) {
      try { await cache.put(entry, response.clone()); } catch { /* The game is still playable online. */ }
      return response;
    }
    return await cache.match(entry) || response;
  } catch {
    return await cache.match(entry) || Response.error();
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (request.mode === 'navigate' && (url.href === home || url.href === entry)) {
    event.respondWith(navigate(request));
  } else if (assets.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache =>
      await cache.match(url.href) || fetch(request)));
  }
});
