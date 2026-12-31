import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { AllHolidayItem, Holiday } from '../types/calendar';
import { withTimeout } from '../utils/networkTimeout';

export const APP_CONFIG_COLLECTION = 'appConfig';
export const APP_CONFIG_DOC_ID = 'main';
export const STORAGE_KEY_APP_CONFIG = 'kj_app_config_main_local';
export const APP_CONFIG_UPDATED_EVENT = 'kj_app_config_updated';

const ALL_HOLIDAYS_COLLECTION = 'all_holidays';
const CUSTOM_HOLIDAYS_COLLECTION = 'custom_holidays';
const DELETED_HOLIDAYS_COLLECTION = 'deleted_holidays';

export interface AppConfigHolidayRecord {
  id: string;
  source?: 'all_holidays' | 'custom_holidays';
  date?: string;
  [key: string]: unknown;
}

export interface AppConfigFireworks {
  enabled: boolean;
  durationSeconds: number;
}

export interface AppConfigAutoNotifications {
  festivalEnabled: boolean;
  holidaysEnabled: boolean;
  upcomingFestivalEnabled: boolean;
}

export interface AppConfigMain {
  version: number;
  holidays: AppConfigHolidayRecord[];
  deletedHolidayKeys: string[];
  fireworks?: AppConfigFireworks;
  autoNotifications?: AppConfigAutoNotifications;
  updatedAt?: string;
  updatedBy?: string;
  [key: string]: unknown;
}

/**
 * Computes a normalized YYYY-MM-DD date string for sorting and duplicate detection.
 * Fixed annual holidays (year === 0) use 0000-MM-DD as their sort key while preserving original fields.
 */
export function getHolidaySortDate(record: AppConfigHolidayRecord): string {
  if (typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date.trim())) {
    return record.date.trim();
  }
  const rawYear = Number(record.year || 0);
  const rawMonth = Number(record.month ?? 0);
  const rawDay = Number(record.day ?? 1);
  const y = String(Math.max(0, Math.trunc(rawYear))).padStart(4, '0');
  const m = String(Math.max(1, Math.min(12, Math.trunc(rawMonth) + 1))).padStart(2, '0');
  const d = String(Math.max(1, Math.min(31, Math.trunc(rawDay)))).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getHolidayDisplayName(record: AppConfigHolidayRecord): string {
  const title = typeof record.title === 'string' ? record.title.trim() : '';
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  return title || name;
}

function getHolidayDedupeKey(record: AppConfigHolidayRecord): string {
  return `${getHolidaySortDate(record)}::${getHolidayDisplayName(record).toLowerCase()}`;
}

/**
 * Merges holiday arrays, removes duplicates by id or same (date + name), and sorts by date ascending.
 * Preserves every original field on every holiday object.
 */
export function mergeAndSortHolidays(
  records: AppConfigHolidayRecord[]
): AppConfigHolidayRecord[] {
  const seenIds = new Set<string>();
  const seenDateNames = new Set<string>();
  const result: AppConfigHolidayRecord[] = [];

  for (const raw of records) {
    if (!raw || typeof raw !== 'object' || !raw.id) continue;
    const idKey = String(raw.id).trim().toLowerCase();
    const dateNameKey = getHolidayDedupeKey(raw);

    if (seenIds.has(idKey)) continue;
    if (getHolidayDisplayName(raw) && seenDateNames.has(dateNameKey)) continue;

    seenIds.add(idKey);
    if (getHolidayDisplayName(raw)) {
      seenDateNames.add(dateNameKey);
    }

    const sortDate = getHolidaySortDate(raw);
    result.push({
      ...raw,
      ...(raw.date ? {} : { date: sortDate }),
    });
  }

  result.sort((a, b) => {
    const dateCmp = getHolidaySortDate(a).localeCompare(getHolidaySortDate(b));
    if (dateCmp !== 0) return dateCmp;
    return getHolidayDisplayName(a).toLowerCase().localeCompare(getHolidayDisplayName(b).toLowerCase());
  });

  return result;
}

/**
 * Splits consolidated appConfig/main holiday records back into AllHolidayItem[] and Holiday[]
 * while preserving every field so all existing calendar & modal features remain 100% unchanged.
 */
