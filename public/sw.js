// Service Worker for Khasi Jaintia Calendar
// Cloudflare Workers Static Assets & PWA compliant
// Strategy: Strict Cache-First for app shell/navigation & hashed assets,
//           timeout-protected background update that notifies the app (no forced reload).
const CACHE_NAME = "khasi-calendar-v3.0";

const FETCH_TIMEOUT_NAV_MS = 6000;
const FETCH_TIMEOUT_ASSET_MS = 8000;
const FETCH_TIMEOUT_FONT_MS = 4000;
const FETCH_TIMEOUT_INSTALL_MS = 5000;

// Explicit list of assets that ACTUALLY exist in the deployment
const urlsToCache = [
  "/",
  "/index.html",
  "/manifest.json",
  "/khasi-jaintia-logo-2026.png",
  "/logo.png",
  "/apple-touch-icon.png",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/.well-known/assetlinks.json"
];

function fetchWithTimeout(input, timeoutMs = FETCH_TIMEOUT_ASSET_MS, init = undefined) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(input, { ...(init || {}), signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

function extractAssetUrlsFromHtml(html) {
  const urls = new Set();
  if (!html) return [];
  const regex = /(?:src|href)=["'](\/assets\/[^"']+\.(?:js|css))["']/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    urls.add(match[1]);
  }
  return Array.from(urls);
}

async function cacheAssetUrls(cache, assetUrls, timeoutMs = FETCH_TIMEOUT_ASSET_MS) {
  const results = await Promise.allSettled(
    assetUrls.map(async (assetUrl) => {
      const existing = await cache.match(assetUrl);
      if (existing) return true;
      const res = await fetchWithTimeout(assetUrl, timeoutMs);
      if (res && res.ok) {
        await cache.put(assetUrl, res);
        return true;
      }
      throw new Error(`Asset fetch failed: ${assetUrl} (${res ? res.status : "unknown"})`);
    })
  );
  return results.every((r) => r.status === "fulfilled");
}

async function notifyClientsUpdateReady() {
  try {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      client.postMessage({ type: "APP_UPDATE_READY", cacheName: CACHE_NAME });
    }
  } catch {
    // ignore postMessage errors
  }
}

async function getCachedShell(request) {
  return (
    (request ? await caches.match(request, { ignoreSearch: true }) : undefined) ||
    (await caches.match("/index.html")) ||
    (await caches.match("/")) ||
    (await caches.match("./index.html"))
  );
}

// Track active background HTML check so repeated navigations don't spam network
let navRevalidateInFlight = false;

async function revalidateNavigationInBackground(request, cachedResponse) {
  if (navRevalidateInFlight) return;
  navRevalidateInFlight = true;
  try {
    const networkRes = await fetchWithTimeout(request, FETCH_TIMEOUT_NAV_MS, {
      cache: "no-cache"
    });
    if (!networkRes || !networkRes.ok) return;

    const networkCloneForText = networkRes.clone();
    const newHtml = await networkCloneForText.text();
    const oldHtml = await cachedResponse.clone().text().catch(() => "");

    // If HTML is unchanged, nothing to update
    if (newHtml && oldHtml && newHtml === oldHtml) {
      return;
    }

    const cache = await caches.open(CACHE_NAME);
    const assetUrls = extractAssetUrlsFromHtml(newHtml);

    // Pre-cache all referenced hashed JS/CSS chunks BEFORE updating cached index.html
    // so next open is guaranteed instant and never hits a white screen on slow network.
    const assetsReady = assetUrls.length === 0 ? true : await cacheAssetUrls(cache, assetUrls, FETCH_TIMEOUT_ASSET_MS);
    if (!assetsReady) {
      return;
    }

    await cache.put(request, networkRes.clone());
    await cache.put("/index.html", networkRes.clone());
    await cache.put("/", networkRes);

    // Notify open clients subtly; never reload suddenly
    await notifyClientsUpdateReady();
  } catch {
    // Slow/offline background check — silently keep current cache
  } finally {
    navRevalidateInFlight = false;
  }
}

