import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  APP_CONFIG_COLLECTION,
  APP_CONFIG_DOC_ID,
  APP_CONFIG_UPDATED_EVENT,
  AppConfigMain,
  getCachedAppConfig,
  updateAppConfigTransaction,
} from './appConfigService';
import { ENG_MONTHS, getHolidaysForDate, getHolidaysForYear } from '../data/khasiCalendarData';
import { Holiday } from '../types/calendar';
import { runAfterFirstPaint, withTimeout } from '../utils/networkTimeout';

export interface AdminNotificationItem {
  id: string;
  title?: string;
  message: string;
  createdAt: string;
  createdBy: string;
}

export interface AutoNotificationSettings {
  festivalEnabled: boolean;
  holidaysEnabled: boolean;
  upcomingFestivalEnabled: boolean;
}

export type BellNotificationSource = 'custom' | 'festival' | 'holiday' | 'upcoming';

export interface BellNotificationItem {
  id: string;
  source: BellNotificationSource;
  badgeLabel: string;
  title: string;
  message: string;
  dateLabel: string;
  createdAt: string;
}

export const ADMIN_NOTIFICATIONS_COLLECTION = 'admin_notifications';
export const AUTO_NOTIFICATIONS_DOC_COLLECTION = 'app_settings';
export const AUTO_NOTIFICATIONS_DOC_ID = 'auto_notifications';

const STORAGE_KEY_CUSTOM_NOTIFS = 'kj_admin_notifications_local';
const STORAGE_KEY_AUTO_SETTINGS = 'kj_auto_notifications_settings';
const STORAGE_KEY_SEEN_BELL = 'kj_seen_bell_notifications';

export const ADMIN_NOTIFICATIONS_UPDATED_EVENT = 'kj_admin_notifications_updated';
export const AUTO_NOTIFICATIONS_UPDATED_EVENT = 'kj_auto_notifications_updated';
export const BELL_SEEN_UPDATED_EVENT = 'kj_bell_seen_updated';

export const DEFAULT_AUTO_NOTIFICATION_SETTINGS: AutoNotificationSettings = {
  festivalEnabled: false,
  holidaysEnabled: false,
  upcomingFestivalEnabled: false,
};

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

export function getCachedAdminNotifications(): AdminNotificationItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_NOTIFS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? dedupeById(parsed) : [];
  } catch {
    return [];
  }
}

export function saveCachedAdminNotifications(
  items: AdminNotificationItem[],
  emitEvent = true
): void {
  const unique = dedupeById(items);
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_NOTIFS, JSON.stringify(unique));
    if (emitEvent) {
      window.dispatchEvent(new CustomEvent(ADMIN_NOTIFICATIONS_UPDATED_EVENT, { detail: unique }));
    }
  } catch (err) {
    console.warn('Failed to cache admin notifications locally:', err);
  }
}

export function getCachedAutoNotificationSettings(): AutoNotificationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AUTO_SETTINGS);
    if (!raw) return DEFAULT_AUTO_NOTIFICATION_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      festivalEnabled: Boolean(parsed?.festivalEnabled),
      holidaysEnabled: Boolean(parsed?.holidaysEnabled),
      upcomingFestivalEnabled: Boolean(parsed?.upcomingFestivalEnabled),
    };
  } catch {
    return DEFAULT_AUTO_NOTIFICATION_SETTINGS;
  }
}

export function saveCachedAutoNotificationSettings(settings: AutoNotificationSettings): void {
  const clean: AutoNotificationSettings = {
    festivalEnabled: Boolean(settings.festivalEnabled),
    holidaysEnabled: Boolean(settings.holidaysEnabled),
    upcomingFestivalEnabled: Boolean(settings.upcomingFestivalEnabled),
  };
  try {
    localStorage.setItem(STORAGE_KEY_AUTO_SETTINGS, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent(AUTO_NOTIFICATIONS_UPDATED_EVENT, { detail: clean }));
  } catch (err) {
    console.warn('Failed to cache auto notification settings locally:', err);
  }
}

