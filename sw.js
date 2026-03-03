// Service Worker — Visualizador AR Arquitetônico
// Permite funcionamento offline após o primeiro acesso

const CACHE_NAME = 'ar-viewer-v1';

// Recursos que queremos cachear
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
];

// Recursos externos (CDN) para cache
const EXTERNAL_ASSETS = [
  'https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
];

// ── Install: pre-cache local assets ──────────────────────────
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Cache local assets (não falha se externo não estiver disponível)
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
});

// ── Activate: limpar caches antigos ──────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: estratégia network-first para HTML, cache-first para assets ──
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Ignorar requests não-GET
  if (event.request.method !== 'GET') return;

  // Ignorar model files (GLB são grandes e dinâmicos)
  if (url.pathname.endsWith('.glb') || url.pathname.endsWith('.gltf')) return;

  // Estratégia: Stale-While-Revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(event.request);

      const fetchPromise = fetch(event.request)
        .then(response => {
          if (response && response.status === 200) {
            cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(() => cached); // fallback para cache se offline

      return cached || fetchPromise;
    })
  );
});
