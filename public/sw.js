/* FLIXTV service worker — caches static assets only (never HTML or API responses). */
const CACHE = "flixtv-static-v1";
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

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "Ke një mesazh të ri në Watch Party." };
  }

  const title = typeof payload.title === "string" ? payload.title : "FLIXTV · Watch Party";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "Ke një mesazh të ri.",
    icon: typeof payload.icon === "string" ? payload.icon : "/brand/icon-192.png",
    badge: typeof payload.badge === "string" ? payload.badge : "/brand/favicon-32.png",
    tag: typeof payload.tag === "string" ? payload.tag : "flixtv-party-chat",
    renotify: true,
    data: payload.data && typeof payload.data === "object" ? payload.data : { url: "/parties" },
  };

  // Safari requires a visible notification for every received push event.
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = event.notification.data && typeof event.notification.data.url === "string"
    ? new URL(event.notification.data.url, self.location.origin).href
    : new URL("/parties", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client && client.url.startsWith(self.location.origin)) {
          return client.focus().then(() => {
            if ("navigate" in client && client.url !== destination) return client.navigate(destination);
            return undefined;
          });
        }
      }
      return self.clients.openWindow(destination);
    })
  );
});