export function splitAppConfigHolidays(records: AppConfigHolidayRecord[]): {
  paidItems: AllHolidayItem[];
  customItems: Holiday[];
} {
  const paidItems: AllHolidayItem[] = [];
  const customItems: Holiday[] = [];

  for (const rec of records) {
    if (!rec || typeof rec !== 'object' || !rec.id) continue;

    const looksLikeAllHoliday =
      rec.source === 'all_holidays' ||
      (typeof rec.title === 'string' && rec.title.trim().length > 0 && typeof rec.userEmail === 'string');

    if (looksLikeAllHoliday) {
      paidItems.push({
        ...(rec as unknown as AllHolidayItem),
        id: String(rec.id),
        title: String(rec.title || rec.name || ''),
        date: typeof rec.date === 'string' && rec.date ? rec.date : getHolidaySortDate(rec),
        type: rec.type === 'perm' ? 'perm' : 'temp',
        userEmail: typeof rec.userEmail === 'string' ? rec.userEmail : '',
        userId: typeof rec.userId === 'string' ? rec.userId : '',
        createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : '',
        status: (typeof rec.status === 'string' ? rec.status : 'active') as AllHolidayItem['status'],
      });
    } else {
      const yearNum = Number(rec.year || 0);
      const dayNum = Number(rec.day ?? 1);
      const monthNum = Number(rec.month ?? 0);
      const nameStr = String(rec.name || rec.title || '');
      customItems.push({
        ...(rec as unknown as Holiday),
        id: String(rec.id),
        name: nameStr,
        khasiName: typeof rec.khasiName === 'string' && rec.khasiName ? rec.khasiName : nameStr,
        day: dayNum,
        month: monthNum,
        year: yearNum,
        isFixed: yearNum === 0 || rec.isFixed === true,
        type: (typeof rec.type === 'string' ? rec.type : 'cultural') as Holiday['type'],
        description: typeof rec.description === 'string' ? rec.description : '',
        wishKhasi: typeof rec.wishKhasi === 'string' ? rec.wishKhasi : '',
        wishEnglish: typeof rec.wishEnglish === 'string' ? rec.wishEnglish : '',
      });
    }
  }

  return { paidItems, customItems };
}

export function getCachedAppConfig(): AppConfigMain | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_APP_CONFIG);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.holidays)) return null;
    return {
      ...parsed,
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      holidays: parsed.holidays,
      deletedHolidayKeys: Array.isArray(parsed.deletedHolidayKeys) ? parsed.deletedHolidayKeys : [],
    };
  } catch {
    return null;
  }
}

export function saveCachedAppConfig(config: AppConfigMain): void {
  try {
    localStorage.setItem(STORAGE_KEY_APP_CONFIG, JSON.stringify(config));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(APP_CONFIG_UPDATED_EVENT, { detail: config }));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function isValidAppConfigData(data: unknown): data is AppConfigMain {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return Array.isArray(obj.holidays);
}

/**
 * Single read for the entire app: getDoc(appConfig/main).
 * Returns null if the document does not yet exist or is missing the holidays array.
 */
export async function fetchAppConfigMain(): Promise<AppConfigMain | null> {
  const ref = doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC_ID);
  const snap = await withTimeout(getDoc(ref), 6000, 'appConfig/main read');
  if (!snap.exists()) return null;
  const data = snap.data();
  if (!isValidAppConfigData(data)) return null;

  const normalized: AppConfigMain = {
    ...data,
    version: typeof data.version === 'number' ? data.version : 1,
    holidays: data.holidays,
    deletedHolidayKeys: Array.isArray(data.deletedHolidayKeys) ? data.deletedHolidayKeys : [],
  };
  saveCachedAppConfig(normalized);
  return normalized;
}

/**
 * Temporary fallback read of old collections ONLY if appConfig/main does not exist yet
 * (before an admin opens the app to run the one-time migration).
 */
export async function fetchLegacyHolidayCollections(): Promise<{
  holidays: AppConfigHolidayRecord[];
  deletedHolidayKeys: string[];
}> {
  const [allSnap, customSnap, delSnap] = await withTimeout(
    Promise.all([
      getDocs(collection(db, ALL_HOLIDAYS_COLLECTION)),
      getDocs(collection(db, CUSTOM_HOLIDAYS_COLLECTION)),
      getDocs(collection(db, DELETED_HOLIDAYS_COLLECTION)),
    ]),
    8000,
    'Legacy holidays read'
  );

  const rawHolidays: AppConfigHolidayRecord[] = [];

  allSnap.docs.forEach((d) => {
    const data = d.data();
    // Preserve exact existing approved/active status check
    if (data.status === 'active' || data.status === 'approved') {
      rawHolidays.push({
        ...data,
        id: d.id,
        source: 'all_holidays',
      });
    }
  });

  customSnap.docs.forEach((d) => {
    const data = d.data();
    rawHolidays.push({
      ...data,
      id: d.id,
      source: 'custom_holidays',
    });
  });

  const deletedKeysSet = new Set<string>();
  delSnap.docs.forEach((d) => {
    deletedKeysSet.add(d.id);
    const data = d.data();
    if (data.holidayId) deletedKeysSet.add(String(data.holidayId));
    if (data.holidayName) deletedKeysSet.add(String(data.holidayName).toLowerCase());
  });

  return {
    holidays: mergeAndSortHolidays(rawHolidays),
    deletedHolidayKeys: Array.from(deletedKeysSet).filter(Boolean),
  };
}

