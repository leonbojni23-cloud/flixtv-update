/* BoredFlix service worker — caches static assets only (never HTML or API responses). */
const CACHE = "boredflix-static-v1";
const PRECACHE = ["/", "/manifest.json", "/brand/logo.svg", "/brand/favicon.svg", "/brand/icon-192.png"];
const STATIC_PREFIXES = ["/_next/static/", "/brand/", "/images/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  const isStatic = STATIC_PREFIXES.some((p) => url.pathname.startsWith(p));
  if (isStatic) {
    // cache-first for immutable build assets and brand images
    event.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, clone)).catch(() => undefined);
          }
          return res;
        });
      })
    );
    return;
  }

  if (req.mode === "navigate") {
    // network-first for pages with offline fallback to the cached shell
    event.respondWith(
      fetch(req).catch(() =>
        caches.match("/").then((hit) => hit || new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } }))
      )
    );
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