// Install: Pre-cache app shell + its hashed JS/CSS bundles in parallel with timeouts.
// Do NOT force self.skipWaiting() while an older client is active, so running pages
// never lose chunks or flash a white screen mid-session.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      let indexHtml = "";
      await Promise.allSettled(
        urlsToCache.map(async (url) => {
          try {
            const response = await fetchWithTimeout(url, FETCH_TIMEOUT_INSTALL_MS);
            if (response && (response.ok || response.type === "opaque")) {
              if (url === "/index.html" || (url === "/" && !indexHtml)) {
                try {
                  indexHtml = await response.clone().text();
                } catch {
                  // ignore
                }
              }
              await cache.put(url, response);
            }
          } catch {
            // Skip slow or missing asset without failing install
          }
        })
      );

      if (indexHtml) {
        const assetUrls = extractAssetUrlsFromHtml(indexHtml);
        if (assetUrls.length > 0) {
          await cacheAssetUrls(cache, assetUrls, FETCH_TIMEOUT_INSTALL_MS);
        }
      }
    })
  );
});

// Activate: Remove stale caches safely & claim clients
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) {
            return caches.delete(k);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: Strict Cache-First for app shell & hashed assets; safe background update
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle HTTP/HTTPS GET requests
  if (req.method !== "GET" || !url.protocol.startsWith("http")) {
    return;
  }

  // Bypass Vite dev server modules & pre-bundled deps so React/Vite hashes never go stale
  if (
    url.pathname === "/sitemap.xml" ||
    url.pathname === "/robots.txt" ||
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/") ||
    url.pathname.startsWith("/@vite/") ||
    url.pathname.startsWith("/@react-refresh") ||
    url.pathname.startsWith("/@fs/") ||
    url.pathname.startsWith("/@id/")
  ) {
    return;
  }

  // Bypass Firebase, Google APIs, Auth, Analytics, and AdSense live endpoints (allow Google Fonts)
  const isGoogleFont =
    url.hostname.includes("fonts.googleapis.com") ||
    url.hostname.includes("fonts.gstatic.com");

  if (
    (url.origin !== self.location.origin && !isGoogleFont) ||
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("firebase.googleapis.com") ||
    url.hostname.includes("firebaseinstallations.googleapis.com") ||
    url.hostname.includes("identitytoolkit.googleapis.com") ||
    url.hostname.includes("securetoken.googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("pagead2.googlesyndication.com") ||
    url.hostname.includes("googleads.g.doubleclick.net") ||
    url.hostname.includes("adservice.google.com") ||
    url.hostname.includes("googlesyndication.com") ||
    url.hostname.includes("google-analytics.com") ||
    url.hostname.includes("googletagmanager.com")
  ) {
    return;
  }

  // 1. Navigation requests (HTML app shell):
  // Cache-First for instant online & offline open; safe background check after returning cache.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cached = await getCachedShell(event.request);
        if (cached) {
          // Silently check for updates in background (never blocks first paint, never overwrites without assets cached)
          event.waitUntil(revalidateNavigationInBackground(event.request, cached));
          return cached;
        }

        // First-ever visit with no cached shell: fetch with strict timeout
        try {
          const networkRes = await fetchWithTimeout(event.request, FETCH_TIMEOUT_NAV_MS);
          if (networkRes && networkRes.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(event.request, networkRes.clone());
            cache.put("/index.html", networkRes.clone());
            cache.put("/", networkRes.clone());
          }
          return networkRes;
        } catch (err) {
          const fallback = await getCachedShell(null);
          if (fallback) return fallback;
          throw err;
        }
      })()
    );
    return;
  }

  // 2. Google Fonts: Strict Cache-First with short timeout on miss (never blocks render)
  if (isGoogleFont) {
    event.respondWith(
      caches.match(req).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetchWithTimeout(req, FETCH_TIMEOUT_FONT_MS)
          .then((networkRes) => {
            if (networkRes && (networkRes.ok || networkRes.type === "opaque")) {
              const clone = networkRes.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return networkRes;
          })
          .catch(() => new Response("", { status: 408, statusText: "Font timeout" }));
      })
    );
    return;
  }

  // 3. Immutable hashed Vite bundles (/assets/*): Strict Cache-First (no redundant background fetch)
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(req).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetchWithTimeout(req, FETCH_TIMEOUT_ASSET_MS)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const clone = networkRes.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return networkRes;
          })
          .catch(() => new Response("", { status: 408, statusText: "Offline" }));
      })
    );
    return;
  }

  // 4. Other same-origin static files (icons, logo, manifest):
  // Cache-First with timeout-protected background revalidation (Stale-While-Revalidate).
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) {
        event.waitUntil(
          fetchWithTimeout(req, FETCH_TIMEOUT_ASSET_MS)
            .then((networkRes) => {
              if (networkRes && networkRes.ok) {
                return caches.open(CACHE_NAME).then((c) => c.put(req, networkRes));
              }
            })
            .catch(() => {})
        );
        return cachedResponse;
      }

      return fetchWithTimeout(req, FETCH_TIMEOUT_ASSET_MS)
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

