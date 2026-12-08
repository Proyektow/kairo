const CACHE_NAME = 'kairo-static-v4';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './styles/tokens.css',
  './styles/themes.css',
  './styles/base.css',
  './styles/clocks.css',
  './styles/components.css',
  './styles/gamification.css',
  './src/main.js',
  './src/i18n/dict.js',
  './src/i18n/i18n.js',
  './src/core/timer-engine.js',
  './src/core/storage.js',
  './src/core/db.js',
  './src/core/wake-lock.js',
  './src/core/audio-engine.js',
  './src/core/oled-shift.js',
  './src/core/stats.js',
  './src/core/backup.js',
  './src/core/gamification.js',
  './src/core/presets.js',
  './src/ui/toast.js',
  './src/ui/zen-mode.js',
  './src/ui/clock-renderer.js',
  './src/ui/ritual-overlay.js',
  './src/ui/controls.js',
  './src/ui/theme-studio.js',
  './src/ui/audio-popover.js',
  './src/ui/tag-manager.js',
  './src/ui/stats-modal.js',
  './src/ui/side-panel.js',
  './src/ui/scene-art.js',
  './src/ui/scene-particles.js',
  './src/ui/scene-renderer.js',
  './src/ui/rpg-panel.js',
  './src/ui/presets-bar.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => {
        if (cached) return cached;
        return fetch(request).catch(() => caches.match('./index.html'));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
