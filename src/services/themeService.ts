export type ThemeId =
  | 'default'
  | 'pink-dream'
  | 'ocean-blue'
  | 'sunset-red'
  | 'fresh-green'
  | 'royal-purple'
  | 'peach'
  | 'midnight-black'
  | 'golden';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDefault?: boolean;
  /** CSS gradient for header, selected date circle, primary buttons & footer */
  gradient: string;
  /** Soft light gradient for weekday bar in Light Mode */
  weekGradientLight: string;
  /** High-contrast dark text color for weekday bar in Light Mode */
  weekTextLight: string;
  /** Soft medium-tinted gradient for weekday bar in Dark Mode */
  weekGradientDark: string;
  /** High-contrast text color for weekday bar in Dark Mode */
  weekTextDark: string;
  /** Representative color stops for swatches & focus accents */
  swatch: [string, string];
  /** Accent hex color for borders / highlights */
  accentHex: string;
}

export interface DisplaySettings {
  darkMode: boolean;
  themeId: ThemeId;
}

const DARK_MODE_STORAGE_KEY = 'kj_calendar_dark_mode_v1';
const THEME_ID_STORAGE_KEY = 'kj_calendar_theme_id_v1';
export const DISPLAY_SETTINGS_UPDATED_EVENT = 'kj_display_settings_updated';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'default',
    name: 'Normal / Default',
    subtitle: 'Original Khasi Jaintia Calendar style',
    isDefault: true,
    gradient: '#0e2a3a',
    weekGradientLight: '#0e2a3a',
    weekTextLight: '#ffffff',
    weekGradientDark: '#16384d',
    weekTextDark: '#f8fafc',
    swatch: ['#0e2a3a', '#f1c40f'],
    accentHex: '#0e2a3a',
  },
  {
    id: 'pink-dream',
    name: 'Pink Dream',
    subtitle: 'Pink to Purple gradient',
    gradient: 'linear-gradient(135deg, #c94b8c 0%, #7b4bb7 100%)',
    weekGradientLight: 'linear-gradient(135deg, #fae8f3 0%, #efe9fb 100%)',
    weekTextLight: '#5b2166',
    weekGradientDark: 'linear-gradient(135deg, rgba(201, 75, 140, 0.34) 0%, rgba(123, 75, 183, 0.34) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#c94b8c', '#7b4bb7'],
    accentHex: '#c94b8c',
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Blue to Cyan gradient',
    gradient: 'linear-gradient(135deg, #1d649b 0%, #0e95a3 100%)',
    weekGradientLight: 'linear-gradient(135deg, #e0f1fc 0%, #dcf7fa 100%)',
    weekTextLight: '#0c4a6e',
    weekGradientDark: 'linear-gradient(135deg, rgba(29, 100, 155, 0.38) 0%, rgba(14, 149, 163, 0.38) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#1d649b', '#0e95a3'],
    accentHex: '#1d649b',
  },
  {
    id: 'sunset-red',
    name: 'Sunset Red',
    subtitle: 'Red to Orange gradient',
    gradient: 'linear-gradient(135deg, #c43b46 0%, #d96b27 100%)',
    weekGradientLight: 'linear-gradient(135deg, #fde8e9 0%, #feefe3 100%)',
    weekTextLight: '#7c2d12',
    weekGradientDark: 'linear-gradient(135deg, rgba(196, 59, 70, 0.36) 0%, rgba(217, 107, 39, 0.36) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#c43b46', '#d96b27'],
    accentHex: '#c43b46',
  },
  {
    id: 'fresh-green',
    name: 'Fresh Green',
    subtitle: 'Green to Teal gradient',
    gradient: 'linear-gradient(135deg, #197c52 0%, #0f8b83 100%)',
    weekGradientLight: 'linear-gradient(135deg, #e2f6ec 0%, #def6f4 100%)',
    weekTextLight: '#14532d',
    weekGradientDark: 'linear-gradient(135deg, rgba(25, 124, 82, 0.36) 0%, rgba(15, 139, 131, 0.36) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#197c52', '#0f8b83'],
    accentHex: '#197c52',
  },
  {
    id: 'royal-purple',
    name: 'Royal Purple',
    subtitle: 'Purple to Violet gradient',
    gradient: 'linear-gradient(135deg, #6435b8 0%, #4b2a8f 100%)',
    weekGradientLight: 'linear-gradient(135deg, #efeaff 0%, #ece8fb 100%)',
    weekTextLight: '#3b0764',
    weekGradientDark: 'linear-gradient(135deg, rgba(100, 53, 184, 0.38) 0%, rgba(75, 42, 143, 0.38) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#6435b8', '#4b2a8f'],
    accentHex: '#6435b8',
  },
  {
    id: 'peach',
    name: 'Peach',
    subtitle: 'Peach to Pink gradient',
    gradient: 'linear-gradient(135deg, #d87158 0%, #cf557f 100%)',
    weekGradientLight: 'linear-gradient(135deg, #fcebe6 0%, #fbe7ef 100%)',
    weekTextLight: '#7f1d1d',
    weekGradientDark: 'linear-gradient(135deg, rgba(216, 113, 88, 0.36) 0%, rgba(207, 85, 127, 0.36) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#d87158', '#cf557f'],
    accentHex: '#d87158',
  },
  {
    id: 'midnight-black',
    name: 'Midnight Black',
    subtitle: 'Black to Dark Grey gradient',
    gradient: 'linear-gradient(135deg, #16181d 0%, #373c47 100%)',
    weekGradientLight: 'linear-gradient(135deg, #e5e7eb 0%, #eef0f4 100%)',
    weekTextLight: '#111827',
    weekGradientDark: 'linear-gradient(135deg, rgba(55, 60, 71, 0.78) 0%, rgba(75, 82, 95, 0.78) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#16181d', '#373c47'],
    accentHex: '#373c47',
  },
  {
    id: 'golden',
    name: 'Golden',
    subtitle: 'Gold to Orange gradient',
    gradient: 'linear-gradient(135deg, #c2850c 0%, #cc5e14 100%)',
    weekGradientLight: 'linear-gradient(135deg, #fdf3dc 0%, #fde9da 100%)',
    weekTextLight: '#78350f',
    weekGradientDark: 'linear-gradient(135deg, rgba(194, 133, 12, 0.36) 0%, rgba(204, 94, 20, 0.36) 100%)',
    weekTextDark: '#f8fafc',
    swatch: ['#c2850c', '#cc5e14'],
    accentHex: '#c2850c',
  },
];

export function getThemePreset(themeId: ThemeId): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === themeId) || THEME_PRESETS[0];
}

export function getDarkModePreference(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getThemeIdPreference(): ThemeId {
  try {
    if (typeof window === 'undefined') return 'default';
    const raw = window.localStorage.getItem(THEME_ID_STORAGE_KEY) as ThemeId | null;
    if (raw && THEME_PRESETS.some((t) => t.id === raw)) {
      return raw;
    }
    return 'default';
  } catch {
    return 'default';
  }
}

export function getDisplaySettings(): DisplaySettings {
  return {
    darkMode: getDarkModePreference(),
    themeId: getThemeIdPreference(),
  };
}

export function saveDarkModePreference(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DARK_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
      window.dispatchEvent(new CustomEvent(DISPLAY_SETTINGS_UPDATED_EVENT));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function saveThemeIdPreference(themeId: ThemeId): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_ID_STORAGE_KEY, themeId);
      window.dispatchEvent(new CustomEvent(DISPLAY_SETTINGS_UPDATED_EVENT));
    }
  } catch {
    // Ignore storage quota errors
  }
}
