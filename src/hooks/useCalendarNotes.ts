import { useState, useEffect, useMemo, useCallback } from 'react';
import { DayNote, Holiday } from '../types/calendar';
import {
  syncPrivateMarksToDeviceStorage,
  checkAndTriggerDuePrivateNotifications,
  scheduleTriggerNotificationsIfSupported,
  NotificationContent,
} from '../services/privateNotificationService';

const STORAGE_KEY = 'kj_calendar_notes_v1';

function buildPrivateHolidayFromNote(note: DayNote): Holiday | null {
  if (!note.dateKey || !note.dateKey.includes('-')) return null;
  const parts = note.dateKey.split('-');
  const month = (parseInt(parts[1], 10) || 1) - 1;
  const day = parseInt(parts[2], 10) || 1;
  const cat = note.category || 'general';
  const isNotifyOn = Boolean(note.notify);

  const emoji =
    cat === 'birthday'
      ? '🎂'
      : cat === 'anniversary'
      ? '🎉'
      : cat === 'shopping'
      ? '🛒'
      : '🔒';

  const catLabel =
    cat === 'birthday'
      ? 'Private Birthday (This Phone Only)'
      : cat === 'anniversary'
      ? 'Private Anniversary (This Phone Only)'
      : cat === 'shopping'
      ? 'Private Reminder (This Phone Only)'
      : 'Private Holiday Mark (This Phone Only)';

  const wishKhasi =
    cat === 'birthday'
      ? `Khublei Sngi Kha ba kmen! Happy Birthday ${note.text}!`
      : cat === 'anniversary'
      ? `Khublei Sngi Kynmaw Burom ba suk ba kmen! Happy Anniversary ${note.text}!`
      : cat === 'shopping'
      ? `Jingkynmaw shimet ha kane ka sngi: ${note.text}`
      : `Khublei ba suk ba kmen ha kane ka sngi: ${note.text}!`;

  const wishEnglish =
    cat === 'birthday'
      ? `Happy Birthday! Wishing a joyful, healthy, and blessed ${note.text}!`
      : cat === 'anniversary'
      ? `Happy Anniversary! Wishing lasting love, joy, and blessings for ${note.text}!`
      : cat === 'shopping'
      ? `Your private phone reminder: ${note.text}`
      : `Your private holiday mark on this device: ${note.text}`;

  return {
    id: `private-${note.id}`,
    privateNoteId: note.id,
    isPrivateDeviceOnly: true,
    privateCategory: cat,
    privateNotify: isNotifyOn,
    name: `${emoji} ${note.text}`,
    khasiName: catLabel,
    day,
    month,
    year: 0, // Repeats every year on this device only
    isFixed: true,
    type: 'cultural',
    description: `${catLabel} • Repeats every year on your phone only.${isNotifyOn ? ' 🔔 6:00 AM yearly alert ON.' : ' 🔕 Alert OFF.'}`,
    wishKhasi,
    wishEnglish,
    createdAt: note.createdAt,
  };
}

export function useCalendarNotes(
  onInAppPrivateNotification?: (content: NotificationContent, note: DayNote) => void
) {
  const [notes, setNotes] = useState<Record<string, DayNote[]>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return {};
  });

  const saveToStorage = useCallback((updated: Record<string, DayNote[]>) => {
    setNotes(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // storage quota or error
    }
  }, []);

  const addNote = useCallback(
    (
      dateKey: string,
      text: string,
      category: DayNote['category'] = 'general',
      notify: boolean = true
    ) => {
      if (!text.trim()) return;
      const newNote: DayNote = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        dateKey,
        text: text.trim(),
        category,
        notify,
        createdAt: new Date().toISOString(),
      };

      setNotes((prev) => {
        const currentList = prev[dateKey] || [];
        const updated = {
          ...prev,
          [dateKey]: [...currentList, newNote],
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    },
    []
  );

  const deleteNote = useCallback(
    (_dateKey: string, noteId: string) => {
      setNotes((prev) => {
        const updated: Record<string, DayNote[]> = {};
        for (const [k, list] of Object.entries(prev)) {
          const filtered = list.filter((n) => n.id !== noteId);
          if (filtered.length > 0) {
            updated[k] = filtered;
          }
        }
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    },
    []
  );

  const toggleNoteNotification = useCallback((noteId: string, notify: boolean) => {
    setNotes((prev) => {
      const updated: Record<string, DayNote[]> = {};
      for (const [k, list] of Object.entries(prev)) {
        updated[k] = list.map((n) => (n.id === noteId ? { ...n, notify } : n));
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  // Flat list of all private marks stored on this device
  const allPrivateNotes = useMemo<DayNote[]>(() => {
    const result: DayNote[] = [];
    for (const list of Object.values(notes)) {
      if (Array.isArray(list)) {
        result.push(...list);
      }
    }
    return result;
  }, [notes]);

  // Match by MM-DD so every private mark recurs every year on this device only
  const getNotesForDate = useCallback(
    (dateKey: string): DayNote[] => {
      if (!dateKey || dateKey.length < 10) return [];
      const targetMmDd = dateKey.slice(5); // MM-DD
      const matched: DayNote[] = [];
      for (const list of Object.values(notes)) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          if (item.dateKey && item.dateKey.slice(5) === targetMmDd) {
            matched.push(item);
          }
        }
      }
      return matched;
    },
    [notes]
  );

  const hasNotes = useCallback(
    (dateKey: string): boolean => {
      return getNotesForDate(dateKey).length > 0;
    },
    [getNotesForDate]
  );

  // Convert all private marks on this phone into real-looking Holiday objects (device-only)
  const privateMarksAsHolidays = useMemo<Holiday[]>(() => {
    const holidays: Holiday[] = [];
    for (const note of allPrivateNotes) {
      const h = buildPrivateHolidayFromNote(note);
      if (h) holidays.push(h);
    }
    return holidays;
  }, [allPrivateNotes]);

  // Sync to local IndexedDB, schedule triggers, and monitor 6:00 AM yearly alerts
  useEffect(() => {
    syncPrivateMarksToDeviceStorage(allPrivateNotes);
    scheduleTriggerNotificationsIfSupported(allPrivateNotes);
    checkAndTriggerDuePrivateNotifications(allPrivateNotes, onInAppPrivateNotification);

    // Check periodically every 30 seconds while app is open
    const interval = setInterval(() => {
      checkAndTriggerDuePrivateNotifications(allPrivateNotes, onInAppPrivateNotification);
    }, 30000);

    // Exact timer to next 6:00:00 AM
    const now = new Date();
    let nextSixAm = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 6, 0, 1, 0);
    if (now.getTime() >= nextSixAm.getTime()) {
      nextSixAm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 6, 0, 1, 0);
    }
    const msUntilSixAm = Math.min(nextSixAm.getTime() - now.getTime(), 24 * 60 * 60 * 1000);
    const sixAmTimeout = setTimeout(() => {
      checkAndTriggerDuePrivateNotifications(allPrivateNotes, onInAppPrivateNotification);
    }, msUntilSixAm);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkAndTriggerDuePrivateNotifications(allPrivateNotes, onInAppPrivateNotification);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      clearTimeout(sixAmTimeout);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [allPrivateNotes, onInAppPrivateNotification]);

  return {
    notes,
    allPrivateNotes,
    privateMarksAsHolidays,
    addNote,
    deleteNote,
    toggleNoteNotification,
    getNotesForDate,
    hasNotes,
    saveToStorage,
  };
}
