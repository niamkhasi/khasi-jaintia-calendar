import { CYCLE, ENG_MONTHS, KHASI_MONTHS, getCycleForDate } from '../data/khasiCalendarData';

export type WidgetKind = 'widget1' | 'widget2' | 'widget3';

export interface WidgetCardMeta {
  id: WidgetKind;
  name: string;
  sizeLabel: string;
  layoutHint: string;
}

export const WIDGET_CARD_LIST: WidgetCardMeta[] = [
  {
    id: 'widget1',
    name: 'Widget 1',
    sizeLabel: 'Medium (3×2)',
    layoutHint: 'Date on top, Day in middle, Iew at bottom',
  },
  {
    id: 'widget2',
    name: 'Widget 2',
    sizeLabel: 'Medium (2×1)',
    layoutHint: 'Single row, Date left, Iew right',
  },
  {
    id: 'widget3',
    name: 'Widget 3',
    sizeLabel: 'Medium (2×1)',
    layoutHint: 'Compact, Date top, Iew bottom',
  },
];

export const ENG_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const KHASI_MONTHS_SHORT = [
  'Kyl', // Kyllalyngkot
  'Rym', // Rymphang
  'Lbe', // Lber
  'Iai', // Iaiong
  'Jym', // Jymmang
  'Jyl', // Jylliew
  'Ntu', // Naitung
  'Nla', // Nailar
  'Nlu', // Nailur
  'Ris', // Risaw
  'Nwi', // Naiwieng
  'Noh', // Nohprah
];

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export interface WidgetLivePreviewData {
  day: number;
  monthIndex: number;
  year: number;
  dayName: string;
  englishFullDate: string;      // e.g. "17 December 2026"
  shortDualDate: string;        // e.g. "17 Dec / Noh 2026"
  khasiFullDate: string;        // e.g. "17 Nohprah 2026"
  iewText: string;              // e.g. "Pomtiah / Pyngkat"
}

export function getWidgetLiveData(date: Date = new Date()): WidgetLivePreviewData {
  const day = date.getDate();
  const monthIndex = date.getMonth();
  const year = date.getFullYear();
  const dayName = WEEKDAY_NAMES[date.getDay()] || 'Monday';
  const cycle = getCycleForDate(year, monthIndex, day) || CYCLE[0];

  return {
    day,
    monthIndex,
    year,
    dayName,
    englishFullDate: `${day} ${ENG_MONTHS[monthIndex]} ${year}`,
    shortDualDate: `${day} ${ENG_MONTHS_SHORT[monthIndex]} / ${KHASI_MONTHS_SHORT[monthIndex]} ${year}`,
    khasiFullDate: `${day} ${KHASI_MONTHS[monthIndex]} ${year}`,
    iewText: `${cycle.khasi} / ${cycle.pnar}`,
  };
}

export interface AndroidEnvInfo {
  isAndroid: boolean;
  majorVersion: number | null;
}

export async function detectAndroidEnvironment(): Promise<AndroidEnvInfo> {
  if (typeof navigator === 'undefined') {
    return { isAndroid: false, majorVersion: null };
  }

  const ua = navigator.userAgent || '';
  const isAndroidUA = /Android/i.test(ua);

  // Check Client Hints high-entropy platformVersion first (Chromium on Android 12-16)
  const navWithUAData = navigator as Navigator & {
    userAgentData?: {
      platform?: string;
      getHighEntropyValues?: (hints: string[]) => Promise<{ platform?: string; platformVersion?: string }>;
    };
  };

  if (navWithUAData.userAgentData?.getHighEntropyValues) {
    try {
      const hints = await navWithUAData.userAgentData.getHighEntropyValues(['platformVersion']);
      const platform = (hints.platform || navWithUAData.userAgentData.platform || '').toLowerCase();
      if (platform === 'android' || isAndroidUA) {
        const parsed = parseInt((hints.platformVersion || '').split('.')[0], 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          return { isAndroid: true, majorVersion: parsed };
        }
      }
    } catch {
      // Fallback to UA regex
    }
  }

  if (!isAndroidUA) {
    return { isAndroid: false, majorVersion: null };
  }

  const match = ua.match(/Android\s+(\d+)/i);
  const major = match ? parseInt(match[1], 10) : null;
  return {
    isAndroid: true,
    majorVersion: major !== null && Number.isFinite(major) ? major : null,
  };
}

export interface PinWidgetResult {
  status: 'pinned_requested' | 'below_android_12' | 'not_android';
  message: string;
}

export const BELOW_ANDROID_12_INSTRUCTION = 'Long press Home Screen > Widgets > KJ Calendar > Drag';
export const REMOVE_WIDGET_INSTRUCTION = 'To remove: Long press widget on Home Screen > Remove';

export async function requestPinAndroidWidget(widgetId: WidgetKind): Promise<PinWidgetResult> {
  const env = await detectAndroidEnvironment();

  // Check optional native JS bridge if embedded in a WebView
  const win = window as Window & {
    KjAndroidBridge?: {
      requestPinWidget?: (id: string) => boolean;
    };
  };

  if (env.isAndroid && env.majorVersion !== null && env.majorVersion < 12) {
    return {
      status: 'below_android_12',
      message: BELOW_ANDROID_12_INSTRUCTION,
    };
  }

  if (win.KjAndroidBridge?.requestPinWidget) {
    const handled = win.KjAndroidBridge.requestPinWidget(widgetId);
    if (handled) {
      return {
        status: 'pinned_requested',
        message: 'Confirm the Android popup to place the widget on your Home Screen.',
      };
    }
  }

  if (env.isAndroid) {
    const fallbackUrl = new URL(window.location.href);
    fallbackUrl.searchParams.set('widget_pin_fallback', widgetId);

    // Launch native Android WidgetPinActivity which calls AppWidgetManager.requestPinAppWidget()
    const intentUrl = `intent://pin-widget?widget=${encodeURIComponent(
      widgetId
    )}#Intent;scheme=kjcalendar;package=com.khasi.jaintia.calendar;S.browser_fallback_url=${encodeURIComponent(
      fallbackUrl.toString()
    )};end`;

    window.location.href = intentUrl;

    return {
      status: 'pinned_requested',
      message:
        'Opening Android system widget pin dialog. Tap Add automatically or drag onto your Home Screen.',
    };
  }

  return {
    status: 'not_android',
    message: `Android device required for Home Screen pinning. On Android: tap Add Widget in the KJ Calendar app, or ${BELOW_ANDROID_12_INSTRUCTION}.`,
  };
}