/**
 * One-time admin-only migration: reads old collections (backup left untouched), merges,
 * dedupes by id or date+name, sorts by date, and writes appConfig/main with version = 1
 * inside a transaction ONLY if appConfig/main is missing or lacks a holidays array.
 */
export async function migrateLegacyCollectionsToAppConfig(): Promise<AppConfigMain> {
  const legacy = await fetchLegacyHolidayCollections();
  const ref = doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC_ID);
  const now = new Date().toISOString();
  const updatedBy = auth.currentUser?.email || 'admin';

  const result = await runTransaction(db, async (tx) => {
    const existingSnap = await tx.get(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      // Never overwrite if holidays array already exists
      if (isValidAppConfigData(existingData)) {
        return {
          ...existingData,
          version: typeof existingData.version === 'number' ? existingData.version : 1,
          holidays: existingData.holidays,
          deletedHolidayKeys: Array.isArray(existingData.deletedHolidayKeys)
            ? existingData.deletedHolidayKeys
            : [],
        } as AppConfigMain;
      }

      // Preserve any other existing fields while populating holidays + deletedHolidayKeys
      const merged: AppConfigMain = {
        ...existingData,
        version: typeof existingData.version === 'number' && existingData.version > 0 ? existingData.version : 1,
        holidays: legacy.holidays,
        deletedHolidayKeys: Array.isArray(existingData.deletedHolidayKeys)
          ? Array.from(new Set([...existingData.deletedHolidayKeys, ...legacy.deletedHolidayKeys]))
          : legacy.deletedHolidayKeys,
        updatedAt: now,
        updatedBy,
      };
      tx.set(ref, merged, { merge: true });
      return merged;
    }

    const created: AppConfigMain = {
      version: 1,
      holidays: legacy.holidays,
      deletedHolidayKeys: legacy.deletedHolidayKeys,
      updatedAt: now,
      updatedBy,
    };
    tx.set(ref, created);
    return created;
  });

  saveCachedAppConfig(result);
  return result;
}

/**
 * Compulsory transaction wrapper for EVERY admin write to appConfig/main.
 * Preserves all unrelated fields and increments version by 1 on every write.
 */
export async function updateAppConfigTransaction(
  updater: (current: AppConfigMain) => {
    holidays?: AppConfigHolidayRecord[];
    deletedHolidayKeys?: string[];
    fireworks?: AppConfigFireworks;
    autoNotifications?: AppConfigAutoNotifications;
  }
): Promise<AppConfigMain> {
  const ref = doc(db, APP_CONFIG_COLLECTION, APP_CONFIG_DOC_ID);
  const now = new Date().toISOString();
  const updatedBy = auth.currentUser?.email || 'admin';

  const nextConfig = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const existingData = snap.exists() ? snap.data() : {};
    const current: AppConfigMain = {
      ...existingData,
      version: typeof existingData.version === 'number' ? existingData.version : 0,
      holidays: Array.isArray(existingData.holidays) ? existingData.holidays : [],
      deletedHolidayKeys: Array.isArray(existingData.deletedHolidayKeys)
        ? existingData.deletedHolidayKeys
        : [],
    };

    const patch = updater(current);
    const updated: AppConfigMain = {
      ...existingData,
      version: current.version + 1,
      holidays: patch.holidays !== undefined ? patch.holidays : current.holidays,
      deletedHolidayKeys:
        patch.deletedHolidayKeys !== undefined
          ? patch.deletedHolidayKeys
          : current.deletedHolidayKeys,
      ...(patch.fireworks !== undefined ? { fireworks: patch.fireworks } : {}),
      ...(patch.autoNotifications !== undefined ? { autoNotifications: patch.autoNotifications } : {}),
      updatedAt: now,
      updatedBy,
    };

    tx.set(ref, updated, { merge: true });
    return updated;
  });

  saveCachedAppConfig(nextConfig);
  return nextConfig;
}
