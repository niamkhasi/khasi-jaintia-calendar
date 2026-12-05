import { DayNote } from '../types/calendar';
import { ENG_MONTHS, KHASI_MONTHS } from '../data/khasiCalendarData';

const NOTIFIED_LOG_STORAGE_KEY = 'kj_private_notified_log_v1';
const IDB_NAME = 'khasi_calendar_private_db';
const IDB_VERSION = 1;
const STORE_MARKS = 'private_marks';
const STORE_NOTIFIED = 'notified_log';

export interface NotificationContent {
  title: string;
  body: string;
}

/**
 * Formats a personalized notification message based on the Private Mark's category and text.
 */
export function formatPrivateMarkNotification(note: DayNote): NotificationContent {
  const [, monthStr, dayStr] = note.dateKey.split('-');
  const monthIdx = (parseInt(monthStr, 10) || 1) - 1;
  const dayNum = parseInt(dayStr, 10) || 1;
  const engMonth = ENG_MONTHS[monthIdx] || '';
  const khasiMonth = KHASI_MONTHS[monthIdx] || '';
  const rawText = note.text.trim();
  const lower = rawText.toLowerCase();

  if (note.category === 'birthday') {
    const hasBirthdayWord = lower.includes('birthday') || lower.includes('bday');
    const title = hasBirthdayWord
      ? `🎂 Happy Birthday! (${rawText})`
      : `🎂 Happy Birthday, ${rawText}!`;
    const body = `Happy Birthday! Wishing a wonderful, joyful & blessed ${rawText} today (${dayNum} ${engMonth} / ${khasiMonth}).`;
    return { title, body };
  }

  if (note.category === 'anniversary') {
    const hasAnnivWord = lower.includes('anniversary');
    const title = hasAnnivWord
      ? `🎉 Happy Anniversary! (${rawText})`
      : `🎉 Happy Anniversary, ${rawText}!`;
    const body = `Happy Anniversary! Wishing lasting love, joy & blessings for ${rawText} today (${dayNum} ${engMonth} / ${khasiMonth}).`;
    return { title, body };
  }

  if (note.category === 'shopping') {
    return {
      title: `🛒 Reminder: ${rawText}`,
      body: `Your private shopping reminder for today (${dayNum} ${engMonth} / ${khasiMonth}): ${rawText}.`
    };
  }

  return {
    title: `🌟 ${rawText}`,
    body: `Your private mark for today (${dayNum} ${engMonth} / ${khasiMonth}): ${rawText}.`
  };
}

/**
 * Requests browser Notification permission cleanly.
 */
export async function requestPrivateNotificationPermission(): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  if (Notification.permission === 'denied') {
    return 'denied';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function getPrivateNotificationPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Opens the local device IndexedDB so the Service Worker can also inspect private marks in background.
 */
function openPrivateDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MARKS)) {
          db.createObjectStore(STORE_MARKS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_NOTIFIED)) {
          db.createObjectStore(STORE_NOTIFIED, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Syncs all private marks to this device's local IndexedDB and informs the Service Worker.
 */
export async function syncPrivateMarksToDeviceStorage(marks: DayNote[]): Promise<void> {
  const db = await openPrivateDB();
  if (db) {
    try {
      const tx = db.transaction(STORE_MARKS, 'readwrite');
      const store = tx.objectStore(STORE_MARKS);
      store.clear();
      for (const mark of marks) {
        store.put(mark);
      }
      await new Promise<void>((resolve) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore IDB error
    } finally {
      db.close();
    }
  }

  // Inform active service worker to register periodic check / trigger notifications
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.active) {
        reg.active.postMessage({ type: 'SYNC_PRIVATE_MARKS', marks });
      }
      // Register Periodic Background Sync if supported by browser/PWA
      const regWithSync = reg as ServiceWorkerRegistration & {
        periodicSync?: { register: (tag: string, options?: { minInterval: number }) => Promise<void> };
      };
      if (regWithSync.periodicSync && marks.some(m => m.notify)) {
        regWithSync.periodicSync.register('khasi-private-mark-check', {
          minInterval: 60 * 60 * 1000 // Check hourly when allowed by OS
        }).catch(() => {});
      }
    } catch {
      // ignore SW error
    }
  }
}

