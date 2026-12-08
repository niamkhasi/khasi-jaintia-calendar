import { useState, useEffect, useCallback } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  deleteDoc,
  query,
  getDocsFromServer
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { db, auth, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { Holiday, HolidayCategory, AllHolidayItem, HolidayReport } from '../types/calendar';
import { billingClient } from '../services/billingClient';
import { holidayApprovalService, NOTIFICATIONS_UPDATED_EVENT } from '../services/holidayApprovalService';
import { useOnlineStatus } from './useOnlineStatus';
import { FIXED_HOLIDAYS, ALL_2026_TEMPLATES, getFixedOverrideId, getHolidaysForYear } from '../data/khasiCalendarData';

export const ADMIN_EMAILS = ['muniphawa@gmail.com', 'niamkhasi@gmail.com'];
export const SUPPORT_PHONE = '+917005893341';
export const SUPPORT_EMAIL = 'muniphawa@gmail.com';

const ALL_HOLIDAYS_COLLECTION = 'all_holidays';
const CUSTOM_HOLIDAYS_COLLECTION = 'custom_holidays';
const DELETED_HOLIDAYS_COLLECTION = 'deleted_holidays';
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

function mergeServerAndPendingHolidays(serverList: AllHolidayItem[]): AllHolidayItem[] {
  const pending = readPendingPaidHolidays();
  if (pending.length === 0) return serverList;
  const serverIds = new Set(serverList.map((item) => item.id));
  const unsynced = pending.filter((item) => !serverIds.has(item.id));
  if (unsynced.length !== pending.length) {
    writePendingPaidHolidays(unsynced);
  }
  return [...unsynced, ...serverList];
}


export function useFirebaseHolidays() {
  const [customHolidays, setCustomHolidays] = useState<Holiday[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [allPaidHolidays, setAllPaidHolidays] = useState<AllHolidayItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_ALL_HOLIDAYS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [deletedHolidayKeys, setDeletedHolidayKeys] = useState<string[]>(() => {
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

  const isOnline = useOnlineStatus();

  // If offline or already cached in localStorage, show immediately without blocking
  const [loading, setLoading] = useState<boolean>(() => {
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
      const hasAll = !!localStorage.getItem(LOCAL_STORAGE_ALL_HOLIDAYS);
      const hasCustom = !!localStorage.getItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS);
      return !(hasAll || hasCustom);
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

  // Check admin status: muniphawa@gmail.com (and niamkhasi@gmail.com)
  const isAdmin = !!(
    currentUser?.email &&
    ADMIN_EMAILS.some(email => email.toLowerCase() === currentUser.email?.toLowerCase())
  );

  // Holiday Approval System notification count
  const [pendingNotificationsCount, setPendingNotificationsCount] = useState<number>(() => {
    return holidayApprovalService.getPendingCount();
  });

  useEffect(() => {
    const handleNotifs = () => {
      setPendingNotificationsCount(holidayApprovalService.getPendingCount());
    };
    const handleHolidays = () => {
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_ALL_HOLIDAYS);
        if (raw) {
          setAllPaidHolidays(JSON.parse(raw));
        }
        const rawCustom = localStorage.getItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS);
        if (rawCustom) {
          setCustomHolidays(JSON.parse(rawCustom));
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotifs);
    window.addEventListener('kj_holidays_updated', handleHolidays);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotifs);
      window.removeEventListener('kj_holidays_updated', handleHolidays);
    };
  }, []);

  // Flush any offline-created holidays to Firestore when online
  const flushPendingHolidays = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const pending = readPendingPaidHolidays();
    if (pending.length === 0) return;

    const remaining: AllHolidayItem[] = [];
    for (const item of pending) {
      try {
        await setDoc(doc(db, ALL_HOLIDAYS_COLLECTION, item.id), item);
      } catch {
        remaining.push(item);
      }
    }
    writePendingPaidHolidays(remaining);
  }, []);

  // 1. Listen to all_holidays collection ONLY when online; never overwrite localStorage with cache/errors
  useEffect(() => {
    // Sync approval service with initial localStorage data immediately
    try {
      const localData = localStorage.getItem(LOCAL_STORAGE_ALL_HOLIDAYS);
      if (localData) {
        const parsed = JSON.parse(localData);
        holidayApprovalService.syncWithHolidaysList(parsed);
        setPendingNotificationsCount(holidayApprovalService.getPendingCount());
      }
    } catch {
      // ignore
    }

    if (!isOnline) {
      setLoading(false);
      return;
    }

    flushPendingHolidays();

    const colRef = collection(db, ALL_HOLIDAYS_COLLECTION);
    const q = query(colRef);

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        // Only update localStorage when genuine server data arrives (never from empty offline cache)
        if (snapshot.metadata.fromCache) return;

        const serverList: AllHolidayItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: data.title,
            date: data.date,
            type: data.type || 'temp',
            category: data.category,
            userEmail: data.userEmail || '',
            userId: data.userId || '',
            createdAt: data.createdAt || '',
            status: data.status || 'active',
            expiryDate: data.expiryDate,
            orderId: data.orderId,
            wish: data.wish,
            wishKhasi: data.wishKhasi,
            wishEnglish: data.wishEnglish
          };
        });

        const mergedList = mergeServerAndPendingHolidays(serverList);
        setAllPaidHolidays(mergedList);
        holidayApprovalService.syncWithHolidaysList(mergedList);
        setPendingNotificationsCount(holidayApprovalService.getPendingCount());
        const timestamp = new Date().toISOString();
        try {
          localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(mergedList));
          localStorage.setItem(LOCAL_STORAGE_LAST_SYNCED, timestamp);
          setLastSyncedTime(timestamp);
        } catch {
          // ignore
        }
        setLoading(false);
      },
      (err) => {
        console.warn('Offline or error reading all_holidays (preserving localStorage cache):', err);
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isOnline, flushPendingHolidays]);

  // 2. Listen to custom_holidays collection ONLY when online; never overwrite localStorage with cache/errors
  useEffect(() => {
    if (!isOnline) return;

    const colRef = collection(db, CUSTOM_HOLIDAYS_COLLECTION);

    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        if (snapshot.metadata.fromCache) return;

        const list: Holiday[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name,
            khasiName: data.khasiName || data.name,
            day: Number(data.day),
            month: Number(data.month),
            year: Number(data.year || 0),
            isFixed: data.year === 0 || data.isFixed === true,
            type: data.type || 'cultural',
            description: data.description || '',
            wishKhasi: data.wishKhasi || '',
            wishEnglish: data.wishEnglish || '',
          };
        });
        setCustomHolidays(list);
        const timestamp = new Date().toISOString();
        try {
          localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(list));
          localStorage.setItem(LOCAL_STORAGE_LAST_SYNCED, timestamp);
          setLastSyncedTime(timestamp);
        } catch {
          // ignore
        }
      },
      (err) => {
        console.warn('Error fetching custom_holidays (preserving localStorage cache):', err);
      }
    );

    return () => unsubscribe();
  }, [isOnline]);

  // Active sync function: downloads fresh server collections when online and updates localStorage
  const syncWithFirebase = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }
    setIsSyncing(true);
    try {
      await flushPendingHolidays();

      const allRef = collection(db, ALL_HOLIDAYS_COLLECTION);
      const customRef = collection(db, CUSTOM_HOLIDAYS_COLLECTION);
      const delRef = collection(db, DELETED_HOLIDAYS_COLLECTION);

      const [allSnap, customSnap, delSnap] = await Promise.all([
        getDocsFromServer(allRef).catch(() => null),
        getDocsFromServer(customRef).catch(() => null),
        getDocsFromServer(delRef).catch(() => null)
      ]);

      if (allSnap && !allSnap.metadata.fromCache) {
        const serverList: AllHolidayItem[] = allSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: data.title,
            date: data.date,
            type: data.type || 'temp',
            category: data.category,
            userEmail: data.userEmail || '',
            userId: data.userId || '',
            createdAt: data.createdAt || '',
            status: data.status || 'active',
            expiryDate: data.expiryDate,
            orderId: data.orderId,
            wish: data.wish,
            wishKhasi: data.wishKhasi,
            wishEnglish: data.wishEnglish
          };
        });
        const mergedList = mergeServerAndPendingHolidays(serverList);
        setAllPaidHolidays(mergedList);
        holidayApprovalService.syncWithHolidaysList(mergedList);
        setPendingNotificationsCount(holidayApprovalService.getPendingCount());
        try {
          localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(mergedList));
        } catch {}
      }

      if (customSnap && !customSnap.metadata.fromCache) {
        const list: Holiday[] = customSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name,
            khasiName: data.khasiName || data.name,
            day: Number(data.day),
            month: Number(data.month),
            year: Number(data.year || 0),
            isFixed: data.year === 0 || data.isFixed === true,
            type: data.type || 'cultural',
            description: data.description || '',
            wishKhasi: data.wishKhasi || '',
            wishEnglish: data.wishEnglish || '',
          };
        });
        setCustomHolidays(list);
        try {
          localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(list));
        } catch {}
      }

      if (delSnap && !delSnap.metadata.fromCache) {
        const keys: string[] = [];
        delSnap.docs.forEach((d) => {
          keys.push(d.id);
          const data = d.data();
          if (data.holidayId) keys.push(data.holidayId);
          if (data.holidayName) keys.push(String(data.holidayName).toLowerCase());
        });
        const unique = Array.from(new Set(keys.filter(Boolean)));
        setDeletedHolidayKeys(unique);
        try {
          localStorage.setItem(LOCAL_STORAGE_DELETED_HOLIDAYS, JSON.stringify(unique));
        } catch {}
      }

      if (allSnap || customSnap || delSnap) {
        const timestamp = new Date().toISOString();
        try {
          localStorage.setItem(LOCAL_STORAGE_LAST_SYNCED, timestamp);
          setLastSyncedTime(timestamp);
        } catch {}

        window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp } }));
      }
    } catch (e) {
      console.warn('Sync with Firebase encountered an issue (local cache preserved):', e);
    } finally {
      setIsSyncing(false);
    }
  }, [flushPendingHolidays]);

  // Auto-sync whenever internet comes back online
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


  // 3. Listen to deleted_holidays collection ONLY when online
  useEffect(() => {
    if (!isOnline) return;

    const colRef = collection(db, DELETED_HOLIDAYS_COLLECTION);
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        if (snapshot.metadata.fromCache) return;

        const keys: string[] = [];
        snapshot.docs.forEach((d) => {
          keys.push(d.id);
          const data = d.data();
          if (data.holidayId) keys.push(data.holidayId);
          if (data.holidayName) keys.push(String(data.holidayName).toLowerCase());
        });
        const unique = Array.from(new Set(keys.filter(Boolean)));
        setDeletedHolidayKeys(unique);
        try {
          localStorage.setItem(LOCAL_STORAGE_DELETED_HOLIDAYS, JSON.stringify(unique));
        } catch {
          // ignore
        }
      },
      (err) => {
        console.warn('Error fetching deleted_holidays (preserving local cache):', err);
      }
    );
    return () => unsubscribe();
  }, [isOnline]);

  // 4. Listen to reports if admin and online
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
          ...(d.data() as Omit<HolidayReport, 'id'>)
        }));
        setReports(list);
      },
      (err) => {
        console.warn('Error fetching reports:', err);
      }
    );
    return () => unsubscribe();
  }, [isAdmin, isOnline]);

  // Convert all_holidays items into Holiday objects for the calendar & holidays list:
  // - Strictly show ONLY admin-approved / active holidays (pending user submissions wait for admin approval)
  // - For 'temp' holidays: year is set specifically to chosen year 'y' (shows ONLY in that chosen year)
  // - For 'perm' holidays: year is 0 (repeats every year from 2025 to 2100)
  const activePaidHolidaysAsCalendarHolidays: Holiday[] = allPaidHolidays
    .filter((item) => item.status === 'active' || item.status === 'approved')
    .map((item) => {
      // Date is in YYYY-MM-DD format
      let y = 0, m = 0, d = 1;
      if (item.date && item.date.includes('-')) {
        const parts = item.date.split('-');
        y = parseInt(parts[0], 10) || 0;
        m = (parseInt(parts[1], 10) || 1) - 1; // 0-indexed month
        d = parseInt(parts[2], 10) || 1;
      }

      const isTemp = item.type === 'temp';
      const isSoulDay = item.title.toLowerCase().includes('soul');
      const isAdminHoliday = Boolean(
        item.userEmail && ADMIN_EMAILS.some(a => a.toLowerCase() === item.userEmail.toLowerCase())
      );
      const validCategories: HolidayCategory[] = ['cultural', 'state', 'religious', 'national', 'international'];
      const chosenCategory = item.category && validCategories.includes(item.category)
        ? item.category
        : undefined;

      return {
        id: item.id,
        name: isSoulDay ? "All Souls' Day" : item.title,
        khasiName: isSoulDay ? "Ka Sngi ki Mynsiem Ba La Iap (All Souls' Day)" : item.title,
        day: d,
        month: m,
        // If permanent: year is 0 (repeats every year from 2025 to 2100)
        // If temporary: year is the chosen year 'y' (shows ONLY in that chosen year)
        year: isSoulDay ? 0 : (isTemp ? y : 0),
        isFixed: isSoulDay || !isTemp,
        type: isSoulDay ? 'religious' : (chosenCategory || (isAdminHoliday ? 'cultural' : 'user_paid')),
        badge: isSoulDay ? undefined : (isTemp ? '1Y' : '∞'),
        description: isSoulDay
          ? "Ka Sngi Kynmaw ia ki Ba la Iap (All Souls' Day) is observed across Meghalaya to remember, honor, and pray for departed souls and loved ones, visiting cemeteries and lighting candles."
          : (isTemp ? `Temporary Holiday (Appears in ${y} only)` : `Permanent Holiday (Repeats every year)`),
        userEmail: (isSoulDay || isAdminHoliday) ? undefined : item.userEmail,
        userId: item.userId,
        createdAt: item.createdAt,
        isUserPaid: !(isSoulDay || isAdminHoliday),
        expiryDate: item.expiryDate,
        wishKhasi: isSoulDay 
          ? "Ka jingduwai bad jingkynmaw ieit ia baroh ki mynsiem kiba la dep leit noh ha kane ka Sngi All Souls!" 
          : (item.wishKhasi || item.wish || `Khublei ${item.title} ba suk ba kmen ia phi baroh!`),
        wishEnglish: isSoulDay 
          ? "May the cherished memories and peaceful prayers for our departed loved ones bring eternal comfort, hope, and solace on All Souls' Day." 
          : (item.wishEnglish
              ? item.wishEnglish
              : (item.wishKhasi || item.wish)
                ? undefined
                : `Wishing you and your family a peaceful, joyous, and blessed ${item.title}!`)
      };
    });

  // Combine custom admin holidays and active paid holidays, omitting any deleted ones
  const combinedHolidays: Holiday[] = [
    ...customHolidays,
    ...activePaidHolidaysAsCalendarHolidays
  ].filter(h => {
    const lowerName = h.name.trim().toLowerCase();
    const lowerId = h.id.trim().toLowerCase();
    return !deletedHolidayKeys.some(k => {
      const lowerKey = k.trim().toLowerCase();
      return lowerKey === lowerId || lowerKey === lowerName;
    });
  });

  const loginWithGoogle = async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      return res.user;
    } catch (err: unknown) {
      console.error('Google Sign In failed:', err);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err: unknown) {
      console.error('Sign Out failed:', err);
    }
  };

  /**
   * Save holiday to Firestore collection "all_holidays"
   * Fields: title, date, type(temp/perm), userEmail, createdAt, status="active", expiryDate (for temp: date+1year)
   * If user is admin (muniphawa@gmail.com / niamkhasi@gmail.com), free lifetime addition without slot deduction!
   */
  const addPaidHoliday = async (params: {
    title: string;
    date: string; // YYYY-MM-DD
    type: 'temp' | 'perm';
    category?: HolidayCategory;
    orderId?: string;
    wish?: string;
    wishKhasi?: string;
    wishEnglish?: string;
  }) => {
    const userEmail = currentUser?.email || 'user@khasicalendar.org';
    const userId = currentUser?.uid || 'guest-user';
    const userName = currentUser?.displayName || userEmail.split('@')[0];

    const { title, date, type, category, orderId, wish, wishKhasi, wishEnglish } = params;
    if (!title.trim() || !date) {
      throw new Error('Please enter a valid title and date.');
    }

    // Admins have lifetime free addition without slot requirements or deduction
    let slotDeducted = false;
    if (!isAdmin && currentUser) {
      slotDeducted = billingClient.decrementSlot(type);
    }

    // Calculate expiryDate: for temp = date + 1 year, for perm = forever
    let expiryDate = 'forever';
    if (type === 'temp') {
      const [y, m, d] = date.split('-');
      const expiryYear = parseInt(y, 10) + 1;
      expiryDate = `${expiryYear}-${m}-${d}`;
    }

    const docId = `hol-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, docId);

    const trimmedWish = wish?.trim() || '';
    const trimmedWishKhasi = wishKhasi?.trim() || trimmedWish;
    const trimmedWishEnglish = wishEnglish?.trim() || '';

    // Admin additions go live immediately; user submissions wait for admin approval
    const initialStatus = isAdmin ? 'active' : 'pending';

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
      createdAt: new Date().toISOString(),
      status: initialStatus,
      expiryDate,
      orderId: orderId || (isAdmin ? 'ADMIN-FREE-LIFETIME' : billingClient.getLastOrderId()),
      ...(trimmedWish ? { wish: trimmedWish } : {}),
      ...(trimmedWishKhasi ? { wishKhasi: trimmedWishKhasi } : {}),
      ...(trimmedWishEnglish ? { wishEnglish: trimmedWishEnglish } : {})
    };

    // 1. Instantly update local state cache and localStorage so Calendar & Holidays list auto-update with ZERO delay
    setAllPaidHolidays(prev => {
      const updatedList = [newRecord, ...prev.filter(h => h.id !== docId)];
      try {
        localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(updatedList));
      } catch {}
      return updatedList;
    });

    // 2. Dispatch events for real-time listeners across modals
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
      window.dispatchEvent(new CustomEvent('kj_holidays_synced'));
    }

    // 3. Create admin notification if normal user
    if (!isAdmin) {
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
        submittedAt: newRecord.createdAt
      });
      setPendingNotificationsCount(holidayApprovalService.getPendingCount());
    }

    // 4. Save to Firestore if connected (otherwise queue locally so it syncs when back online)
    if (typeof navigator === 'undefined' || navigator.onLine) {
      try {
        await setDoc(docRef, newRecord);
      } catch (err: unknown) {
        console.warn('Firestore setDoc deferred (queued locally in localStorage):', err);
        const pending = readPendingPaidHolidays();
        writePendingPaidHolidays([newRecord, ...pending.filter(p => p.id !== docId)]);
      }
    } else {
      const pending = readPendingPaidHolidays();
      writePendingPaidHolidays([newRecord, ...pending.filter(p => p.id !== docId)]);
    }

    return newRecord;
  };

  /**
   * Edit holiday title & wishing box:
   * - Users who added the holiday can edit ONLY within 7 days of creation; after 7 days it auto-locks as a normal holiday.
   * - Admins (muniphawa@gmail.com and niamkhasi@gmail.com) can edit ANY holiday (user-added, custom, or built-in) anytime.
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

    // 1. Check if holiday is in all_holidays collection
    const item = allPaidHolidays.find(h => h.id === holidayId);
    if (item) {
      const isOwner = (item.userId && item.userId === currentUser.uid) ||
                      (item.userEmail && item.userEmail.toLowerCase() === currentUser.email.toLowerCase());

      if (!isAdmin && !isOwner) {
        throw new Error('Unauthorized: You can only edit holidays created by your account.');
      }

      // Strict 7-day edit window for non-admin creators
      if (!isAdmin) {
        const createdTime = item.createdAt ? new Date(item.createdAt).getTime() : 0;
        const isValidCreatedTime = createdTime > 0 && !isNaN(createdTime);
        const elapsed = Date.now() - createdTime;
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        if (!isValidCreatedTime || elapsed > sevenDaysMs) {
          throw new Error('The 7-day edit window has expired. This holiday is now locked as a normal holiday and only an Admin can edit it.');
        }
      }

      const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, holidayId);
      try {
        const updateData: Record<string, string> = {
          title: trimmedTitle.slice(0, 120),
          updatedAt: now
        };
        if (trimmedWish !== undefined) {
          updateData.wish = trimmedWish;
          updateData.wishKhasi = trimmedWish;
          updateData.wishEnglish = '';
        }

        await setDoc(docRef, updateData, { merge: true });

        const updatedList = allPaidHolidays.map(h => h.id === holidayId ? {
          ...h,
          title: trimmedTitle.slice(0, 120),
          ...(trimmedWish !== undefined ? { wish: trimmedWish, wishKhasi: trimmedWish, wishEnglish: '' } : {})
        } : h);
        setAllPaidHolidays(updatedList);
        try {
          localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(updatedList));
        } catch {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
          window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
        }
        return;
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.UPDATE, `${ALL_HOLIDAYS_COLLECTION}/${holidayId}`);
        throw err;
      }
    }

    // 2. Check if holiday is in custom_holidays collection (Admin only)
    const customItem = customHolidays.find(h => h.id === holidayId);
    if (customItem) {
      if (!isAdmin) {
        throw new Error('Unauthorized: Only administrators can edit this holiday.');
      }

      const safeTitle = trimmedTitle.slice(0, 100);
      const nextKhasiName = customItem.khasiName && customItem.khasiName !== customItem.name
        ? customItem.khasiName.slice(0, 100)
        : safeTitle;

      const docRef = doc(db, CUSTOM_HOLIDAYS_COLLECTION, holidayId);
      try {
        const updateData: Record<string, unknown> = {
          name: safeTitle,
          khasiName: nextKhasiName,
          updatedAt: now
        };
        if (trimmedWish !== undefined) {
          updateData.wishKhasi = trimmedWish;
          updateData.wishEnglish = '';
        }

        await setDoc(docRef, updateData, { merge: true });

        const updatedCustom = customHolidays.map(h => h.id === holidayId ? {
          ...h,
          name: safeTitle,
          khasiName: nextKhasiName,
          ...(trimmedWish !== undefined ? { wishKhasi: trimmedWish, wishEnglish: '' } : {})
        } : h);
        setCustomHolidays(updatedCustom);
        try {
          localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(updatedCustom));
        } catch {}
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
          window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
        }
        return;
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.UPDATE, `${CUSTOM_HOLIDAYS_COLLECTION}/${holidayId}`);
        throw err;
      }
    }

    // 3. Built-in calendar holiday override (Admin only) -> persist in custom_holidays so all users sync & save offline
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
          wishEnglish: tmpl.wishEnglish
        };
        overrideId = `override-${holidayId}`;
        overrideYear = 2026;
      }
    } else if (holidayId.startsWith('dyn-')) {
      const yearMatch = holidayId.match(/-(\d{4})$/);
      const targetYear = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
      const found = getHolidaysForYear(targetYear, [], []).find(h => h.id === holidayId);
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
    const nextKhasiName = resolvedOrig.khasiName && resolvedOrig.khasiName !== resolvedOrig.name
      ? resolvedOrig.khasiName.slice(0, 100)
      : safeTitle;
    const nextType: HolidayCategory = resolvedOrig.type === 'user_paid' ? 'cultural' : resolvedOrig.type;
    const nextWishKhasi = trimmedWish !== undefined ? trimmedWish : (resolvedOrig.wishKhasi || '').slice(0, 300);
    const nextWishEnglish = trimmedWish !== undefined ? '' : (resolvedOrig.wishEnglish || '').slice(0, 300);

    const payload = {
      name: safeTitle,
      khasiName: nextKhasiName,
      day: Math.trunc(Number(resolvedOrig.day)),
      month: Math.trunc(Number(resolvedOrig.month)),
      year: Math.trunc(Number(overrideYear)),
      type: nextType,
      description: (resolvedOrig.description || '').slice(0, 500),
      wishKhasi: nextWishKhasi,
      wishEnglish: nextWishEnglish,
      createdBy: currentUser.uid,
      creatorEmail: currentUser.email,
      createdAt: now,
      updatedAt: now
    };

    const docRef = doc(db, CUSTOM_HOLIDAYS_COLLECTION, overrideId);
    try {
      await setDoc(docRef, payload);

      const newOverrideHoliday: Holiday = {
        id: overrideId,
        name: payload.name,
        khasiName: payload.khasiName,
        day: payload.day,
        month: payload.month,
        year: payload.year,
        isFixed: payload.year === 0,
        type: payload.type,
        description: payload.description,
        wishKhasi: payload.wishKhasi,
        wishEnglish: payload.wishEnglish
      };

      const updatedCustom = [
        newOverrideHoliday,
        ...customHolidays.filter(h => h.id !== overrideId)
      ];
      setCustomHolidays(updatedCustom);
      try {
        localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(updatedCustom));
      } catch {}
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
        window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
      }
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.CREATE, `${CUSTOM_HOLIDAYS_COLLECTION}/${overrideId}`);
      throw err;
    }
  };

  /**
   * Delete Holiday:
   * Strictly Admin Only (muniphawa@gmail.com & niamkhasi@gmail.com) can delete ANY holiday at any time.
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
    const isUserAdmin = ADMIN_EMAILS.some(e => e.toLowerCase() === lowerUserEmail);

    if (!isUserAdmin) {
      throw new Error('Unauthorized: Only administrators can delete public holidays.');
    }

    const paidItem = allPaidHolidays.find(h => h.id === holidayId);
    const customItem = customHolidays.find(h => h.id === holidayId);
    const targetName = holidayName || paidItem?.title || customItem?.name || '';

    // If deleting from all_holidays collection
    if (paidItem) {
      const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, holidayId);
      try {
        await deleteDoc(docRef);
        const updated = allPaidHolidays.filter(h => h.id !== holidayId);
        setAllPaidHolidays(updated);
        localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(updated));
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.DELETE, `${ALL_HOLIDAYS_COLLECTION}/${holidayId}`);
        throw err;
      }
    }

    // If deleting from custom_holidays collection
    if (customItem) {
      const docRef = doc(db, CUSTOM_HOLIDAYS_COLLECTION, holidayId);
      try {
        await deleteDoc(docRef);
        setCustomHolidays(prev => {
          const updated = prev.filter(h => h.id !== holidayId);
          try {
            localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(updated));
          } catch {}
          return updated;
        });
      } catch (err: unknown) {
        handleFirestoreError(err, OperationType.DELETE, `${CUSTOM_HOLIDAYS_COLLECTION}/${holidayId}`);
        throw err;
      }
    }

    // ALWAYS persist to deleted_holidays so built-in templates, festivals, or user holidays disappear permanently for all users
    const safeId = holidayId.replace(/[^a-zA-Z0-9_\-]/g, '_');
    const delRef = doc(db, DELETED_HOLIDAYS_COLLECTION, safeId);
    try {
      await setDoc(delRef, {
        holidayId,
        holidayName: targetName,
        deletedBy: lowerUserEmail,
        deletedAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn('Could not record to deleted_holidays:', err);
    }

    // Add to local state immediately so UI updates instantly
    const updatedKeys = Array.from(new Set([
      ...deletedHolidayKeys,
      holidayId,
      safeId,
      targetName.toLowerCase()
    ].filter(Boolean)));
    setDeletedHolidayKeys(updatedKeys);
    try {
      localStorage.setItem(LOCAL_STORAGE_DELETED_HOLIDAYS, JSON.stringify(updatedKeys));
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
    }
  };

  /**
   * Admin Delete Power alias:
   */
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
      status: 'pending'
    };

    try {
      await setDoc(docRef, payload);
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.CREATE, `${REPORTS_COLLECTION}/${reportId}`);
      throw err;
    }
  };

  // Legacy custom holiday methods (for admin)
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
      throw new Error(`Unauthorized: Only administrator can publish public festivals.`);
    }
    const docId = `hol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const docRef = doc(db, CUSTOM_HOLIDAYS_COLLECTION, docId);
    const payload = {
      name: data.name.trim(),
      khasiName: data.khasiName?.trim() || data.name.trim(),
      day: Number(data.day),
      month: Number(data.month),
      year: Number(data.year),
      type: data.type,
      description: data.description?.trim() || '',
      wishKhasi: data.wishKhasi?.trim() || '',
      wishEnglish: data.wishEnglish?.trim() || '',
      createdBy: currentUser.uid,
      creatorEmail: currentUser.email || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const localHoliday: Holiday = {
      id: docId,
      name: payload.name,
      khasiName: payload.khasiName,
      day: payload.day,
      month: payload.month,
      year: payload.year,
      isFixed: payload.year === 0,
      type: payload.type,
      description: payload.description,
      wishKhasi: payload.wishKhasi,
      wishEnglish: payload.wishEnglish
    };
    setCustomHolidays(prev => {
      const updated = [localHoliday, ...prev.filter(h => h.id !== docId)];
      try {
        localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await setDoc(docRef, payload);
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.CREATE, `${CUSTOM_HOLIDAYS_COLLECTION}/${docId}`);
      throw err;
    }
  };

  const updateHoliday = async (id: string, data: {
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
      throw new Error('Unauthorized');
    }
    const docRef = doc(db, CUSTOM_HOLIDAYS_COLLECTION, id);
    const payload = {
      name: data.name.trim(),
      khasiName: data.khasiName?.trim() || data.name.trim(),
      day: Number(data.day),
      month: Number(data.month),
      year: Number(data.year),
      type: data.type,
      description: data.description?.trim() || '',
      wishKhasi: data.wishKhasi?.trim() || '',
      wishEnglish: data.wishEnglish?.trim() || '',
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(docRef, payload, { merge: true });
      setCustomHolidays(prev => {
        const updated = prev.map(h => h.id === id ? {
          ...h,
          name: payload.name,
          khasiName: payload.khasiName,
          day: payload.day,
          month: payload.month,
          year: payload.year,
          isFixed: payload.year === 0,
          type: payload.type,
          description: payload.description,
          wishKhasi: payload.wishKhasi,
          wishEnglish: payload.wishEnglish
        } : h);
        try {
          localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.UPDATE, `${CUSTOM_HOLIDAYS_COLLECTION}/${id}`);
      throw err;
    }
  };

  const deleteHoliday = async (id: string) => {
    if (!currentUser || !isAdmin) {
      throw new Error('Unauthorized');
    }
    const docRef = doc(db, CUSTOM_HOLIDAYS_COLLECTION, id);
    try {
      await deleteDoc(docRef);
      setCustomHolidays(prev => {
        const updated = prev.filter(h => h.id !== id);
        try {
          localStorage.setItem(LOCAL_STORAGE_CUSTOM_HOLIDAYS, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    } catch (err: unknown) {
      handleFirestoreError(err, OperationType.DELETE, `${CUSTOM_HOLIDAYS_COLLECTION}/${id}`);
      throw err;
    }
  };

  /**
   * Admin approves a holiday: changes status to 'active', makes it live on calendar, updates notifications
   */
  const approveHoliday = async (holidayId: string) => {
    if (!isAdmin || !currentUser?.email) {
      throw new Error('Only authorized admins can approve holidays.');
    }

    const notifs = holidayApprovalService.getNotifications();
    const notif = notifs.find(n => n.id === holidayId || n.holidayId === holidayId);
    const targetHolidayId = notif ? notif.holidayId : holidayId;
    const now = new Date().toISOString();

    await holidayApprovalService.approveHoliday(holidayId, currentUser.email);

    // Write directly to Firestore with setDoc merge
    try {
      const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, targetHolidayId);
      await setDoc(docRef, {
        status: 'active',
        updatedAt: now,
        approvedAt: now,
        approvedBy: currentUser.email
      }, { merge: true });
    } catch (err) {
      console.warn('Could not update Firestore approval, saved locally:', err);
    }

    setAllPaidHolidays(prev => {
      const updated = prev.map(h => {
        const isMatch = h.id === targetHolidayId || h.id === holidayId ||
          (notif && h.title.trim().toLowerCase() === notif.holidayTitle.trim().toLowerCase() && h.date === notif.date);
        return isMatch ? { ...h, status: 'active' as const } : h;
      });
      try {
        localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    setPendingNotificationsCount(holidayApprovalService.getPendingCount());

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
      window.dispatchEvent(new CustomEvent('kj_holidays_synced', { detail: { timestamp: now } }));
    }
  };

  /**
   * Admin denies a holiday: changes status to 'denied', keeps it hidden, records reason
   */
  const denyHoliday = async (holidayId: string, reason?: string) => {
    if (!isAdmin || !currentUser?.email) {
      throw new Error('Only authorized admins can deny holidays.');
    }

    const notifs = holidayApprovalService.getNotifications();
    const notif = notifs.find(n => n.id === holidayId || n.holidayId === holidayId);
    const targetHolidayId = notif ? notif.holidayId : holidayId;
    const now = new Date().toISOString();

    await holidayApprovalService.denyHoliday(holidayId, currentUser.email, reason);

    try {
      const docRef = doc(db, ALL_HOLIDAYS_COLLECTION, targetHolidayId);
      await setDoc(docRef, {
        status: 'denied',
        updatedAt: now,
        deniedAt: now,
        deniedBy: currentUser.email,
        denialReason: reason?.trim() || 'Not approved as a public holiday'
      }, { merge: true });
    } catch (err) {
      console.warn('Could not update Firestore denial, saved locally:', err);
    }

    setAllPaidHolidays(prev => {
      const updated = prev.map(h => {
        const isMatch = h.id === targetHolidayId || h.id === holidayId ||
          (notif && h.title.trim().toLowerCase() === notif.holidayTitle.trim().toLowerCase() && h.date === notif.date);
        return isMatch ? { ...h, status: 'denied' as const } : h;
      });
      try {
        localStorage.setItem(LOCAL_STORAGE_ALL_HOLIDAYS, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    setPendingNotificationsCount(holidayApprovalService.getPendingCount());

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kj_holidays_updated'));
    }
  };

  return {
    customHolidays: combinedHolidays, // returns all active holidays including paid ones with 1Y and ∞ badges
    allPaidHolidays,
    deletedHolidayKeys,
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
    adminDeletePaidHoliday,
    submitHolidayReport,
    addHoliday,
    updateHoliday,
    deleteHoliday,
    syncWithFirebase,
    lastSyncedTime,
    isSyncing
  };
}