export function getSeenBellNotificationIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SEEN_BELL);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markBellNotificationsAsSeen(ids: string[]): void {
  if (ids.length === 0) return;
  try {
    const seen = getSeenBellNotificationIds();
    ids.forEach((id) => seen.add(id));
    // Keep bounded list of latest 200 seen IDs
    const bounded = Array.from(seen).slice(-200);
    localStorage.setItem(STORAGE_KEY_SEEN_BELL, JSON.stringify(bounded));
    window.dispatchEvent(new CustomEvent(BELL_SEEN_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

function mapAdminNotificationDoc(d: { id: string; data: () => Record<string, unknown> }): AdminNotificationItem {
  const data = d.data();
  return {
    id: d.id,
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined,
    message: typeof data.message === 'string' ? data.message : '',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : 'Admin',
  };
}

/**
 * On app open: subscribe ONLY to the latest 1 admin notification (limit(1)).
 * Keeps existing cached older notifications intact without displaying all 30 on startup.
 */
export function subscribeToAdminNotifications(
  onUpdate: (items: AdminNotificationItem[]) => void
): () => void {
  const cached = getCachedAdminNotifications();
  onUpdate(cached.slice(0, 1));

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return () => {};
  }

  let cancelled = false;
  let unsubscribeSnapshot: (() => void) | null = null;

  const cancelDefer = runAfterFirstPaint(() => {
    if (cancelled) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      const q = query(
        collection(db, ADMIN_NOTIFICATIONS_COLLECTION),
        orderBy('createdAt', 'desc'),
        limit(1)
      );
      unsubscribeSnapshot = onSnapshot(
        q,
        (snapshot) => {
          if (cancelled) return;
          if (typeof navigator !== 'undefined' && !navigator.onLine) return;
          if (snapshot.metadata.fromCache) return;

          const latestItems: AdminNotificationItem[] = snapshot.docs.map(mapAdminNotificationDoc);
          if (latestItems.length === 0) {
            saveCachedAdminNotifications([], false);
            onUpdate([]);
            return;
          }
          const latest = latestItems[0];
          const existingCache = getCachedAdminNotifications();
          const merged = dedupeById([
            latest,
            ...existingCache.filter((item) => item.id !== latest.id),
          ]).slice(0, 30);
          saveCachedAdminNotifications(merged, false);
          onUpdate([latest]);
        },
        (error) => {
          if (cancelled) return;
          console.warn('Admin notifications listener fallback to cache:', error);
          onUpdate(getCachedAdminNotifications().slice(0, 1));
        }
      );
    } catch (err) {
      console.warn('Failed to attach admin notifications listener:', err);
    }
  }, 500);

  return () => {
    cancelled = true;
    cancelDefer();
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
    }
  };
}

/**
 * On-demand full fetch (up to 30) called ONLY when the user opens the notification bell
 * or when an admin opens the Admin Notification panel.
 */
export async function fetchAdminNotifications(maxItems = 30): Promise<AdminNotificationItem[]> {
  const cached = getCachedAdminNotifications();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return cached;
  }

  try {
    const q = query(
      collection(db, ADMIN_NOTIFICATIONS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snapshot = await withTimeout(getDocs(q), 6000, 'Admin notifications read');
    const items: AdminNotificationItem[] = snapshot.docs.map(mapAdminNotificationDoc);
    saveCachedAdminNotifications(items, true);
    return items;
  } catch (error) {
    console.warn('Failed to fetch full admin notifications (fallback to cache):', error);
    return cached;
  }
}

/**
 * Reads auto-notification toggles strictly from appConfig/main (via localStorage cache and
 * APP_CONFIG_UPDATED_EVENT fired after the single getDoc(appConfig/main) read).
 * Zero separate Firestore reads or listeners on app_settings/auto_notifications.
 */
export function subscribeToAutoNotificationSettings(
  onUpdate: (settings: AutoNotificationSettings) => void
): () => void {
  const applyFromConfig = (config: AppConfigMain | null) => {
    if (config?.autoNotifications && typeof config.autoNotifications === 'object') {
      const remote: AutoNotificationSettings = {
        festivalEnabled: Boolean(config.autoNotifications.festivalEnabled),
        holidaysEnabled: Boolean(config.autoNotifications.holidaysEnabled),
        upcomingFestivalEnabled: Boolean(config.autoNotifications.upcomingFestivalEnabled),
      };
      saveCachedAutoNotificationSettings(remote);
      onUpdate(remote);
      return true;
    }
    return false;
  };

  const cachedConfig = getCachedAppConfig();
  if (!applyFromConfig(cachedConfig)) {
    onUpdate(getCachedAutoNotificationSettings());
  }

  const handleConfigUpdated = (e: Event) => {
    const customEvent = e as CustomEvent<AppConfigMain>;
    const config = customEvent.detail || getCachedAppConfig();
    if (!applyFromConfig(config)) {
      onUpdate(getCachedAutoNotificationSettings());
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(APP_CONFIG_UPDATED_EVENT, handleConfigUpdated);
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(APP_CONFIG_UPDATED_EVENT, handleConfigUpdated);
    }
  };
}

export async function sendCustomNotification(
  message: string,
  title?: string
): Promise<AdminNotificationItem> {
  const cleanMessage = message.trim().slice(0, 500);
  if (!cleanMessage) {
    throw new Error('Please type a notification message first.');
  }
  const cleanTitle = title ? title.trim().slice(0, 120) : '';
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = new Date().toISOString();
  const payload: Omit<AdminNotificationItem, 'id'> = {
    ...(cleanTitle ? { title: cleanTitle } : {}),
    message: cleanMessage,
    createdAt,
    createdBy: auth.currentUser?.displayName?.trim().slice(0, 128) || 'Admin',
  };

  try {
    await setDoc(doc(db, ADMIN_NOTIFICATIONS_COLLECTION, id), payload);
    const created: AdminNotificationItem = { id, ...payload };
    const updated = dedupeById([
      created,
      ...getCachedAdminNotifications().filter((item) => item.id !== created.id),
    ]).slice(0, 30);
    saveCachedAdminNotifications(updated);
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ADMIN_NOTIFICATIONS_COLLECTION}/${id}`);
    throw error;
  }
}

export async function deleteCustomNotification(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, ADMIN_NOTIFICATIONS_COLLECTION, id));
    const filtered = getCachedAdminNotifications().filter((item) => item.id !== id);
    saveCachedAdminNotifications(filtered);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ADMIN_NOTIFICATIONS_COLLECTION}/${id}`);
    throw error;
  }
}

