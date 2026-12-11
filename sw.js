/* Sahly Super — offline shell.
 * Only the app shell is cached; sync traffic (/api, ?token=) always goes to the network.
 * Bump CACHE on every deploy that changes any shell file.
 */
var CACHE = 'sahly-super-v63';
var ASSETS = ['./', './index.html', './app.css', './app.js', './core.js', './i18n.js', './app3.js', './qr.js', './app4.js', './sync.js', './manifest.json', './icon.svg'];
var SHELL = ASSETS.map(function (a) { return new URL(a, self.location).pathname; });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (a) {
      return c.add(new Request(a, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                  /* Sheets / Apps Script: never touch */
  if (url.pathname.indexOf('/api') >= 0 || url.search.indexOf('token=') >= 0) return; /* sync: network only */
  if (SHELL.indexOf(url.pathname) < 0) return;                      /* cache the shell, nothing else */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () { return caches.match('./index.html'); });
    })
  );
});
