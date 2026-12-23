const CACHE_VERSION = "olhar-livre-v2";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const MEDIAPIPE_CACHE = `${CACHE_VERSION}-mediapipe`;

const CORE_PRECACHE_URLS = [
  "/",
  "/cuidador",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/words-ptbr.json",
];

const MEDIAPIPE_PRECACHE_URLS = [
  "/mediapipe/models/face_landmarker.task",
  "/mediapipe/wasm/vision_wasm_internal.js",
  "/mediapipe/wasm/vision_wasm_internal.wasm",
  "/mediapipe/wasm/vision_wasm_module_internal.js",
  "/mediapipe/wasm/vision_wasm_module_internal.wasm",
  "/mediapipe/wasm/mask_tracker_wasm_internal.js",
  "/mediapipe/wasm/mask_tracker_wasm_internal.wasm",
  "/mediapipe/wasm/mask_tracker_wasm_module_internal.js",
  "/mediapipe/wasm/mask_tracker_wasm_module_internal.wasm",
];

function extractNextStaticAssets(html) {
  const assets = new Set();
  const regex = /\/_next\/static\/[^"'()\s<>\\]+/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    assets.add(match[0]);
  }
  return Array.from(assets);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      const discoveredAssets = new Set();

      // Pré-carrega páginas principais e extrai todos os bundles /_next/static/... na 1ª visita
      await Promise.allSettled(
        CORE_PRECACHE_URLS.map(async (url) => {
          const res = await fetch(url, { cache: "no-cache" });
          if (res.ok) {
            await staticCache.put(url, res.clone());
            if (url === "/" || url === "/cuidador") {
              const html = await res.text();
              for (const asset of extractNextStaticAssets(html)) {
                discoveredAssets.add(asset);
              }
            }
          }
        })
      );

      if (discoveredAssets.size > 0) {
        await Promise.allSettled(
          Array.from(discoveredAssets).map((assetUrl) => staticCache.add(assetUrl))
        );
      }

      const mpCache = await caches.open(MEDIAPIPE_CACHE);
      await Promise.allSettled(
        MEDIAPIPE_PRECACHE_URLS.map((url) => mpCache.add(url))
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        client.postMessage({ type: "OLHAR_LIVRE_OFFLINE_READY" });
      }
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // MediaPipe WASM e modelo: cache-first para funcionar 100% offline e rápido
  if (url.pathname.startsWith("/mediapipe/")) {
    event.respondWith(
      caches.open(MEDIAPIPE_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })
    );
    return;
  }

  // Bundles estáticos do Next.js, dicionário e ícones: cache-first com atualização em cache
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".ico") ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/words-ptbr.json"
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })
    );
    return;
  }

  // Navegações (HTML): network-first com fallback para cache offline
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          const fallbackRoot = await cache.match("/");
          if (fallbackRoot) return fallbackRoot;
          return new Response("Olhar Livre offline — abra uma vez com rede para ativar o cache.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })()
    );
  }
});
