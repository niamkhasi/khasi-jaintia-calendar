import { handleFirestoreError, OperationType } from '../firebase';
import {
  APP_CONFIG_COLLECTION,
  APP_CONFIG_DOC_ID,
  APP_CONFIG_UPDATED_EVENT,
  AppConfigMain,
  getCachedAppConfig,
  updateAppConfigTransaction,
} from './appConfigService';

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
 * Reads fireworks settings strictly from appConfig/main (via localStorage cache and
 * APP_CONFIG_UPDATED_EVENT fired after the single getDoc(appConfig/main) read).
 * Zero separate Firestore reads or listeners on app_settings/fireworks_festival.
 */
export function subscribeToFireworksSettings(
  onUpdate: (settings: FireworksSettings) => void
): () => void {
  if (!SHOW_FIREWORKS) {
    onUpdate({ enabled: false, durationSeconds: DEFAULT_FIREWORKS_DURATION_SEC });
    return () => {};
  }

  const applyFromConfig = (config: AppConfigMain | null) => {
    if (config?.fireworks && typeof config.fireworks === 'object') {
      const next: FireworksSettings = {
        enabled: Boolean(config.fireworks.enabled) && SHOW_FIREWORKS,
        durationSeconds: clampFireworksDuration(config.fireworks.durationSeconds),
      };
      saveFireworksLocal(next);
      onUpdate(next);
      return true;
    }
    return false;
  };

  const cachedConfig = getCachedAppConfig();
  if (!applyFromConfig(cachedConfig)) {
    const localCached = getFireworksSettings();
    onUpdate(localCached);
  }

  const handleConfigUpdated = (e: Event) => {
    const customEvent = e as CustomEvent<AppConfigMain>;
    const config = customEvent.detail || getCachedAppConfig();
    if (!applyFromConfig(config)) {
      onUpdate(getFireworksSettings());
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

/**
 * Saves Admin ON/OFF + duration (12-60s) fireworks state into appConfig/main (merge transaction).
 * Preserves holidays, deletedHolidayKeys, autoNotifications, and any other fields.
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

  try {
    await updateAppConfigTransaction(() => ({
      fireworks: {
        enabled: clean.enabled,
        durationSeconds: clean.durationSeconds,
      },
    }));
  } catch (error) {
    console.error('Failed to save fireworks settings to appConfig/main:', error);
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${APP_CONFIG_COLLECTION}/${APP_CONFIG_DOC_ID}`
    );
  }
}
