// Service Worker for Khasi Jaintia Calendar
// Cloudflare Workers Static Assets & PWA compliant
const CACHE_NAME = "khasi-calendar-v16";

// Explicit list of assets that ACTUALLY exist in the deployment
const urlsToCache = [
  "/",
  "/index.html",
  "/manifest.json",
  "/khasi-jaintia-logo-2026.png",
  "/logo.png",
  "/apple-touch-icon.png",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/.well-known/assetlinks.json"
];

// Install: Pre-cache essential app shell files ONE BY ONE with try/catch
// This avoids atomic failure if any individual asset fails to load
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of urlsToCache) {
        try {
          const response = await fetch(url);
          if (response && (response.ok || response.type === "opaque")) {
            await cache.put(url, response);
            console.log(`[SW] Successfully pre-cached: ${url}`);
          } else {
            console.warn(`[SW] Skipped caching ${url}: HTTP status ${response ? response.status : "unknown"}`);
          }
        } catch (err) {
          console.warn(`[SW] Could not pre-cache ${url}:`, err);
        }
      }
    })
  );
});

// Activate: Remove stale caches & claim clients immediately
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) {
            console.log(`[SW] Removing old cache: ${k}`);
            return caches.delete(k);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: Stale-While-Revalidate & offline navigation fallback
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle HTTP/HTTPS GET requests
  if (req.method !== "GET" || !url.protocol.startsWith("http")) {
    return;
  }

  // Bypass Firebase Firestore, Auth, and Google AdSense live endpoints
  if (
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("identitytoolkit.googleapis.com") ||
    url.hostname.includes("securetoken.googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("pagead2.googlesyndication.com") ||
    url.hostname.includes("googleads.g.doubleclick.net") ||
    url.hostname.includes("adservice.google.com") ||
    url.hostname.includes("googlesyndication.com")
  ) {
    return;
  }

  // Navigation requests (HTML page loads): Try network, fallback to cached /index.html if offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => {
          // OFFLINE: Return cached index.html or root
          return caches.match("/index.html").then((cached) => cached || caches.match("/"));
        })
    );
    return;
  }

  // Static assets (JS, CSS, fonts, images, manifest):
  // Check cache first; if found, return it and revalidate in background.
  // If not found, fetch from network and store in cache.
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              caches.open(CACHE_NAME).then((cache) => cache.put(req, networkRes));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => {
          return new Response("", { status: 408, statusText: "Offline" });
        });
    })
  );
});
