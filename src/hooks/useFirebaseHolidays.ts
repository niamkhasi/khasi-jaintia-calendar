import { useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
} from 'firebase/firestore';
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { db, auth, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { Holiday, HolidayCategory, AllHolidayItem, HolidayReport } from '../types/calendar';
import { billingClient } from '../services/billingClient';
import { holidayApprovalService, NOTIFICATIONS_UPDATED_EVENT } from '../services/holidayApprovalService';
import { useOnlineStatus } from './useOnlineStatus';
import { runAfterFirstPaint, withTimeout } from '../utils/networkTimeout';
import { FIXED_HOLIDAYS, ALL_2026_TEMPLATES, getFixedOverrideId, getHolidaysForYear } from '../data/khasiCalendarData';
import {
  AppConfigHolidayRecord,
  AppConfigMain,
  fetchAppConfigMain,
  fetchLegacyHolidayCollections,
  getCachedAppConfig,
  mergeAndSortHolidays,
  migrateLegacyCollectionsToAppConfig,
  saveCachedAppConfig,
  splitAppConfigHolidays,
  updateAppConfigTransaction,
} from '../services/appConfigService';

export const ADMIN_EMAILS = ['muniphawa@gmail.com', 'niamkhasi@gmail.com'];
export const SUPPORT_PHONE = '+919366360357';
export const SUPPORT_EMAIL = 'muniphawa@gmail.com';

const ALL_HOLIDAYS_COLLECTION = 'all_holidays';
const REPORTS_COLLECTION = 'reports';
export const LOCAL_STORAGE_ALL_HOLIDAYS = 'kj_all_holidays_local';
export const LOCAL_STORAGE_CUSTOM_HOLIDAYS = 'kj_custom_holidays_local';
export const LOCAL_STORAGE_DELETED_HOLIDAYS = 'kj_deleted_holiday_keys';
export const LOCAL_STORAGE_LAST_SYNCED = 'kj_holidays_last_synced';
const LOCAL_STORAGE_PENDING_HOLIDAYS = 'kj_pending_paid_holidays_local';

function readPendingPaidHolidays(): AllHolidayItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_PENDING_HOLIDAYS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingPaidHolidays(items: AllHolidayItem[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_PENDING_HOLIDAYS, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function mergePendingWithApproved(
  approvedPaid: AllHolidayItem[],
  pendingPaid: AllHolidayItem[]
): AllHolidayItem[] {
  const localPending = readPendingPaidHolidays();
  const byId = new Map<string, AllHolidayItem>();

  for (const item of approvedPaid) {
    byId.set(item.id, item);
  }
  for (const item of pendingPaid) {
    // Keep approved version visible publicly; admin queue tracks pending items separately too.
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  for (const item of localPending) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

function persistLegacyCaches(
  paidItems: AllHolidayItem[],
  customItems: Holiday[],
  deletedKeys: string[],
  timestamp?: string
) {
  try {
    localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(paidItems));
    localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(customItems));
    localStorage.setItem(LOCAL_STORAGE_DELETED_HOLIDAYS, JSON.stringify(deletedKeys));
    if (timestamp) {
      localStorage.setItem(LOCAL_STORAGE_LAST_SYNCED, timestamp);
    }
  } catch {
    // ignore storage errors
  }
}

export function useFirebaseHolidays() {
  const [rawConfigHolidays, setRawConfigHolidays] = useState<AppConfigHolidayRecord[]>(() => {
    const cached = getCachedAppConfig();
    return cached ? cached.holidays : [];
  });

  const [configVersion, setConfigVersion] = useState<number>(() => {
    const cached = getCachedAppConfig();
    return cached ? cached.version : 0;
  });

  const [customHolidays, setCustomHolidays] = useState<Holiday[]>(() => {
    const cached = getCachedAppConfig();
    if (cached) {
      return splitAppConfigHolidays(cached.holidays).customItems;
    }
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [allPaidHolidays, setAllPaidHolidays] = useState<AllHolidayItem[]>(() => {
    const cached = getCachedAppConfig();
    if (cached) {
      return splitAppConfigHolidays(cached.holidays).paidItems;
    }
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_ALL_HOLIDAYS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [pendingSubmissions, setPendingSubmissions] = useState<AllHolidayItem[]>([]);

  const [deletedHolidayKeys, setDeletedHolidayKeys] = useState<string[]>(() => {
    const cached = getCachedAppConfig();
    if (cached) {
      return cached.deletedHolidayKeys;
    }
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_DELETED_HOLIDAYS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [lastSyncedTime, setLastSyncedTime] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_LAST_SYNCED) || '';
    } catch {
      return '';
    }
  });

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [reports, setReports] = useState<HolidayReport[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const appConfigLoadedRef = useRef<boolean>(false);
  const appConfigNeedsMigrationRef = useRef<boolean>(false);
  const migrationRunningRef = useRef<boolean>(false);

  const isOnline = useOnlineStatus();

  const [loading, setLoading] = useState<boolean>(() => {
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
      const hasConfig = Boolean(getCachedAppConfig());
      const hasAll = Boolean(localStorage.getItem(LOCAL_STORAGE_ALL_HOLIDAYS));
      const hasCustom = Boolean(localStorage.getItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS));
      return !(hasConfig || hasAll || hasCustom);
    } catch {
      return false;
    }
  });
  const [error, setError] = useState<string | null>(null);

  // Monitor Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  const isAdmin = Boolean(
    currentUser?.email &&
      ADMIN_EMAILS.some((email) => email.toLowerCase() === currentUser.email?.toLowerCase())
  );

  const [pendingNotificationsCount, setPendingNotificationsCount] = useState<number>(() => {
    return holidayApprovalService.getPendingCount();
  });

  const applyAppConfig = useCallback(
    (config: AppConfigMain, extraPending: AllHolidayItem[] = []) => {
      const { paidItems, customItems } = splitAppConfigHolidays(config.holidays);
      const mergedPaid = mergePendingWithApproved(paidItems, extraPending);
      const timestamp = new Date().toISOString();

      setRawConfigHolidays(config.holidays);
      setConfigVersion(config.version);
      setCustomHolidays(customItems);
      setAllPaidHolidays(mergedPaid);
      setDeletedHolidayKeys(config.deletedHolidayKeys);
      setLastSyncedTime(timestamp);

      saveCachedAppConfig(config);
      persistLegacyCaches(mergedPaid, customItems, config.deletedHolidayKeys, timestamp);
      holidayApprovalService.syncWithHolidaysList(mergedPaid);
      setPendingNotificationsCount(holidayApprovalService.getPendingCount());
    },
    []
  );

  // Flush any offline-created user submissions to all_holidays when back online
  const flushPendingHolidays = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const pending = readPendingPaidHolidays();
    if (pending.length === 0) return;

    const remaining: AllHolidayItem[] = [];
    for (const item of pending) {
      try {
        await withTimeout(
          setDoc(doc(db, ALL_HOLIDAYS_COLLECTION, item.id), {
            ...item,
            status: 'pending',
          }),
          5000,
          'Pending holiday flush'
        );
      } catch {
        remaining.push(item);
      }
    }
    writePendingPaidHolidays(remaining);
  }, []);

  // Admin-only query: reads ONLY pending submissions from all_holidays
  const fetchAdminPendingSubmissions = useCallback(async () => {
    if (!isAdmin || !isOnline) return [];
    try {
      const q = query(
        collection(db, ALL_HOLIDAYS_COLLECTION),
        where('status', '==', 'pending')
      );
      const snap = await getDocs(q);
      const list: AllHolidayItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<AllHolidayItem, 'id'>),
          id: d.id,
          title: data.title,
          date: data.date,
          type: data.type || 'temp',
          category: data.category,
          userEmail: data.userEmail || '',
          userId: data.userId || '',
          createdAt: data.createdAt || '',
          status: 'pending',
        };
      });
      setPendingSubmissions(list);
      // Authoritative server pending query: ensure new submissions AND re-edited approved holidays appear as 'pending' for admin
      list.forEach((item) => {
        holidayApprovalService.addNotification({
          holidayId: item.id,
          holidayTitle: item.title,
          date: item.date,
          type: item.type,
          userName: item.userName || item.userEmail.split('@')[0],
          userEmail: item.userEmail,
          userPhoto: item.userPhoto,
          userId: item.userId,
          description: item.wish || item.wishKhasi || '',
          submittedAt: (item as AllHolidayItem & { updatedAt?: string }).updatedAt || item.createdAt || new Date().toISOString(),
        });
      });
      setPendingNotificationsCount(holidayApprovalService.getPendingCount());
      return list;
    } catch (err) {
      console.warn('Error fetching admin pending submissions:', err);
      return [];
    }
  }, [isAdmin, isOnline]);

  useEffect(() => {
    const handleNotifs = () => {
      setPendingNotificationsCount(holidayApprovalService.getPendingCount());
    };
    const handleHolidays = () => {
      const cached = getCachedAppConfig();
      if (cached) {
        const { paidItems, customItems } = splitAppConfigHolidays(cached.holidays);
        setRawConfigHolidays(cached.holidays);
        setConfigVersion(cached.version);
        setCustomHolidays(customItems);
        setAllPaidHolidays(mergePendingWithApproved(paidItems, pendingSubmissions));
        setDeletedHolidayKeys(cached.deletedHolidayKeys);
      }
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotifs);
    window.addEventListener('kj_holidays_updated', handleHolidays);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotifs);
      window.removeEventListener('kj_holidays_updated', handleHolidays);
    };
  }, [pendingSubmissions]);

  // SINGLE READ ON APP OPEN: getDoc(appConfig/main). No onSnapshot, no getDocs for normal users.
  useEffect(() => {
    if (!isOnline) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadAppConfig = async () => {
      try {
        const remote = await fetchAppConfigMain();
        if (cancelled) return;

        if (remote) {
          appConfigLoadedRef.current = true;
          appConfigNeedsMigrationRef.current = false;
          applyAppConfig(remote);
          setLoading(false);
          // Flush any queued offline user submissions silently after main config loads
          flushPendingHolidays().catch(() => {});
          return;
        }

        // appConfig/main is missing or lacks holidays array
        appConfigNeedsMigrationRef.current = true;

        // If NOT admin, use temporary fallback read so the app does not break before admin migration
        console.warn('appConfig/main missing — using temporary legacy read fallback until admin migration runs.');
        const legacy = await fetchLegacyHolidayCollections();
        if (cancelled) return;
        const tempConfig: AppConfigMain = {
          version: 0,
          holidays: legacy.holidays,
          deletedHolidayKeys: legacy.deletedHolidayKeys,
        };
        applyAppConfig(tempConfig);
        flushPendingHolidays().catch(() => {});
      } catch (err: unknown) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        console.warn('Error reading appConfig/main (preserving localStorage cache):', err);
        setError(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    const cancelDefer = runAfterFirstPaint(() => {
      if (!cancelled) {
        loadAppConfig();
      }
    }, 250);

    return () => {
      cancelled = true;
      cancelDefer();
    };
  }, [isOnline, flushPendingHolidays, applyAppConfig]);

  // Admin-only: run one-time migration if appConfig/main is missing, and fetch pending queue.
  useEffect(() => {
    if (!isAdmin || !isOnline) {
      if (!isAdmin) setPendingSubmissions([]);
      return;
    }

    let cancelled = false;

    const runAdminInit = async () => {
      if (appConfigNeedsMigrationRef.current && !migrationRunningRef.current) {
        migrationRunningRef.current = true;
        try {
          const migrated = await migrateLegacyCollectionsToAppConfig();
          if (!cancelled) {
            appConfigNeedsMigrationRef.current = false;
            appConfigLoadedRef.current = true;
            applyAppConfig(migrated);
          }
        } catch (err) {
          console.error('Admin migration to appConfig/main failed:', err);
          if (!cancelled) {
            setError(err instanceof Error ? err.message : String(err));
          }
        } finally {
          migrationRunningRef.current = false;
        }
      } else if (!appConfigLoadedRef.current && !migrationRunningRef.current) {
        const remote = await fetchAppConfigMain().catch(() => null);
        if (!cancelled && !remote) {
          migrationRunningRef.current = true;
          try {
            const migrated = await migrateLegacyCollectionsToAppConfig();
            if (!cancelled) {
              appConfigNeedsMigrationRef.current = false;
              appConfigLoadedRef.current = true;
              applyAppConfig(migrated);
            }
          } catch (err) {
            console.error('Admin migration to appConfig/main failed:', err);
            if (!cancelled) {
              setError(err instanceof Error ? err.message : String(err));
            }
          } finally {
            migrationRunningRef.current = false;
          }
        }
      }

      if (!cancelled) {
        const pending = await fetchAdminPendingSubmissions();
        if (!cancelled && pending.length > 0) {
          setAllPaidHolidays((prev) => mergePendingWithApproved(prev, pending));
        }
      }
    };

    runAdminInit();

    return () => {
      cancelled = true;
    };
  }, [isAdmin, isOnline, applyAppConfig, fetchAdminPendingSubmissions]);

  // Manual / reconnect sync: single getDoc(appConfig/main) only (no old collection reads)
  const syncWithFirebase = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    setIsSyncing(true);
    try {
      await flushPendingHolidays();
      const remote = await fetchAppConfigMain();
      const pending = isAdmin ? await fetchAdminPendingSubmissions() : [];
      if (remote) {
        appConfigLoadedRef.current = true;
        appConfigNeedsMigrationRef.current = false;
        applyAppConfig(remote, pending);
        window.dispatchEvent(
          new CustomEvent('kj_holidays_synced', { detail: { timestamp: new Date().toISOString() } })
        );
      }
    } catch (e) {
      console.warn('Sync with appConfig/main failed (local cache preserved):', e);
    } finally {
      setIsSyncing(false);
    }
  }, [flushPendingHolidays, isAdmin, fetchAdminPendingSubmissions, applyAppConfig]);

  // Reconnect refreshes appConfig/main with 1 read only (no old collection listeners/reads)
  useEffect(() => {
    const handleReconnected = () => {
      syncWithFirebase();
    };
    window.addEventListener('online', handleReconnected);
    window.addEventListener('kj_network_reconnected', handleReconnected);
    return () => {
      window.removeEventListener('online', handleReconnected);
      window.removeEventListener('kj_network_reconnected', handleReconnected);
    };
  }, [syncWithFirebase]);

  // Separate admin-only listener for reports collection (normal users NEVER read reports)
  useEffect(() => {
    if (!isAdmin || !isOnline) {
      if (!isAdmin) setReports([]);
      return;
    }
    const colRef = collection(db, REPORTS_COLLECTION);
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const list: HolidayReport[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HolidayReport, 'id'>),
        }));
        setReports(list);
      },
      (err) => {
        console.warn('Error fetching reports:', err);
      }
    );
    return () => unsubscribe();
  }, [isAdmin, isOnline]);

  // Convert approved all_holidays records in appConfig/main into Holiday objects for calendar
  const activePaidHolidaysAsCalendarHolidays: Holiday[] = allPaidHolidays
    .filter((item) => item.status === 'active' || item.status === 'approved')
    .map((item) => {
      let y = 0,
        m = 0,
        d = 1;
      if (item.date && item.date.includes('-')) {
        const parts = item.date.split('-');
        y = parseInt(parts[0], 10) || 0;
        m = (parseInt(parts[1], 10) || 1) - 1;
        d = parseInt(parts[2], 10) || 1;
      }

      const isTemp = item.type === 'temp';
      const isSoulDay = item.title.toLowerCase().includes('soul');
      const isAdminHoliday = Boolean(
        item.userEmail && ADMIN_EMAILS.some((a) => a.toLowerCase() === item.userEmail.toLowerCase())
      );
      const validCategories: HolidayCategory[] = [
        'cultural',
        'state',
        'religious',
        'national',
        'international',
      ];
      const chosenCategory =
        item.category && validCategories.includes(item.category) ? item.category : undefined;

      return {
        id: item.id,
        name: isSoulDay ? "All Souls' Day" : item.title,
        khasiName: isSoulDay ? "Ka Sngi ki Mynsiem Ba La Iap (All Souls' Day)" : item.title,
        day: d,
        month: m,
        year: isSoulDay ? 0 : isTemp ? y : 0,
        isFixed: isSoulDay || !isTemp,
        type: isSoulDay ? 'religious' : chosenCategory || (isAdminHoliday ? 'cultural' : 'user_paid'),
        badge: isSoulDay ? undefined : isTemp ? '1Y' : '∞',
        description: isSoulDay
          ? "Ka Sngi Kynmaw ia ki Ba la Iap (All Souls' Day) is observed across Meghalaya to remember, honor, and pray for departed souls and loved ones, visiting cemeteries and lighting candles."
          : isTemp
            ? `Temporary Holiday (Appears in ${y} only)`
            : 'Permanent Holiday (Repeats every year)',
        userEmail: isSoulDay || isAdminHoliday ? undefined : item.userEmail,
        userId: item.userId,
        createdAt: item.createdAt,
        isUserPaid: !(isSoulDay || isAdminHoliday),
        expiryDate: item.expiryDate,
        wishKhasi: isSoulDay
          ? 'Ka jingduwai bad jingkynmaw ieit ia baroh ki mynsiem kiba la dep leit noh ha kane ka Sngi All Souls!'
          : item.wishKhasi || item.wish || `Khublei ${item.title} ba suk ba kmen ia phi baroh!`,
        wishEnglish: isSoulDay
          ? "May the cherished memories and peaceful prayers for our departed loved ones bring eternal comfort, hope, and solace on All Souls' Day."
          : item.wishEnglish
            ? item.wishEnglish
            : item.wishKhasi || item.wish
              ? undefined
              : `Wishing you and your family a peaceful, joyous, and blessed ${item.title}!`,
      };
    });

  const combinedHolidays: Holiday[] = [...customHolidays, ...activePaidHolidaysAsCalendarHolidays].filter(
    (h) => {
      const lowerName = h.name.trim().toLowerCase();
      const lowerId = h.id.trim().toLowerCase();
      return !deletedHolidayKeys.some((k) => {
        const lowerKey = k.trim().toLowerCase();
        return lowerKey === lowerId || lowerKey === lowerName;
      });
    }
  );

  const loginWithGoogle = async () => {
    const res = await signInWithPopup(auth, googleProvider);
    return res.user;
  };

  const logout = async () => {
    await signOut(auth);
  };

  /**
   * Add a paid/community or admin holiday:
   * - Admin: writes directly into appConfig/main holidays array via runTransaction (version+1). No new doc in all_holidays.
   * - Normal user: writes pending submission into all_holidays/<docId> with status 'pending'. NEVER writes appConfig/main.
   */
  const addPaidHoliday = async (data: {
    title: string;
    date: string;
    type: 'temp' | 'perm';
    category?: HolidayCategory;
    orderId?: string;
    wish?: string;
    wishKhasi?: string;
    wishEnglish?: string;
  }) => {
    const { title, date, type, category, orderId, wish, wishKhasi, wishEnglish } = data;
    const docId = `paid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    let expiryDate = 'forever';
    if (type === 'temp' && date && date.includes('-')) {
      const parts = date.split('-');
      const y = parseInt(parts[0], 10);
      const m = parts[1];
      const d = parts[2];
      expiryDate = `${y + 1}-${m}-${d}`;
    }

    const userEmail = currentUser?.email || 'guest@user.com';
    const userName = currentUser?.displayName || userEmail.split('@')[0];
    const userId = currentUser?.uid || '';
    const trimmedWish = wish?.trim() || '';
    const trimmedWishKhasi = wishKhasi?.trim() || trimmedWish;
    const trimmedWishEnglish = wishEnglish?.trim() || '';
    const now = new Date().toISOString();

    const newRecord: AllHolidayItem = {
      id: docId,
      title: title.trim(),
      date,
      type,
      category: category || 'cultural',
      userEmail,
      userName,
      userPhoto: currentUser?.photoURL || undefined,
      userId,
      createdAt: now,
      status: isAdmin ? 'active' : 'pending',
      expiryDate,
      orderId: orderId || (isAdmin ? 'ADMIN-FREE-LIFETIME' : billingClient.getLastOrderId()),
      ...(trimmedWish ? { wish: trimmedWish } : {}),
      ...(trimmedWishKhasi ? { wishKhasi: trimmedWishKhasi } : {}),
      ...(trimmedWishEnglish ? { wishEnglish: trimmedWishEnglish } : {}),
    };

    if (isAdmin) {
      // Admin writes straight to appConfig/main via runTransaction (no new doc in all_holidays)
      const recordForConfig: AppConfigHolidayRecord = {
        ...newRecord,
        source: 'all_holidays',
        updatedAt: now,
      };
      try {
        const updated = await updateAppConfigTransaction((current) => ({
          holidays: mergeAndSortHolidays([recordForConfig, ...current.holidays]),
        }));
        applyAppConfig(updated, pendingSubmissions);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
          window.dispatchEvent(new CustomEvent('kj_holidays_synced'));
        }
        return newRecord;
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.WRITE, 'appConfig/main');
        throw err;
      }
    }

    // Normal user: save as 'pending' in all_holidays only (never writes appConfig/main)
    holidayApprovalService.addNotification({
      holidayId: docId,
      holidayTitle: title.trim(),
      date,
      type,
      userName,
      userEmail,
      userPhoto: currentUser?.photoURL || undefined,
      userId,
      description: trimmedWish || undefined,
      submittedAt: now,
    });
    setPendingNotificationsCount(holidayApprovalService.getPendingCount());

    if (typeof navigator === 'undefined' || navigator.onLine) {
      try {
        await setDoc(doc(db, ALL_HOLIDAYS_COLLECTION, docId), newRecord);
      } catch (err: unknown) {
        console.warn('Firestore setDoc deferred (queued locally in localStorage):', err);
        const pending = readPendingPaidHolidays();
        writePendingPaidHolidays([newRecord, ...pending.filter((p) => p.id !== docId)]);
      }
    } else {
      const pending = readPendingPaidHolidays();
      writePendingPaidHolidays([newRecord, ...pending.filter((p) => p.id !== docId)]);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
      window.dispatchEvent(new CustomEvent('kj_holidays_synced'));
    }

    return newRecord;
  };

  /**
   * Edit holiday title & wish:
   * - Admin: updates appConfig/main holidays array via runTransaction (version+1). No writes to custom_holidays/all_holidays.
   * - Normal user (owner within 7 days): writes status 'pending' to all_holidays/<holidayId>.
   *   The old approved version stays live in appConfig/main until admin re-approves.
   */
  const editPaidHolidayTitle = async (holidayId: string, newTitle: string, newWish?: string) => {
    if (!currentUser || !currentUser.email) {
      throw new Error('Please sign in to edit this holiday.');
    }

    const trimmedTitle = newTitle.trim();
    if (!trimmedTitle) {
      throw new Error('Holiday title cannot be empty.');
    }

    const now = new Date().toISOString();
    const trimmedWish = newWish !== undefined ? newWish.trim().slice(0, 300) : undefined;

    // 1. Check paid/community holiday
    const item = allPaidHolidays.find((h) => h.id === holidayId);
    if (item) {
      const isOwner =
        (item.userId && item.userId === currentUser.uid) ||
        (item.userEmail && item.userEmail.toLowerCase() === currentUser.email.toLowerCase());

      if (!isAdmin && !isOwner) {
        throw new Error('Unauthorized: You can only edit holidays created by your account.');
      }

      if (isAdmin) {
        const updated = await updateAppConfigTransaction((current) => {
          const nextHolidays = current.holidays.map((h) => {
            if (h.id !== holidayId) return h;
            return {
              ...h,
              title: trimmedTitle.slice(0, 120),
              updatedAt: now,
              ...(trimmedWish !== undefined
                ? { wish: trimmedWish, wishKhasi: trimmedWish, wishEnglish: '' }
                : {}),
            };
          });
          return { holidays: mergeAndSortHolidays(nextHolidays) };
        });
        applyAppConfig(updated, pendingSubmissions);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
          window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
        }
        return;
      }

      // Strict 7-day edit window for non-admin creators
      const createdTime = item.createdAt ? new Date(item.createdAt).getTime() : 0;
      const isValidCreatedTime = createdTime > 0 && !isNaN(createdTime);
      const elapsed = Date.now() - createdTime;
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      if (!isValidCreatedTime || elapsed > sevenDaysMs) {
        throw new Error(
          'The 7-day edit window has expired. This holiday is now locked as a normal holiday and only an Admin can edit it.'
        );
      }

      // User edit returns to 'pending' in all_holidays; old approved version stays in appConfig/main until re-approval
      const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, holidayId);
      const pendingPayload: Record<string, unknown> = {
        ...item,
        id: holidayId,
        title: trimmedTitle.slice(0, 120),
        status: 'pending',
        updatedAt: now,
        ...(trimmedWish !== undefined
          ? { wish: trimmedWish, wishKhasi: trimmedWish, wishEnglish: '' }
          : {}),
      };
      // Remove undefined fields for Firestore compatibility
      Object.keys(pendingPayload).forEach((k) => {
        if (pendingPayload[k] === undefined) delete pendingPayload[k];
      });

      try {
        const existingSnap = await getDoc(docRef);
        if (existingSnap.exists()) {
          const updateData: Record<string, string> = {
            title: trimmedTitle.slice(0, 120),
            status: 'pending',
            updatedAt: now,
          };
          if (trimmedWish !== undefined) {
            updateData.wish = trimmedWish;
            updateData.wishKhasi = trimmedWish;
            updateData.wishEnglish = '';
          }
          await setDoc(docRef, updateData, { merge: true });
        } else {
          await setDoc(docRef, pendingPayload);
        }

        holidayApprovalService.addNotification({
          holidayId,
          holidayTitle: trimmedTitle.slice(0, 120),
          date: item.date,
          type: item.type,
          userName: item.userName || currentUser.displayName || currentUser.email.split('@')[0],
          userEmail: item.userEmail,
          userPhoto: item.userPhoto || currentUser.photoURL || undefined,
          userId: item.userId || currentUser.uid,
          description: trimmedWish ?? item.wish ?? undefined,
          submittedAt: now,
        });
        setPendingNotificationsCount(holidayApprovalService.getPendingCount());

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
        }
        return;
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.UPDATE, `${ALL_HOLIDAYS_COLLECTION}/${holidayId}`);
        throw err;
      }
    }

    // 2. Custom holiday in appConfig/main (Admin only)
    const customItem = customHolidays.find((h) => h.id === holidayId);
    if (customItem) {
      if (!isAdmin) {
        throw new Error('Unauthorized: Only administrators can edit this holiday.');
      }

      const safeTitle = trimmedTitle.slice(0, 100);
      const nextKhasiName =
        customItem.khasiName && customItem.khasiName !== customItem.name
          ? customItem.khasiName.slice(0, 100)
          : safeTitle;

      const updated = await updateAppConfigTransaction((current) => {
        const nextHolidays = current.holidays.map((h) => {
          if (h.id !== holidayId) return h;
          return {
            ...h,
            name: safeTitle,
            khasiName: nextKhasiName,
            updatedAt: now,
            ...(trimmedWish !== undefined ? { wishKhasi: trimmedWish, wishEnglish: '' } : {}),
          };
        });
        return { holidays: mergeAndSortHolidays(nextHolidays) };
      });
      applyAppConfig(updated, pendingSubmissions);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
        window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
      }
      return;
    }

    // 3. Built-in holiday override (Admin only) -> stored directly inside appConfig/main.holidays
    if (!isAdmin) {
      throw new Error('Unauthorized: Only administrators can edit official calendar holidays.');
    }

    let resolvedOrig: Holiday | null = null;
    let overrideId = '';
    let overrideYear = 0;

    const fixedMatch = holidayId.match(/^fixed-(\d+)-(\d{4})$/);
    if (fixedMatch) {
      const idx = parseInt(fixedMatch[1], 10);
      const orig = FIXED_HOLIDAYS[idx];
      if (orig) {
        resolvedOrig = { ...orig, id: holidayId };
        overrideId = getFixedOverrideId(orig.name);
        overrideYear = 0;
      }
    } else if (holidayId.startsWith('temp-2026-')) {
      const idx = parseInt(holidayId.replace('temp-2026-', ''), 10);
      const tmpl = ALL_2026_TEMPLATES[idx];
      if (tmpl) {
        resolvedOrig = {
          id: holidayId,
          name: tmpl.name,
          khasiName: tmpl.khasiName,
          month: tmpl.defaultMonth,
          day: tmpl.defaultDay,
          year: 2026,
          isFixed: false,
          type: tmpl.type || 'cultural',
          description: tmpl.description,
          wishKhasi: tmpl.wishKhasi,
          wishEnglish: tmpl.wishEnglish,
        };
        overrideId = `override-${holidayId}`;
        overrideYear = 2026;
      }
    } else if (holidayId.startsWith('dyn-')) {
      const yearMatch = holidayId.match(/-(\d{4})$/);
      const targetYear = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
      const found = getHolidaysForYear(targetYear, [], []).find((h) => h.id === holidayId);
      if (found) {
        resolvedOrig = found;
        overrideId = `override-${holidayId}`;
        overrideYear = targetYear;
      }
    }

    if (!resolvedOrig || !overrideId) {
      throw new Error('Holiday not found.');
    }

    const safeTitle = trimmedTitle.slice(0, 100);
    const nextKhasiName =
      resolvedOrig.khasiName && resolvedOrig.khasiName !== resolvedOrig.name
        ? resolvedOrig.khasiName.slice(0, 100)
        : safeTitle;
    const nextType: HolidayCategory =
      resolvedOrig.type === 'user_paid' ? 'cultural' : resolvedOrig.type;
    const nextWishKhasi =
      trimmedWish !== undefined ? trimmedWish : (resolvedOrig.wishKhasi || '').slice(0, 300);
    const nextWishEnglish =
      trimmedWish !== undefined ? '' : (resolvedOrig.wishEnglish || '').slice(0, 300);

    const overrideRecord: AppConfigHolidayRecord = {
      id: overrideId,
      source: 'custom_holidays',
      name: safeTitle,
      khasiName: nextKhasiName,
      day: Math.trunc(Number(resolvedOrig.day)),
      month: Math.trunc(Number(resolvedOrig.month)),
      year: Math.trunc(Number(overrideYear)),
      isFixed: overrideYear === 0,
      type: nextType,
      description: (resolvedOrig.description || '').slice(0, 500),
      wishKhasi: nextWishKhasi,
      wishEnglish: nextWishEnglish,
      createdBy: currentUser.uid,
      creatorEmail: currentUser.email,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const updated = await updateAppConfigTransaction((current) => ({
        holidays: mergeAndSortHolidays([
          overrideRecord,
          ...current.holidays.filter((h) => h.id !== overrideId),
        ]),
      }));
      applyAppConfig(updated, pendingSubmissions);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
        window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
      }
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.UPDATE, 'appConfig/main');
      throw err;
    }
  };

  /**
   * Delete Holiday (Admin only):
   * - Removes matching holiday from appConfig/main.holidays via runTransaction (version+1)
   * - Adds key(s) to appConfig/main.deletedHolidayKeys so built-in holidays stay hidden
   * - No writes to custom_holidays or deleted_holidays backup collections
   */
  const deleteHolidayDoc = async (holidayId: string, holidayName?: string) => {
    let user = currentUser;
    if (!user || !user.email) {
      try {
        await loginWithGoogle();
        user = auth.currentUser;
      } catch {
        throw new Error('Please sign in with Google as Administrator to delete a holiday.');
      }
    }

    if (!user || !user.email) {
      throw new Error('Please sign in with Google as Administrator to delete a holiday.');
    }

    const lowerUserEmail = user.email.toLowerCase();
    const isUserAdmin = ADMIN_EMAILS.some((e) => e.toLowerCase() === lowerUserEmail);
    if (!isUserAdmin) {
      throw new Error('Unauthorized: Only administrators can delete public holidays.');
    }

    const paidItem = allPaidHolidays.find((h) => h.id === holidayId);
    const customItem = customHolidays.find((h) => h.id === holidayId);
    const targetName = holidayName || paidItem?.title || customItem?.name || '';
    const safeId = holidayId.replace(/[^a-zA-Z0-9_\-]/g, '_');

    try {
      const updated = await updateAppConfigTransaction((current) => {
        const nextHolidays = current.holidays.filter((h) => h.id !== holidayId);
        const nextDeletedKeys = Array.from(
          new Set(
            [
              ...current.deletedHolidayKeys,
              holidayId,
              safeId,
              targetName.trim().toLowerCase(),
            ].filter(Boolean)
          )
        );
        return {
          holidays: nextHolidays,
          deletedHolidayKeys: nextDeletedKeys,
        };
      });

      // If this holiday originally had a submission doc in all_holidays, mark it 'deleted'
      if (paidItem) {
        const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, holidayId);
        getDoc(docRef)
          .then((snap) => {
            if (snap.exists()) {
              setDoc(
                docRef,
                { status: 'deleted', updatedAt: new Date().toISOString() },
                { merge: true }
              ).catch(() => {});
            }
          })
          .catch(() => {});
      }

      applyAppConfig(
        updated,
        pendingSubmissions.filter((p) => p.id !== holidayId)
      );
      setPendingSubmissions((prev) => prev.filter((p) => p.id !== holidayId));

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
      }
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.DELETE, 'appConfig/main');
      throw err;
    }
  };

  /**
   * Restore a deleted built-in holiday key (Admin only):
   * Removes matching key(s) from appConfig/main.deletedHolidayKeys via runTransaction (version+1).
   */
  const restoreHolidayKey = async (holidayId: string, holidayName?: string) => {
    if (!currentUser || !isAdmin) {
      throw new Error('Unauthorized: Only administrators can restore holidays.');
    }
    const safeId = holidayId.replace(/[^a-zA-Z0-9_\-]/g, '_');
    const removeSet = new Set(
      [holidayId, safeId, holidayName?.trim().toLowerCase() || '']
        .filter(Boolean)
        .map((k) => k.toLowerCase())
    );

    const updated = await updateAppConfigTransaction((current) => ({
      deletedHolidayKeys: current.deletedHolidayKeys.filter(
        (k) => !removeSet.has(k.trim().toLowerCase())
      ),
    }));
    applyAppConfig(updated, pendingSubmissions);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
    }
  };

  const adminDeletePaidHoliday = async (holidayId: string, holidayName?: string) => {
    return deleteHolidayDoc(holidayId, holidayName);
  };

  /**
   * Submit Customer Care complaint / report bad holiday to Firestore "reports"
   */
  const submitHolidayReport = async (data: {
    holidayId: string;
    holidayTitle: string;
    reason: string;
  }) => {
    if (!currentUser || !currentUser.email) {
      throw new Error('Please sign in to submit a complaint or report.');
    }

    const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const docRef = doc(db, REPORTS_COLLECTION, reportId);

    const payload: HolidayReport = {
      holidayId: data.holidayId,
      holidayTitle: data.holidayTitle,
      reason: data.reason.trim(),
      reporterEmail: currentUser.email,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    try {
      await setDoc(docRef, payload);
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.CREATE, `${REPORTS_COLLECTION}/${reportId}`);
      throw err;
    }
  };

  // Admin add/update/delete custom holiday -> appConfig/main transaction only (no custom_holidays writes)
  const addHoliday = async (data: {
    name: string;
    khasiName?: string;
    day: number;
    month: number;
    year: number;
    type: HolidayCategory;
    description?: string;
    wishKhasi?: string;
    wishEnglish?: string;
  }) => {
    if (!currentUser || !isAdmin) {
      throw new Error('Unauthorized: Only administrator can publish public festivals.');
    }
    const docId = `hol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const record: AppConfigHolidayRecord = {
      id: docId,
      source: 'custom_holidays',
      name: data.name.trim(),
      khasiName: data.khasiName?.trim() || data.name.trim(),
      day: Number(data.day),
      month: Number(data.month),
      year: Number(data.year),
      isFixed: Number(data.year) === 0,
      type: data.type,
      description: data.description?.trim() || '',
      wishKhasi: data.wishKhasi?.trim() || '',
      wishEnglish: data.wishEnglish?.trim() || '',
      createdBy: currentUser.uid,
      creatorEmail: currentUser.email || '',
      createdAt: now,
      updatedAt: now,
    };

    try {
      const updated = await updateAppConfigTransaction((current) => ({
        holidays: mergeAndSortHolidays([record, ...current.holidays]),
      }));
      applyAppConfig(updated, pendingSubmissions);
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.CREATE, 'appConfig/main');
      throw err;
    }
  };

  const updateHoliday = async (
    id: string,
    data: {
      name: string;
      khasiName?: string;
      day: number;
      month: number;
      year: number;
      type: HolidayCategory;
      description?: string;
      wishKhasi?: string;
      wishEnglish?: string;
    }
  ) => {
    if (!currentUser || !isAdmin) {
      throw new Error('Unauthorized');
    }
    const now = new Date().toISOString();

    try {
      const updated = await updateAppConfigTransaction((current) => {
        const nextHolidays = current.holidays.map((h) => {
          if (h.id !== id) return h;
          return {
            ...h,
            name: data.name.trim(),
            khasiName: data.khasiName?.trim() || data.name.trim(),
            day: Number(data.day),
            month: Number(data.month),
            year: Number(data.year),
            isFixed: Number(data.year) === 0,
            type: data.type,
            description: data.description?.trim() || '',
            wishKhasi: data.wishKhasi?.trim() || '',
            wishEnglish: data.wishEnglish?.trim() || '',
            updatedAt: now,
          };
        });
        return { holidays: mergeAndSortHolidays(nextHolidays) };
      });
      applyAppConfig(updated, pendingSubmissions);
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.UPDATE, 'appConfig/main');
      throw err;
    }
  };

  const deleteHoliday = async (id: string) => {
    if (!currentUser || !isAdmin) {
      throw new Error('Unauthorized');
    }
    try {
      const updated = await updateAppConfigTransaction((current) => ({
        holidays: current.holidays.filter((h) => h.id !== id),
      }));
      applyAppConfig(updated, pendingSubmissions);
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.DELETE, 'appConfig/main');
      throw err;
    }
  };

  /**
   * Admin approves a pending submission:
   * 1. Transaction adds/replaces holiday by id in appConfig/main.holidays (status: 'active'), version+1
   * 2. Marks submission doc in all_holidays as 'active'
   */
  const approveHoliday = async (holidayId: string) => {
    if (!isAdmin || !currentUser?.email) {
      throw new Error('Only authorized admins can approve holidays.');
    }

    const notifs = holidayApprovalService.getNotifications();
    const notif = notifs.find((n) => n.id === holidayId || n.holidayId === holidayId);
    const targetHolidayId = notif ? notif.holidayId : holidayId;
    const now = new Date().toISOString();

    const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, targetHolidayId);
    const submissionSnap = await getDoc(docRef);
    const submissionData = submissionSnap.exists() ? submissionSnap.data() : null;
    const localMatch =
      pendingSubmissions.find((h) => h.id === targetHolidayId) ||
      allPaidHolidays.find((h) => h.id === targetHolidayId);

    const baseRecord: Record<string, unknown> = {
      ...(localMatch || {}),
      ...(submissionData || {}),
      id: targetHolidayId,
      source: 'all_holidays',
      status: 'active',
      updatedAt: now,
      approvedAt: now,
      approvedBy: currentUser.email,
    };

    // Clean undefined keys before Firestore transaction write
    Object.keys(baseRecord).forEach((k) => {
      if (baseRecord[k] === undefined) delete baseRecord[k];
    });

    const approvedRecord = baseRecord as AppConfigHolidayRecord;

    const updated = await updateAppConfigTransaction((current) => {
      const existsIdx = current.holidays.findIndex((h) => h.id === targetHolidayId);
      let nextHolidays: AppConfigHolidayRecord[];
      if (existsIdx >= 0) {
        nextHolidays = current.holidays.map((h) =>
          h.id === targetHolidayId ? { ...h, ...approvedRecord } : h
        );
      } else {
        nextHolidays = [approvedRecord, ...current.holidays];
      }
      return {
        holidays: mergeAndSortHolidays(nextHolidays),
        // Ensure approved holiday is not accidentally hidden by a stale delete key
        deletedHolidayKeys: current.deletedHolidayKeys.filter(
          (k) => k.trim().toLowerCase() !== targetHolidayId.toLowerCase()
        ),
      };
    });

    if (submissionSnap.exists()) {
      await setDoc(
        docRef,
        {
          status: 'active',
          updatedAt: now,
          approvedAt: now,
          approvedBy: currentUser.email,
        },
        { merge: true }
      );
    }

    await holidayApprovalService.approveHoliday(holidayId, currentUser.email, true);
    const remainingPending = pendingSubmissions.filter((p) => p.id !== targetHolidayId);
    setPendingSubmissions(remainingPending);
    applyAppConfig(updated, remainingPending);
    setPendingNotificationsCount(holidayApprovalService.getPendingCount());

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
      window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
    }
  };

  /**
   * Admin denies/rejects a submission:
   * 1. Removes from appConfig/main.holidays if present (version+1)
   * 2. Marks submission doc in all_holidays as 'denied'
   */
  const denyHoliday = async (holidayId: string, reason?: string) => {
    if (!isAdmin || !currentUser?.email) {
      throw new Error('Only authorized admins can deny holidays.');
    }

    const notifs = holidayApprovalService.getNotifications();
    const notif = notifs.find((n) => n.id === holidayId || n.holidayId === holidayId);
    const targetHolidayId = notif ? notif.holidayId : holidayId;
    const now = new Date().toISOString();
    const safeReason = reason?.trim() || 'Not approved as a public holiday';

    const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, targetHolidayId);
    const existsInConfig = rawConfigHolidays.some((h) => h.id === targetHolidayId);
    let updatedConfig: AppConfigMain | null = null;

    if (existsInConfig) {
      updatedConfig = await updateAppConfigTransaction((current) => ({
        holidays: current.holidays.filter((h) => h.id !== targetHolidayId),
      }));
    }

    try {
      await setDoc(
        docRef,
        {
          status: 'denied',
          updatedAt: now,
          deniedAt: now,
          deniedBy: currentUser.email,
          denialReason: safeReason,
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('Could not update Firestore denial:', err);
    }

    await holidayApprovalService.denyHoliday(holidayId, currentUser.email, reason, true);
    const remainingPending = pendingSubmissions.filter((p) => p.id !== targetHolidayId);
    setPendingSubmissions(remainingPending);

    if (updatedConfig) {
      applyAppConfig(updatedConfig, remainingPending);
    } else {
      setAllPaidHolidays((prev) =>
        prev.map((h) =>
          h.id === targetHolidayId || h.id === holidayId ? { ...h, status: 'denied' as const } : h
        )
      );
    }
    setPendingNotificationsCount(holidayApprovalService.getPendingCount());

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
    }
  };

  return {
    customHolidays: combinedHolidays,
    allPaidHolidays,
    deletedHolidayKeys,
    configVersion,
    reports,
    loading,
    error,
    currentUser,
    isAdmin,
    pendingNotificationsCount,
    loginWithGoogle,
    logout,
    addPaidHoliday,
    approveHoliday,
    denyHoliday,
    editPaidHolidayTitle,
    deleteHolidayDoc,
    restoreHolidayKey,
    adminDeletePaidHoliday,
    submitHolidayReport,
    addHoliday,
    updateHoliday,
    deleteHoliday,
    syncWithFirebase,
    lastSyncedTime,
    isSyncing,
  };
}
