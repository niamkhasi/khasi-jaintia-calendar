import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';

/**
 * Global Master Switch for Festival Fireworks:
 * - Set SHOW_FIREWORKS = false to permanently disable fireworks for every user.
 * - Set SHOW_FIREWORKS = true to allow fireworks (further controlled live by Admin ON/OFF & 12-60s setting in Help).
 */
export const SHOW_FIREWORKS = true;

export const MIN_FIREWORKS_DURATION_SEC = 12;
export const MAX_FIREWORKS_DURATION_SEC = 60;
export const DEFAULT_FIREWORKS_DURATION_SEC = 12;

export interface FireworksSettings {
  enabled: boolean;
  durationSeconds: number;
}

const STORAGE_KEY_ENABLED = 'kj_fireworks_enabled';
const STORAGE_KEY_DURATION = 'kj_fireworks_duration_sec';
export const FIREWORKS_SETTINGS_DOC_PATH = 'app_settings';
export const FIREWORKS_SETTINGS_DOC_ID = 'fireworks_festival';

export const FIREWORKS_UPDATED_EVENT = 'kj_fireworks_updated';

export function clampFireworksDuration(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return DEFAULT_FIREWORKS_DURATION_SEC;
  return Math.max(MIN_FIREWORKS_DURATION_SEC, Math.min(MAX_FIREWORKS_DURATION_SEC, Math.round(num)));
}

export function hasCachedFireworksSetting(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEY_ENABLED);
    return val === 'true' || val === 'false';
  } catch {
    return false;
  }
}

export function getFireworksSettings(): FireworksSettings {
  if (!SHOW_FIREWORKS) {
    return { enabled: false, durationSeconds: DEFAULT_FIREWORKS_DURATION_SEC };
  }
  try {
    const rawEnabled = localStorage.getItem(STORAGE_KEY_ENABLED);
    const rawDuration = localStorage.getItem(STORAGE_KEY_DURATION);
    const enabled =
      rawEnabled === 'false' ? false : rawEnabled === 'true' ? true : SHOW_FIREWORKS;
    const durationSeconds = rawDuration
      ? clampFireworksDuration(rawDuration)
      : DEFAULT_FIREWORKS_DURATION_SEC;
    return { enabled, durationSeconds };
  } catch {
    return { enabled: SHOW_FIREWORKS, durationSeconds: DEFAULT_FIREWORKS_DURATION_SEC };
  }
}

export function getFireworksEnabled(): boolean {
  return getFireworksSettings().enabled;
}

export function saveFireworksLocal(settings: FireworksSettings): void {
  const clean: FireworksSettings = {
    enabled: Boolean(settings.enabled) && SHOW_FIREWORKS,
    durationSeconds: clampFireworksDuration(settings.durationSeconds),
  };
  try {
    localStorage.setItem(STORAGE_KEY_ENABLED, clean.enabled ? 'true' : 'false');
    localStorage.setItem(STORAGE_KEY_DURATION, String(clean.durationSeconds));
    window.dispatchEvent(new CustomEvent(FIREWORKS_UPDATED_EVENT, { detail: clean }));
  } catch (err) {
    console.error('Failed to save fireworks setting to localStorage:', err);
  }
}

/**
 * Subscribes to live Firestore fireworks settings (enabled + durationSeconds 12-60)
 * so Admin changes sync immediately across Chrome browser and installed PWA/TWA apps.
 */
export function subscribeToFireworksSettings(
  onUpdate: (settings: FireworksSettings) => void
): () => void {
  if (!SHOW_FIREWORKS) {
    onUpdate({ enabled: false, durationSeconds: DEFAULT_FIREWORKS_DURATION_SEC });
    return () => {};
  }

  const hasCached = hasCachedFireworksSetting();
  const cached = getFireworksSettings();

  if (hasCached) {
    onUpdate(cached);
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (!hasCached) {
      onUpdate({ enabled: SHOW_FIREWORKS, durationSeconds: cached.durationSeconds });
    }
    return () => {};
  }

  let settled = hasCached;
  const fallbackTimer = !hasCached
    ? setTimeout(() => {
        if (!settled) {
          settled = true;
          onUpdate(cached);
        }
      }, 1500)
    : null;

  try {
    const docRef = doc(db, FIREWORKS_SETTINGS_DOC_PATH, FIREWORKS_SETTINGS_DOC_ID);
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        if (snapshot.metadata.fromCache) return;

        settled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);

        if (snapshot.exists()) {
          const data = snapshot.data();
          const remoteSettings: FireworksSettings = {
            enabled: Boolean(data?.enabled) && SHOW_FIREWORKS,
            durationSeconds: clampFireworksDuration(
              data?.showDurationSeconds ?? data?.durationSeconds
            ),
          };
          saveFireworksLocal(remoteSettings);
          onUpdate(remoteSettings);
        } else {
          onUpdate({
            enabled: SHOW_FIREWORKS,
            durationSeconds: DEFAULT_FIREWORKS_DURATION_SEC,
          });
        }
      },
      (error) => {
        console.warn('Fireworks listener error (falling back to local setting):', error);
        settled = true;
        if (fallbackTimer) clearTimeout(fallbackTimer);
        onUpdate(getFireworksSettings());
      }
    );

    return () => {
      if (fallbackTimer) clearTimeout(fallbackTimer);
      unsubscribe();
    };
  } catch (err) {
    console.warn('Failed to attach fireworks snapshot listener:', err);
    if (fallbackTimer) clearTimeout(fallbackTimer);
    if (!hasCached) {
      onUpdate(cached);
    }
    return () => {};
  }
}

/**
 * Saves Admin ON/OFF + duration (12-60s) fireworks state to Firestore + localStorage.
 * Allowed only for authorized admins (muniphawa@gmail.com & niamkhasi@gmail.com).
 */
export async function saveFireworksSettingsToFirestore(
  settings: FireworksSettings
): Promise<void> {
  const clean: FireworksSettings = {
    enabled: Boolean(settings.enabled),
    durationSeconds: clampFireworksDuration(settings.durationSeconds),
  };
  saveFireworksLocal(clean);

  const payload = {
    enabled: clean.enabled,
    showDurationSeconds: clean.durationSeconds,
    updatedAt: new Date().toISOString(),
    updatedBy: auth.currentUser?.email || 'admin',
  };

  const docRef = doc(db, FIREWORKS_SETTINGS_DOC_PATH, FIREWORKS_SETTINGS_DOC_ID);
  try {
    await setDoc(docRef, payload);
  } catch (error) {
    console.error('Failed to save fireworks settings to Firestore:', error);
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${FIREWORKS_SETTINGS_DOC_PATH}/${FIREWORKS_SETTINGS_DOC_ID}`
    );
  }
}
