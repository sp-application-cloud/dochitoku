/*
 * どっち得？（PWA版）の Service Worker：一度開けば、電波がなくても起動できるようにする。
 * - ページ（HTML）：ネット優先。更新があればすぐ反映し、つながらないときは保存しておいたものを使う
 *   （比較画面など、どの画面の URL で開いても同じページなので、1つだけ保存する）
 * - JS・画像など（_expo/static/ 以下）：保存したものを優先（ファイル名にハッシュが入っているので古くならない）
 * CACHE の名前は scripts/build-pwa.js がビルドごとに書き換える。
 */
const CACHE = 'dotchitoku-dev';
const BASE = new URL('./', self.location).pathname;
const PRECACHE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new URL(p, self.location).toString())))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dotchitoku-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    // GitHub Pages は画面の URL（/compare/meal など）を 404.html（中身は同じページ）で返すため、404 でも保存する
    if (response.ok || response.status === 404) cache.put(BASE, response.clone());
    return response;
  } catch {
    return (await cache.match(BASE)) || (await cache.match(request)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  event.respondWith(request.mode === 'navigate' ? networkFirst(request) : cacheFirst(request));
});