function getNotifiedLog(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_LOG_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function markAsNotifiedThisYear(logKey: string): Promise<void> {
  try {
    const log = getNotifiedLog();
    log[logKey] = new Date().toISOString();
    localStorage.setItem(NOTIFIED_LOG_STORAGE_KEY, JSON.stringify(log));
  } catch {
    // ignore
  }

  const db = await openPrivateDB();
  if (db) {
    try {
      const tx = db.transaction(STORE_NOTIFIED, 'readwrite');
      tx.objectStore(STORE_NOTIFIED).put({ key: logKey, sentAt: new Date().toISOString() });
    } catch {
      // ignore
    } finally {
      db.close();
    }
  }
}

async function wasAlreadyNotifiedThisYear(logKey: string): Promise<boolean> {
  const localLog = getNotifiedLog();
  if (localLog[logKey]) return true;

  const db = await openPrivateDB();
  if (db) {
    try {
      const found = await new Promise<boolean>((resolve) => {
        const tx = db.transaction(STORE_NOTIFIED, 'readonly');
        const req = tx.objectStore(STORE_NOTIFIED).get(logKey);
        req.onsuccess = () => resolve(Boolean(req.result));
        req.onerror = () => resolve(false);
      });
      return found;
    } catch {
      return false;
    } finally {
      db.close();
    }
  }
  return false;
}

/**
 * Checks whether any enabled Private Marks match today's month & day at >= 6:00 AM local time,
 * and triggers OS/Browser notification + optional in-app callback once per year.
 */
export async function checkAndTriggerDuePrivateNotifications(
  marks: DayNote[],
  onInAppNotify?: (content: NotificationContent, note: DayNote) => void
): Promise<void> {
  if (!marks || marks.length === 0) return;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11
  const currentDay = now.getDate(); // 1-31
  const currentHour = now.getHours();

  // Only fire at or after 6:00 AM on the marked date
  if (currentHour < 6) return;

  const todaySixAm = new Date(currentYear, currentMonth, currentDay, 6, 0, 0, 0).getTime();

  for (const mark of marks) {
    if (!mark.notify) continue;
    if (!mark.dateKey || !mark.dateKey.includes('-')) continue;

    const parts = mark.dateKey.split('-');
    const markMonth = (parseInt(parts[1], 10) || 1) - 1;
    const markDay = parseInt(parts[2], 10) || 1;

    if (markMonth !== currentMonth || markDay !== currentDay) continue;

    // If created today AFTER 6:00 AM, wait until next year's 6:00 AM rather than firing right on save
    if (mark.createdAt) {
      const createdTime = new Date(mark.createdAt).getTime();
      if (!isNaN(createdTime) && createdTime >= todaySixAm) {
        continue;
      }
    }

    const logKey = `${mark.id}:${currentYear}`;
    const alreadySent = await wasAlreadyNotifiedThisYear(logKey);
    if (alreadySent) continue;

    // Mark as sent before firing to prevent duplicates
    await markAsNotifiedThisYear(logKey);

    const content = formatPrivateMarkNotification(mark);

    // Show OS / Browser notification if permission is granted
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      let sentViaSW = false;
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          if (reg && reg.showNotification) {
            await reg.showNotification(content.title, {
              body: content.body,
              icon: '/icon-192x192.png?v=20261111',
              badge: '/icon-192x192.png?v=20261111',
              tag: `kj-private-${mark.id}-${currentYear}`,
              requireInteraction: false,
              data: { url: '/', markId: mark.id }
            });
            sentViaSW = true;
          }
        } catch {
          sentViaSW = false;
        }
      }

      if (!sentViaSW) {
        try {
          new Notification(content.title, {
            body: content.body,
            icon: '/icon-192x192.png?v=20261111',
            tag: `kj-private-${mark.id}-${currentYear}`
          });
        } catch {
          // ignore
        }
      }
    }

    if (onInAppNotify) {
      onInAppNotify(content, mark);
    }
  }
}

/**
 * Also schedules OS Notification Triggers (TimestampTrigger) when supported by Chromium PWAs
 * so the 6:00 AM notification can fire even if the app isn't opened that morning.
 */
export async function scheduleTriggerNotificationsIfSupported(marks: DayNote[]): Promise<void> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    !('showTrigger' in Notification.prototype) ||
    !('TimestampTrigger' in window) ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg) return;

    const now = new Date();
    const TimestampTriggerCtor = (window as unknown as { TimestampTrigger: new (timestamp: number) => unknown }).TimestampTrigger;

    // Cancel old scheduled private mark triggers first so toggling OFF cancels them cleanly
    if (typeof reg.getNotifications === 'function') {
      const existing = await (reg as unknown as { getNotifications: (opts?: { includeTriggered?: boolean }) => Promise<Notification[]> }).getNotifications({ includeTriggered: true });
      for (const n of existing) {
        if (n.tag && n.tag.startsWith('kj-private-sched-')) {
          n.close();
        }
      }
    }

    for (const mark of marks) {
      if (!mark.notify || !mark.dateKey || !mark.dateKey.includes('-')) continue;
      const parts = mark.dateKey.split('-');
      const markMonth = (parseInt(parts[1], 10) || 1) - 1;
      const markDay = parseInt(parts[2], 10) || 1;

      // Compute next 6:00 AM occurrence for this month & day
      let targetYear = now.getFullYear();
      let target = new Date(targetYear, markMonth, markDay, 6, 0, 0, 0);
      if (target.getTime() <= now.getTime()) {
        targetYear += 1;
        target = new Date(targetYear, markMonth, markDay, 6, 0, 0, 0);
      }

      const content = formatPrivateMarkNotification(mark);
      await (reg as unknown as { showNotification: (title: string, options: Record<string, unknown>) => Promise<void> }).showNotification(content.title, {
        body: content.body,
        icon: '/icon-192x192.png?v=20261111',
        badge: '/icon-192x192.png?v=20261111',
        tag: `kj-private-sched-${mark.id}-${targetYear}`,
        showTrigger: new TimestampTriggerCtor(target.getTime()),
        data: { url: '/', markId: mark.id }
      });
    }
  } catch {
    // TimestampTrigger not active on this browser/runtime - fallback timer handles it
  }
}