// =========================================================================
// Private Device-Only 6:00 AM Yearly Notifications (IndexedDB + PeriodicSync)
// =========================================================================

const IDB_NAME = "khasi_calendar_private_db";
const IDB_VERSION = 1;
const STORE_MARKS = "private_marks";
const STORE_NOTIFIED = "notified_log";

function openPrivateDBInSW() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MARKS)) {
          db.createObjectStore(STORE_MARKS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_NOTIFIED)) {
          db.createObjectStore(STORE_NOTIFIED, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function formatSWNotification(mark) {
  const text = (mark.text || "").trim();
  const lower = text.toLowerCase();
  if (mark.category === "birthday") {
    const hasWord = lower.includes("birthday") || lower.includes("bday");
    return {
      title: hasWord ? `🎂 Happy Birthday! (${text})` : `🎂 Happy Birthday, ${text}!`,
      body: `Happy Birthday! Wishing a wonderful, joyful & blessed ${text} today.`
    };
  }
  if (mark.category === "anniversary") {
    const hasWord = lower.includes("anniversary");
    return {
      title: hasWord ? `🎉 Happy Anniversary! (${text})` : `🎉 Happy Anniversary, ${text}!`,
      body: `Happy Anniversary! Wishing lasting love, joy & blessings for ${text} today.`
    };
  }
  if (mark.category === "shopping") {
    return {
      title: `🛒 Reminder: ${text}`,
      body: `Your private shopping reminder for today: ${text}`
    };
  }
  return {
    title: `🌟 ${text}`,
    body: `Your private mark for today: ${text}`
  };
}

async function checkSWPrivateNotifications() {
  const db = await openPrivateDBInSW();
  if (!db) return;

  try {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentDay = now.getDate();
    if (now.getHours() < 6) {
      db.close();
      return;
    }

    const todaySixAm = new Date(currentYear, currentMonth, currentDay, 6, 0, 0, 0).getTime();

    const marks = await new Promise((resolve) => {
      const tx = db.transaction(STORE_MARKS, "readonly");
      const req = tx.objectStore(STORE_MARKS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });

    for (const mark of marks) {
      if (!mark.notify || !mark.dateKey || !mark.dateKey.includes("-")) continue;
      const parts = mark.dateKey.split("-");
      const markMonth = (parseInt(parts[1], 10) || 1) - 1;
      const markDay = parseInt(parts[2], 10) || 1;
      if (markMonth !== currentMonth || markDay !== currentDay) continue;

      if (mark.createdAt) {
        const createdTime = new Date(mark.createdAt).getTime();
        if (!isNaN(createdTime) && createdTime >= todaySixAm) continue;
      }

      const logKey = `${mark.id}:${currentYear}`;
      const alreadySent = await new Promise((resolve) => {
        const tx = db.transaction(STORE_NOTIFIED, "readonly");
        const req = tx.objectStore(STORE_NOTIFIED).get(logKey);
        req.onsuccess = () => resolve(Boolean(req.result));
        req.onerror = () => resolve(false);
      });
      if (alreadySent) continue;

      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NOTIFIED, "readwrite");
        tx.objectStore(STORE_NOTIFIED).put({ key: logKey, sentAt: new Date().toISOString() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });

      const content = formatSWNotification(mark);
      await self.registration.showNotification(content.title, {
        body: content.body,
        icon: "/icon-192x192.png?v=20261111",
        badge: "/icon-192x192.png?v=20261111",
        tag: `kj-private-${mark.id}-${currentYear}`,
        data: { url: "/", markId: mark.id }
      });
    }
  } catch {
    // ignore SW notification error
  } finally {
    db.close();
  }
}

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "khasi-private-mark-check") {
    event.waitUntil(checkSWPrivateNotifications());
  }
});

self.addEventListener("message", (event) => {
  if (!event.data) return;
  if (event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }
  if (event.data.type === "CHECK_PRIVATE_NOTIFICATIONS") {
    event.waitUntil(checkSWPrivateNotifications());
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow("/");
      }
    })
  );
});