export async function saveAutoNotificationSettings(
  settings: AutoNotificationSettings
): Promise<void> {
  const clean: AutoNotificationSettings = {
    festivalEnabled: Boolean(settings.festivalEnabled),
    holidaysEnabled: Boolean(settings.holidaysEnabled),
    upcomingFestivalEnabled: Boolean(settings.upcomingFestivalEnabled),
  };

  saveCachedAutoNotificationSettings(clean);

  try {
    await updateAppConfigTransaction(() => ({
      autoNotifications: {
        festivalEnabled: clean.festivalEnabled,
        holidaysEnabled: clean.holidaysEnabled,
        upcomingFestivalEnabled: clean.upcomingFestivalEnabled,
      },
    }));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${APP_CONFIG_COLLECTION}/${APP_CONFIG_DOC_ID}`
    );
    throw error;
  }
}

function formatHolidayDisplayTitle(holiday: Holiday): string {
  if (holiday.khasiName && holiday.khasiName.trim() && holiday.khasiName.trim() !== holiday.name.trim()) {
    return `${holiday.name} (${holiday.khasiName})`;
  }
  return holiday.name;
}

function formatHolidayMessage(holiday: Holiday): string {
  return (
    holiday.wishEnglish ||
    holiday.description ||
    holiday.wishKhasi ||
    `Observed on ${holiday.day} ${ENG_MONTHS[holiday.month]}.`
  );
}

/**
 * Generates automatic calendar notifications from the live calendar holidays & festivals list
 * based on the 3 Admin ON/OFF toggles:
 * 1. Festival Notification (today's cultural festivals)
 * 2. Holidays Notification (today's holidays)
 * 3. Upcoming Festival (festivals & holidays within the next 7 days)
 */
export function computeAutoNotifications(
  autoSettings: AutoNotificationSettings,
  customHolidays: Holiday[],
  deletedHolidayKeys: string[],
  now: Date = new Date()
): BellNotificationItem[] {
  const results: BellNotificationItem[] = [];
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDay = now.getDate();
  const todayDateStr = `${todayDay} ${ENG_MONTHS[todayMonth]} ${todayYear}`;
  const seenTodayHolidayIds = new Set<string>();

  const publicCustomHolidays = customHolidays.filter((h) => !h.isPrivateDeviceOnly);
  const todayList = getHolidaysForDate(
    todayYear,
    todayMonth,
    todayDay,
    publicCustomHolidays,
    deletedHolidayKeys
  ).filter((h) => !h.isPrivateDeviceOnly);

  // 1. Festival Notification (today's cultural & festivals)
  if (autoSettings.festivalEnabled) {
    const todayFestivals = todayList.filter(
      (h) => h.type === 'cultural' || h.type === 'user_paid'
    );
    todayFestivals.forEach((h) => {
      seenTodayHolidayIds.add(h.id);
      results.push({
        id: `auto_festival_${todayYear}_${todayMonth + 1}_${todayDay}_${h.id}`,
        source: 'festival',
        badgeLabel: 'Festival Today',
        title: formatHolidayDisplayTitle(h),
        message: formatHolidayMessage(h),
        dateLabel: `Today • ${todayDateStr}`,
        createdAt: new Date(todayYear, todayMonth, todayDay, 6, 0, 0).toISOString(),
      });
    });
  }

  // 2. Holidays Notification (today's holidays from calendar list)
  if (autoSettings.holidaysEnabled) {
    todayList.forEach((h) => {
      if (seenTodayHolidayIds.has(h.id)) return;
      results.push({
        id: `auto_holiday_${todayYear}_${todayMonth + 1}_${todayDay}_${h.id}`,
        source: 'holiday',
        badgeLabel: 'Holiday Today',
        title: formatHolidayDisplayTitle(h),
        message: formatHolidayMessage(h),
        dateLabel: `Today • ${todayDateStr}`,
        createdAt: new Date(todayYear, todayMonth, todayDay, 5, 30, 0).toISOString(),
      });
    });
  }

  // 3. Upcoming Festival (next 7 days from calendar holidays & festivals list)
  if (autoSettings.upcomingFestivalEnabled) {
    const startUtc = Date.UTC(todayYear, todayMonth, todayDay);
    const holidaysThisYear = getHolidaysForYear(todayYear, publicCustomHolidays, deletedHolidayKeys);
    const holidaysNextYear =
      todayMonth === 11 && todayDay >= 24
        ? getHolidaysForYear(todayYear + 1, publicCustomHolidays, deletedHolidayKeys)
        : [];

    const upcomingItems: Array<{ holiday: Holiday; year: number; diffDays: number }> = [];
    const seenUpcomingKey = new Set<string>();

    const checkList = [
      ...holidaysThisYear.map((h) => ({ holiday: h, year: todayYear })),
      ...holidaysNextYear.map((h) => ({ holiday: h, year: todayYear + 1 })),
    ];

    checkList.forEach(({ holiday, year }) => {
      if (holiday.isPrivateDeviceOnly) return;
      if (holiday.type !== 'cultural' && holiday.type !== 'user_paid') return;
      const targetUtc = Date.UTC(year, holiday.month, holiday.day);
      const diffDays = Math.round((targetUtc - startUtc) / 86400000);
      if (diffDays >= 1 && diffDays <= 7) {
        const key = `${year}-${holiday.month}-${holiday.day}-${holiday.name.toLowerCase()}`;
        if (!seenUpcomingKey.has(key)) {
          seenUpcomingKey.add(key);
          upcomingItems.push({ holiday, year, diffDays });
        }
      }
    });

    upcomingItems.sort((a, b) => a.diffDays - b.diffDays);

    upcomingItems.forEach(({ holiday, year, diffDays }) => {
      const countdown = diffDays === 1 ? 'Tomorrow' : `In ${diffDays} days`;
      const targetIso = new Date(year, holiday.month, holiday.day, 6, 0, 0).toISOString();
      results.push({
        id: `auto_upcoming_${year}_${holiday.month + 1}_${holiday.day}_${holiday.id}`,
        source: 'upcoming',
        badgeLabel: 'Upcoming Festival',
        title: formatHolidayDisplayTitle(holiday),
        message: formatHolidayMessage(holiday),
        dateLabel: `${countdown} • ${holiday.day} ${ENG_MONTHS[holiday.month]} ${year}`,
        createdAt: targetIso,
      });
    });
  }

  return results;
}

export function buildBellNotificationFeed(
  customNotifications: AdminNotificationItem[],
  autoSettings: AutoNotificationSettings,
  customHolidays: Holiday[],
  deletedHolidayKeys: string[],
  now: Date = new Date()
): BellNotificationItem[] {
  const autoItems = computeAutoNotifications(
    autoSettings,
    customHolidays,
    deletedHolidayKeys,
    now
  );

  const uniqueCustomNotifications = dedupeById(customNotifications);
  const customItems: BellNotificationItem[] = uniqueCustomNotifications.map((item) => {
    let dateLabel = 'Admin Announcement';
    if (item.createdAt) {
      const parsed = new Date(item.createdAt);
      if (!Number.isNaN(parsed.getTime())) {
        dateLabel = parsed.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    return {
      id: item.id,
      source: 'custom',
      badgeLabel: 'Announcement',
      title: item.title || 'Khasi Jaintia Calendar Notice',
      message: item.message,
      dateLabel,
      createdAt: item.createdAt,
    };
  });

  return dedupeById([
    ...autoItems.filter((a) => a.source !== 'upcoming'),
    ...customItems,
    ...autoItems.filter((a) => a.source === 'upcoming'),
  ]);
}
