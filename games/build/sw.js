// ============================================================
// Build — sw.js  (service worker)
// Base-path aware: all URLs are resolved relative to the SW's
// own scope, so the game works in a GitHub Pages subdirectory.
// Versioned cache; bump CACHE when deploying new assets.
// ============================================================
const CACHE = 'build-v2';
const SCOPE = self.registration.scope; // e.g. https://user.github.io/repo/

// Precache list (relative to scope).
const ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'css/game.css',
  'css/mobile.css',
  'js/main.js',
  'js/matter.js',
  'js/config.js',
  'js/utils.js',
  'js/blocks.js',
  'js/physics.js',
  'js/camera.js',
  'js/decorations.js',
  'js/environments.js',
  'js/sound.js',
  'js/undo.js',
  'js/saving.js',
  'js/challenges.js',
  'js/controls.js',
  'js/game.js',
  'js/ui.js',
  'vendor/matter.min.js',
  // characters
  'assets/characters/ghosty.svg',
  'assets/characters/spin.svg',
  'assets/characters/oakley.svg',
  // decorations
  'assets/decorations/tree.svg',
  'assets/decorations/bush.svg',
  'assets/decorations/flower.svg',
  'assets/decorations/cloud.svg',
  'assets/decorations/star.svg',
  'assets/decorations/sparkle.svg',
  'assets/decorations/rainbow.svg',
  'assets/decorations/flag.svg',
  'assets/decorations/window.svg',
  'assets/decorations/door.svg',
  'assets/decorations/castle-tower.svg',
  'assets/decorations/unicorn.svg',
  'assets/decorations/horse.svg',
  // icons
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-180.png',
  'assets/icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) =>
      // Ignore individual failures so one missing file can't break install.
      Promise.allSettled(ASSETS.map((a) => cache.add(new URL(a, SCOPE).href)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Code files (pages, scripts, styles, manifest) are fetched from the network
// first so updates reach the device right away; the cache is the offline
// fallback. Artwork and icons never change, so they are served cache-first.
const CODE_RE = /\.(?:js|css|html|json)$/;
const NETWORK_TIMEOUT = 4000; // ms before falling back to the cache on a slow link

function networkFirst(req) {
  const fromNetwork = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT));
  return Promise.race([fromNetwork, timeout]).catch(() =>
    caches.match(req, { ignoreSearch: true }).then((cached) => cached || fromNetwork)
  );
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // only same-origin

  // Navigation: network-first, fall back to cached index.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(new URL('index.html', SCOPE).href, copy));
        return res;
      }).catch(() => caches.match(new URL('index.html', SCOPE).href))
    );
    return;
  }

  // Code: network-first so updates show up without bumping the cache name.
  if (CODE_RE.test(url.pathname)) {
    e.respondWith(networkFirst(req));
    return;
  }

  // Artwork and icons: cache-first, then network (and cache the result).
  e.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
