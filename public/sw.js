// Service Worker for Khasi Jaintia Calendar
// Cloudflare Workers Static Assets & PWA compliant
const CACHE_NAME = "khasi-calendar-v2.3";

// Explicit list of assets that ACTUALLY exist in the deployment
const urlsToCache = [
  "/",
  "/index.html",
  "./index.html",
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

  // Bypass Firebase, Google APIs, Auth, and AdSense live endpoints (allow Google Fonts)
  if (
    (url.origin !== self.location.origin &&
      !url.hostname.includes("fonts.googleapis.com") &&
      !url.hostname.includes("fonts.gstatic.com")) ||
    url.hostname.includes("firestore.googleapis.com") ||
    url.hostname.includes("firebase.googleapis.com") ||
    url.hostname.includes("firebaseinstallations.googleapis.com") ||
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
  if (event.data && event.data.type === "CHECK_PRIVATE_NOTIFICATIONS") {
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
