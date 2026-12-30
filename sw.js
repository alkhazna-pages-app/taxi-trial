/* taxi-trial service worker — own cache name and scope; never touches khazna2.
   v7: the offline copy is built from what he actually received. Every page he opens
   online is cached, and when he opens latest.html we also cache the build folder it
   points at — so offline opens the SAME build, never an older one. */
var CACHE = 'taxi-trial-v7';
var ASSETS = ['./manifest-app.webmanifest', './icon-192.png', './icon-512.png'];

function cacheBuild(c, text) {
  var m = text && text.match(/\/taxi-trial\/(v[0-9]+)\//);
  if (!m) return Promise.resolve();
  return Promise.all(['/taxi-trial/' + m[1] + '/', '/taxi-trial/' + m[1] + '/index.html'].map(function (u) {
    return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
  }));
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf('taxi-trial-') === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  var fresh = e.request.mode === 'navigate' || url.pathname.indexOf('/taxi-trial/manifest') === 0;
  if (fresh) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) {
            c.put(e.request, copy);
            if (url.pathname.indexOf('/taxi-trial/latest.html') === 0) {
              res.clone().text().then(function (t) { return cacheBuild(c, t); }).catch(function () {});
            }
          });
        }
        return res;
      }).catch(function () {
        return caches.match(e.request).then(function (hit) {
          if (hit) return hit;
          return caches.match('./latest.html').then(function (h2) { return h2 || caches.match('./index.html'); });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      }).catch(function () { return caches.match('./latest.html'); });
    })
  );
});
