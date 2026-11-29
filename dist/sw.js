/* Network first. Only app files are cached; audio streams stay under browser control. */
'use strict';
var cacheName = 'sakina-tv-shell-v2';
var shell = ['./', 'index.html', 'app.js', 'style.css', 'reading.js', 'playback.js', 'recitation.js',
  'mosque.svg', 'amiri-quran.ttf', 'quran.json', 'azkar.json', 'sources.html',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
var urls = shell.map(function (file) { return new URL(file, self.registration.scope).href; });

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(cacheName).then(function (cache) {
    return cache.addAll(shell.map(function (file) { return new Request(file, {cache: 'reload'}); }));
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.indexOf('sakina-tv-shell-') === 0 && key !== cacheName;
    }).map(function (key) { return caches.delete(key); }));
  }));
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET' || urls.indexOf(request.url) < 0) return;
  event.respondWith(fetch(request).then(function (response) {
    if (response.ok) {
      var copy = response.clone();
      event.waitUntil(caches.open(cacheName).then(function (cache) {
        return cache.put(request, copy);
      }).catch(function () { /* Online delivery remains available. */ }));
    }
    return response;
  }).catch(function () {
    return caches.match(request, {cacheName: cacheName}).then(function (cached) {
      return cached || Response.error();
    });
  }));
});
