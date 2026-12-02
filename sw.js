// Service Worker for Khasi Jaintia Calendar
// Cloudflare Workers Static Assets & PWA compliant
const CACHE_NAME = "khasi-calendar-v1.7";

// Explicit list of assets that ACTUALLY exist in the deployment
const urlsToCache = [
  "/",
  "/index.html",
  "./index.html",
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

// Fetch: Stale-While-Revalidate & offline navigation handling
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

  // 1. Navigation requests (HTML page loads):
  // First try caches.match(event.request, {ignoreSearch: true}),
  // then caches.match("/index.html"),
  // then caches.match("/"),
  // then caches.match("./index.html").
  // Return the first one found. Only go to network if none found.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cached =
          (await caches.match(event.request, { ignoreSearch: true })) ||
          (await caches.match("/index.html")) ||
          (await caches.match("/")) ||
          (await caches.match("./index.html"));

        if (cached) {
          // Revalidate in background when online to keep cache up to date
          fetch(event.request)
            .then(async (networkRes) => {
              if (networkRes && networkRes.ok) {
                const cache = await caches.open(CACHE_NAME);
                cache.put(event.request, networkRes.clone());
                cache.put("/index.html", networkRes.clone());
                cache.put("/", networkRes);
              }
            })
            .catch(() => {});
          return cached;
        }

        try {
          const networkRes = await fetch(event.request);
          if (networkRes && networkRes.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(event.request, networkRes.clone());
            cache.put("/index.html", networkRes.clone());
            cache.put("/", networkRes.clone());
          }
          return networkRes;
        } catch (err) {
          const fallback =
            (await caches.match("/index.html")) ||
            (await caches.match("/")) ||
            (await caches.match("./index.html"));
          if (fallback) return fallback;
          throw err;
        }
      })()
    );
    return;
  }

  // 2. Static assets (JS, CSS, fonts, images, manifest):
  // Check cache first; if found, return it and revalidate in background.
  // If not found, fetch from network and store in cache.
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              caches.open(CACHE_NAME).then((c) => c.put(req, networkRes));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return networkRes;
        })
        .catch(() => {
          return new Response("", { status: 408, statusText: "Offline" });
        });
    })
  );
});
