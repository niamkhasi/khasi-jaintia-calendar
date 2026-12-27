/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  BookOpen, 
  Search, 
  Sparkles, 
  Printer, 
  WifiOff, 
  Filter, 
  Check, 
  MapPin,
  CalendarCheck,
  Plus,
  ShieldCheck,
  User,
  LogOut,
  Scale,
  X,
  Clock,
  FileText,
  Menu,
  Bell,
  LayoutGrid,
  Lock,
  CalendarClock,
  Info,
  Settings
} from 'lucide-react';
import { 
  KHASI_MONTHS, 
  ENG_MONTHS, 
  KHASI_MONTH_DESCRIPTIONS, 
  CYCLE, 
  getCycleForDate, 
  getCycleIndex, 
  getHolidaysForDate 
} from './data/khasiCalendarData';
import { NameMode, Holiday } from './types/calendar';
import { Splash } from './components/Splash';
import { DayModal } from './components/DayModal';
import { MonthGrid } from './components/MonthGrid';
import { MarketGuideModal } from './components/MarketGuideModal';
import { MarketFinderModal } from './components/MarketFinderModal';
import { RulesModal } from './components/RulesModal';
import { HolidaysModal } from './components/HolidaysModal';
import { HolidayWishModal } from './components/HolidayWishModal';
import { HolidayWishBanner } from './components/HolidayWishBanner';
import { FirebaseHolidayManagerModal } from './components/FirebaseHolidayManagerModal';
import { PaywallModal } from './components/PaywallModal';
import { AddHolidayFormModal } from './components/AddHolidayFormModal';
import { CustomerCareModal } from './components/CustomerCareModal';
import { PurchaseSuccessModal } from './components/PurchaseSuccessModal';
import { AdminHolidayManagerModal } from './components/AdminHolidayManagerModal';
import { AndroidBuildModal } from './components/AndroidBuildModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useCalendarNotes } from './hooks/useCalendarNotes';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useFirebaseHolidays, ADMIN_EMAILS } from './hooks/useFirebaseHolidays';
import { billingClient, PurchaseResult } from './services/billingClient';
import { BannerCarousel } from './components/BannerCarousel';
import { BannerSettingsModal } from './components/BannerSettingsModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { BannerConfig, getBannerConfig, hasCachedBannerConfig, isBannerActiveToday, subscribeToBannerConfig } from './services/bannerService';
import { AboutUsModal } from './components/AboutUsModal';
import { TermsConditionsModal } from './components/TermsConditionsModal';
import { ContactUsModal } from './components/ContactUsModal';
import { ArticlesModal } from './components/ArticlesModal';
import { FestivalFireworks } from './components/FestivalFireworks';
import { FireworksSettingsModal } from './components/FireworksSettingsModal';
import {
  SHOW_FIREWORKS,
  FireworksSettings,
  getFireworksSettings,
  hasCachedFireworksSetting,
  subscribeToFireworksSettings,
  saveFireworksSettingsToFirestore,
  FIREWORKS_UPDATED_EVENT,
} from './services/fireworksService';
import {
  WebsitePageLayout,
  WebsitePageRoute,
  WEBSITE_PAGE_META,
  isWebsiteSubPageRoute,
  normalizeWebsitePath,
} from './components/WebsitePageLayout';
import { WidgetsModal } from './components/WidgetsModal';
import { AdminNotificationModal } from './components/AdminNotificationModal';
import { NotificationBellModal } from './components/NotificationBellModal';
import { UpcomingFestivalsModal } from './components/UpcomingFestivalsModal';
import { SourcesDisclaimerModal } from './components/SourcesDisclaimerModal';
import { SettingsModal } from './components/SettingsModal';
import {
  ThemeId,
  getDarkModePreference,
  getThemeIdPreference,
  getThemePreset,
  saveDarkModePreference,
  saveThemeIdPreference,
} from './services/themeService';
import {
  AdminNotificationItem,
  AutoNotificationSettings,
  DEFAULT_AUTO_NOTIFICATION_SETTINGS,
  ADMIN_NOTIFICATIONS_UPDATED_EVENT,
  AUTO_NOTIFICATIONS_UPDATED_EVENT,
  BELL_SEEN_UPDATED_EVENT,
  buildBellNotificationFeed,
  getCachedAdminNotifications,
  getCachedAutoNotificationSettings,
  getSeenBellNotificationIds,
  markBellNotificationsAsSeen,
  subscribeToAdminNotifications,
  subscribeToAutoNotificationSettings,
} from './services/notificationService';

const DEFAULT_DOCUMENT_TITLE = 'Khasi Jaintia Calendar - 8 Sngi Iew | By Ieij Iala Ka Jong';

function detectIsApp(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true ||
    document.referrer.includes('android-app://')
  );
}

export default function App() {
  const [isApp, setIsApp] = useState<boolean>(() => detectIsApp());
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizeWebsitePath(window.location.pathname) : '/'
  );
  const activeWebsiteRoute: WebsitePageRoute | null =
    !isApp && isWebsiteSubPageRoute(currentPath) ? currentPath : null;

  const [showSplash, setShowSplash] = useState<boolean>(
    () => !(!detectIsApp() && typeof window !== 'undefined' && isWebsiteSubPageRoute(window.location.pathname))
  );
  const handleDismissSplash = useCallback(() => setShowSplash(false), []);
  const [currentYear, setCurrentYear] = useState<number>(2026);
  const [currentMonth, setCurrentMonth] = useState<number>(9); // 0-indexed (9 = October)
  const [nameMode, setNameMode] = useState<NameMode>('Dual');
  const [highlightMarketIdx, setHighlightMarketIdx] = useState<number | null>(null);
  const [todayPulsing, setTodayPulsing] = useState<boolean>(false);

  // Modals state
  const [selectedDayInfo, setSelectedDayInfo] = useState<{ year: number; month: number; day: number } | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showFinder, setShowFinder] = useState(false);
  const [showHolidays, setShowHolidays] = useState(false);
  const [showHolidayManager, setShowHolidayManager] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [showAddPaidHoliday, setShowAddPaidHoliday] = useState(false);
  const [showCustomerCare, setShowCustomerCare] = useState(false);
  const [showAdminManager, setShowAdminManager] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAndroidBuild, setShowAndroidBuild] = useState(false);
  const [recentPurchase, setRecentPurchase] = useState<PurchaseResult | null>(null);
  const [activeWishHoliday, setActiveWishHoliday] = useState<{ holiday: Holiday; year: number } | null>(null);
  const [dismissedHolidayBanner, setDismissedHolidayBanner] = useState<boolean>(false);
  const [addHolidayPreselectedDate, setAddHolidayPreselectedDate] = useState<string | undefined>(undefined);

  // Slots state synced with localStorage / SharedPreferences
  const [slots, setSlots] = useState<{ tempSlotsCount: number; permSlotsCount: number }>(() => billingClient.getSlots());

  // Banner Carousel & Settings
  const [bannerConfig, setBannerConfig] = useState<BannerConfig>(() => getBannerConfig());
  const [bannerReady, setBannerReady] = useState<boolean>(() => hasCachedBannerConfig());
  const [showBanner, setShowBanner] = useState<boolean>(() => isBannerActiveToday(getBannerConfig()));
  const [showBannerSettings, setShowBannerSettings] = useState<boolean>(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState<boolean>(false);
  const [showAboutUs, setShowAboutUs] = useState<boolean>(false);
  const [showTerms, setShowTerms] = useState<boolean>(false);
  const [showContactUs, setShowContactUs] = useState<boolean>(false);
  const [showArticles, setShowArticles] = useState<boolean>(false);
  const [showSyncedToast, setShowSyncedToast] = useState<boolean>(false);
  const [reviewNoticeToast, setReviewNoticeToast] = useState<string | null>(null);
  const [fireworksSettings, setFireworksSettings] = useState<FireworksSettings>(() => getFireworksSettings());
  const [fireworksReady, setFireworksReady] = useState<boolean>(() => !SHOW_FIREWORKS || hasCachedFireworksSetting());
  const [fireworksPreviewNonce, setFireworksPreviewNonce] = useState<number>(0);
  const [showFireworksSettings, setShowFireworksSettings] = useState<boolean>(false);

  // Top-right 3-line menu, Widgets, Admin Notification Center, & Bell Inbox
  const [showTopRightMenu, setShowTopRightMenu] = useState<boolean>(false);
  const [showWidgetsModal, setShowWidgetsModal] = useState<boolean>(false);
  const [showUpcomingFestivalsModal, setShowUpcomingFestivalsModal] = useState<boolean>(false);
  const [showSourcesDisclaimerModal, setShowSourcesDisclaimerModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => getDarkModePreference());
  const [themeId, setThemeId] = useState<ThemeId>(() => getThemeIdPreference());
  const [showAdminNotificationModal, setShowAdminNotificationModal] = useState<boolean>(false);
  const [showBellModal, setShowBellModal] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotificationItem[]>(() =>
    getCachedAdminNotifications()
  );
  const [autoNotificationSettings, setAutoNotificationSettings] = useState<AutoNotificationSettings>(() =>
    getCachedAutoNotificationSettings()
  );
  const [seenBellIds, setSeenBellIds] = useState<Set<string>>(() => getSeenBellNotificationIds());
  const mobileTopRightMenuRef = useRef<HTMLDivElement>(null);
  const desktopTopRightMenuRef = useRef<HTMLDivElement>(null);

  // History API back-button tracking refs
  const hasInitHistoryRef = useRef<boolean>(false);
  const isExitingRef = useRef<boolean>(false);
  const ignoreNextPopCountRef = useRef<number>(0);
  const pushedModalStackRef = useRef<string[]>([]);
  const currentPathRef = useRef<string>(currentPath);
  const showExitConfirmRef = useRef<boolean>(showExitConfirm);
  const openModalsRef = useRef<string[]>([]);

  // Active modals/popups ordered bottom -> top (last item closes first on phone back press)
  const openModals = useMemo(() => {
    const list: string[] = [];
    if (showTopRightMenu) list.push('menu');
    if (showProfileMenu) list.push('profile');
    if (selectedDayInfo) list.push('day-details');
    if (showGuide) list.push('guide');
    if (showFinder) list.push('finder');
    if (showHolidays) list.push('holidays');
    if (showUpcomingFestivalsModal) list.push('upcoming-festivals');
    if (showArticles) list.push('articles');
    if (showAboutUs) list.push('about');
    if (showPrivacyPolicy) list.push('privacy-policy');
    if (showTerms) list.push('terms');
    if (showContactUs) list.push('contact');
    if (showCustomerCare) list.push('help');
    if (showWidgetsModal) list.push('widgets');
    if (showSourcesDisclaimerModal) list.push('sources-disclaimer');
    if (showSettingsModal) list.push('settings');
    if (showBellModal) list.push('notifications');
    if (showHolidayManager) list.push('holiday-manager');
    if (showPaywall) list.push('paywall');
    if (recentPurchase && !showAddPaidHoliday) list.push('purchase-success');
    if (showAddPaidHoliday) list.push('add-holiday');
    if (showRules) list.push('rules');
    if (activeWishHoliday) list.push('holiday-wish');
    if (showBannerSettings) list.push('banner-settings');
    if (showFireworksSettings) list.push('fireworks-settings');
    if (showAndroidBuild) list.push('android-build');
    if (showAdminManager) list.push('admin-manager');
    if (showAdminNotificationModal) list.push('admin-notifications');
    return list;
  }, [
    showTopRightMenu,
    showProfileMenu,
    selectedDayInfo,
    showGuide,
    showFinder,
    showHolidays,
    showUpcomingFestivalsModal,
    showArticles,
    showAboutUs,
    showPrivacyPolicy,
    showTerms,
    showContactUs,
    showCustomerCare,
    showWidgetsModal,
    showSourcesDisclaimerModal,
    showSettingsModal,
    showBellModal,
    showHolidayManager,
    showPaywall,
    recentPurchase,
    showAddPaidHoliday,
    showRules,
    activeWishHoliday,
    showBannerSettings,
    showFireworksSettings,
    showAndroidBuild,
    showAdminManager,
    showAdminNotificationModal,
  ]);

  currentPathRef.current = currentPath;
  showExitConfirmRef.current = showExitConfirm;
  openModalsRef.current = openModals;

  const closeModalById = useCallback((modalId: string) => {
    switch (modalId) {
      case 'menu':
        setShowTopRightMenu(false);
        break;
      case 'profile':
        setShowProfileMenu(false);
        break;
      case 'day-details':
        setSelectedDayInfo(null);
        break;
      case 'guide':
        setShowGuide(false);
        break;
      case 'finder':
        setShowFinder(false);
        break;
      case 'holidays':
        setShowHolidays(false);
        break;
      case 'upcoming-festivals':
        setShowUpcomingFestivalsModal(false);
        break;
      case 'articles':
        setShowArticles(false);
        break;
      case 'about':
        setShowAboutUs(false);
        break;
      case 'privacy-policy':
        setShowPrivacyPolicy(false);
        break;
      case 'terms':
        setShowTerms(false);
        break;
      case 'contact':
        setShowContactUs(false);
        break;
      case 'help':
        setShowCustomerCare(false);
        break;
      case 'widgets':
        setShowWidgetsModal(false);
        break;
      case 'sources-disclaimer':
        setShowSourcesDisclaimerModal(false);
        break;
      case 'settings':
        setShowSettingsModal(false);
        break;
      case 'notifications':
        setShowBellModal(false);
        break;
      case 'holiday-manager':
        setShowHolidayManager(false);
        break;
      case 'paywall':
        setShowPaywall(false);
        break;
      case 'purchase-success':
        setRecentPurchase(null);
        break;
      case 'add-holiday':
        setShowAddPaidHoliday(false);
        setAddHolidayPreselectedDate(undefined);
        break;
      case 'rules':
        setShowRules(false);
        break;
      case 'holiday-wish':
        setActiveWishHoliday(null);
        break;
      case 'banner-settings':
        setShowBannerSettings(false);
        break;
      case 'fireworks-settings':
        setShowFireworksSettings(false);
        break;
      case 'android-build':
        setShowAndroidBuild(false);
        break;
      case 'admin-manager':
        setShowAdminManager(false);
        break;
      case 'admin-notifications':
        setShowAdminNotificationModal(false);
        break;
      default:
        break;
    }
  }, []);

  const ensureHomeGuard = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (currentPathRef.current !== '/' || openModalsRef.current.length > 0) return;
    if (window.history.state?.kjNav === 'home-guard') return;
    const url = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.history.pushState({ kjNav: 'home-guard', page: '/' }, '', url);
  }, []);

  const handleCancelExit = useCallback(() => {
    setShowExitConfirm(false);
    ensureHomeGuard();
  }, [ensureHomeGuard]);

  const handleConfirmExit = useCallback(() => {
    isExitingRef.current = true;
    setShowExitConfirm(false);
    if (typeof window === 'undefined') return;

    // Do NOT call history.back() here — on TWA/PWA that navigates back to the
    // homepage and consumes the back-button trap so the next press exits without a popup.
    try {
      window.close();
    } catch {
      // Ignore environments that restrict script-initiated close
    }

    // If the host browser blocks window.close() (e.g. a regular browser tab),
    // stay on the current screen and re-arm the trap so the next Back press
    // still shows the exit popup instead of exiting silently.
    window.setTimeout(() => {
      isExitingRef.current = false;
      if (document.visibilityState === 'visible') {
        ensureHomeGuard();
      }
    }, 250);
  }, [ensureHomeGuard]);

  useEffect(() => {
    let syncTimer: any;
    const handleSlotsSync = () => {
      setSlots(billingClient.getSlots());
    };
    const handleBannerUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<BannerConfig>;
      const newConfig = customEvent.detail || getBannerConfig();
      setBannerConfig(newConfig);
      setShowBanner(isBannerActiveToday(newConfig));
      setBannerReady(true);
    };
    const handleHolidaysSynced = () => {
      setShowSyncedToast(true);
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        setShowSyncedToast(false);
      }, 4000);
    };

    // Real-time Firestore sync: auto-shows custom banners to all users live without Play Store update!
    const unsubscribeBanner = subscribeToBannerConfig((liveConfig) => {
      setBannerConfig(liveConfig);
      setShowBanner(isBannerActiveToday(liveConfig));
      setBannerReady(true);
    });

    // Real-time Firestore sync for festival fireworks master switch & stay time (12-60s)
    const unsubscribeFireworks = subscribeToFireworksSettings((settings) => {
      setFireworksSettings(settings);
      setFireworksReady(true);
    });

    const handleFireworksUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<FireworksSettings>;
      const next = customEvent.detail
        ? {
            enabled: Boolean(customEvent.detail.enabled) && SHOW_FIREWORKS,
            durationSeconds: customEvent.detail.durationSeconds,
          }
        : getFireworksSettings();
      setFireworksSettings(next);
      setFireworksReady(true);
    };

    window.addEventListener('billing_slots_updated', handleSlotsSync);
    window.addEventListener('storage', handleSlotsSync);
    window.addEventListener('kj_banner_updated', handleBannerUpdate);
    window.addEventListener('kj_holidays_synced', handleHolidaysSynced);
    window.addEventListener(FIREWORKS_UPDATED_EVENT, handleFireworksUpdate);

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => setIsApp(detectIsApp());
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleDisplayModeChange);
    }

    // Initialize History API guard ONCE on first app load
    if (!hasInitHistoryRef.current && typeof window !== 'undefined') {
      hasInitHistoryRef.current = true;
      const initialPath = normalizeWebsitePath(window.location.pathname);
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (initialPath === '/') {
        if (window.history.state?.kjNav === 'base') {
          window.history.pushState({ kjNav: 'home-guard', page: '/' }, '', currentUrl);
        } else if (window.history.state?.kjNav !== 'home-guard') {
          window.history.replaceState({ kjNav: 'base', page: '/' }, '', currentUrl);
          window.history.pushState({ kjNav: 'home-guard', page: '/' }, '', currentUrl);
        }
      } else if (!window.history.state?.kjNav) {
        // Keep direct sub-page links, refresh, and sitemap pages intact without polluting history
        window.history.replaceState({ kjNav: 'page', page: initialPath }, '', currentUrl);
      }
    }

    // Re-ensure home guard on first user interaction to satisfy Chrome's back-button intervention
    const handleFirstUserGesture = () => {
      ensureHomeGuard();
    };
    window.addEventListener('pointerdown', handleFirstUserGesture, { once: true, passive: true });

    const handlePopState = () => {
      if (isExitingRef.current) {
        return;
      }

      // Ignore synthetic popstate caused by closing a modal via its X button
      if (ignoreNextPopCountRef.current > 0) {
        ignoreNextPopCountRef.current -= 1;
        return;
      }

      // 1. If the Exit confirmation popup is already open, close it and re-arm guard (no duplicate popup)
      if (showExitConfirmRef.current) {
        setShowExitConfirm(false);
        ensureHomeGuard();
        return;
      }

      // 2. If any modal/popup is open, close only the topmost modal
      const activeModals = openModalsRef.current;
      if (activeModals.length > 0) {
        const topModal = activeModals[activeModals.length - 1];
        pushedModalStackRef.current = pushedModalStackRef.current.slice(0, -1);
        closeModalById(topModal);
        return;
      }

      // 3. Else if current page is not home, go back to home/calendar page
      const nextPath = normalizeWebsitePath(window.location.pathname);
      if (currentPathRef.current !== '/') {
        setSelectedDayInfo(null);
        setCurrentPath('/');
        if (nextPath !== '/' || window.history.state?.kjNav !== 'home-guard') {
          window.history.replaceState({ kjNav: 'home-guard', page: '/' }, '', '/');
        }
        return;
      }

      // 4. Ignore redundant event if already sitting on the home guard entry
      if (window.history.state?.kjNav === 'home-guard') {
        return;
      }

      // 5. Else on homepage with no modals open, show "Exit app?" confirmation popup
      setShowExitConfirm(true);
    };
    window.addEventListener('popstate', handlePopState);

    const unsubscribeAdminNotifs = subscribeToAdminNotifications((items) => {
      setAdminNotifications(items);
    });
    const unsubscribeAutoNotifSettings = subscribeToAutoNotificationSettings((settings) => {
      setAutoNotificationSettings(settings || DEFAULT_AUTO_NOTIFICATION_SETTINGS);
    });

    const handleAdminNotifsEvent = (e: Event) => {
      const customEvent = e as CustomEvent<AdminNotificationItem[]>;
      setAdminNotifications(customEvent.detail || getCachedAdminNotifications());
    };
    const handleAutoNotifsEvent = (e: Event) => {
      const customEvent = e as CustomEvent<AutoNotificationSettings>;
      setAutoNotificationSettings(customEvent.detail || getCachedAutoNotificationSettings());
    };
    const handleBellSeenEvent = () => {
      setSeenBellIds(getSeenBellNotificationIds());
    };
    const handleOutsideMenuClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const clickedInsideMobile = mobileTopRightMenuRef.current?.contains(target);
      const clickedInsideDesktop = desktopTopRightMenuRef.current?.contains(target);
      if (!clickedInsideMobile && !clickedInsideDesktop) {
        setShowTopRightMenu(false);
      }
    };

    window.addEventListener(ADMIN_NOTIFICATIONS_UPDATED_EVENT, handleAdminNotifsEvent);
    window.addEventListener(AUTO_NOTIFICATIONS_UPDATED_EVENT, handleAutoNotifsEvent);
    window.addEventListener(BELL_SEEN_UPDATED_EVENT, handleBellSeenEvent);
    document.addEventListener('mousedown', handleOutsideMenuClick);

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      unsubscribeBanner();
      unsubscribeFireworks();
      unsubscribeAdminNotifs();
      unsubscribeAutoNotifSettings();
      window.removeEventListener('billing_slots_updated', handleSlotsSync);
      window.removeEventListener('storage', handleSlotsSync);
      window.removeEventListener('kj_banner_updated', handleBannerUpdate);
      window.removeEventListener('kj_holidays_synced', handleHolidaysSynced);
      window.removeEventListener(FIREWORKS_UPDATED_EVENT, handleFireworksUpdate);
      window.removeEventListener(ADMIN_NOTIFICATIONS_UPDATED_EVENT, handleAdminNotifsEvent);
      window.removeEventListener(AUTO_NOTIFICATIONS_UPDATED_EVENT, handleAutoNotifsEvent);
      window.removeEventListener(BELL_SEEN_UPDATED_EVENT, handleBellSeenEvent);
      document.removeEventListener('mousedown', handleOutsideMenuClick);
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handleDisplayModeChange);
      }
      window.removeEventListener('pointerdown', handleFirstUserGesture);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [ensureHomeGuard, closeModalById]);

  useEffect(() => {
    if (activeWebsiteRoute) {
      document.title = WEBSITE_PAGE_META[activeWebsiteRoute].title;
    } else {
      document.title = DEFAULT_DOCUMENT_TITLE;
    }
  }, [activeWebsiteRoute]);

  // Sync modal open/close transitions with browser History API (pushState / replaceState / pop cleanup)
  useEffect(() => {
    if (typeof window === 'undefined' || !hasInitHistoryRef.current) return;
    if (showExitConfirm) return;

    const prevStack = pushedModalStackRef.current;
    const prevLen = prevStack.length;
    const nextLen = openModals.length;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    if (nextLen > prevLen) {
      // One or more new modals opened -> push new history state with modal name (avoid duplicates)
      for (let i = prevLen; i < nextLen; i++) {
        const modalName = openModals[i];
        window.history.pushState(
          { kjNav: 'modal', modal: modalName, page: currentPath },
          '',
          currentUrl
        );
      }
      pushedModalStackRef.current = [...openModals];
    } else if (nextLen < prevLen) {
      // Modal closed via X / button (not popstate) -> clean orphaned modal entry from history stack
      const diff = prevLen - nextLen;
      pushedModalStackRef.current = [...openModals];
      if (window.history.state?.kjNav === 'modal') {
        ignoreNextPopCountRef.current += 1;
        window.history.go(-diff);
        // Safety reset so a dropped synthetic popstate can never swallow a real back press
        window.setTimeout(() => {
          if (ignoreNextPopCountRef.current > 0) {
            ignoreNextPopCountRef.current -= 1;
          }
        }, 250);
      }
    } else if (nextLen > 0) {
      // Switched directly from one modal to another (same depth) -> replaceState with new modal name
      const prevTop = prevStack[prevLen - 1];
      const nextTop = openModals[nextLen - 1];
      if (prevTop !== nextTop) {
        pushedModalStackRef.current = [...openModals];
        window.history.replaceState(
          { kjNav: 'modal', modal: nextTop, page: currentPath },
          '',
          currentUrl
        );
      }
    }
  }, [openModals, currentPath, showExitConfirm]);

  const navigateToPage = useCallback((path: string, e?: React.MouseEvent<HTMLAnchorElement>) => {
    if (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
    }
    const normalized = normalizeWebsitePath(path);
    const hadOpenModal = pushedModalStackRef.current.length > 0 || window.history.state?.kjNav === 'modal';

    setShowProfileMenu(false);
    setShowTopRightMenu(false);
    setShowExitConfirm(false);
    setSelectedDayInfo(null);
    setActiveWishHoliday(null);

    if (typeof window !== 'undefined') {
      const currentUrlPath = normalizeWebsitePath(window.location.pathname);
      if (currentUrlPath !== normalized) {
        const nextState =
          normalized === '/'
            ? { kjNav: 'home-guard', page: '/' }
            : { kjNav: 'page', page: normalized };
        if (hadOpenModal) {
          pushedModalStackRef.current = [];
          window.history.replaceState(nextState, '', normalized);
        } else {
          window.history.pushState(nextState, '', normalized);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setCurrentPath(normalized);
  }, []);

  // Firebase Holidays & Auth
  const { 
    customHolidays, 
    allPaidHolidays,
    deletedHolidayKeys,
    reports,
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
    deleteHoliday 
  } = useFirebaseHolidays();

  const handleInAppPrivateNotification = useCallback((content: { title: string; body: string }) => {
    setReviewNoticeToast(`${content.title} — ${content.body}`);
    setTimeout(() => {
      setReviewNoticeToast((prev) => (prev && prev.startsWith(content.title) ? null : prev));
    }, 10000);
  }, []);

  // Notes (device-only Private Marks) & Offline status
  const {
    privateMarksAsHolidays,
    addNote,
    deleteNote,
    toggleNoteNotification,
    getNotesForDate,
  } = useCalendarNotes(handleInAppPrivateNotification);
  const isOnline = useOnlineStatus();

  // Combine Firebase holidays + device-only private marks locally for calendar views
  const calendarHolidays = useMemo(
    () => [...customHolidays, ...privateMarksAsHolidays],
    [customHolidays, privateMarksAsHolidays]
  );

  const yearRowRef = useRef<HTMLDivElement>(null);

  // Real today date for holiday detection (including custom holidays + device-only private marks)
  const todayNow = new Date();
  const todayHolidays = getHolidaysForDate(todayNow.getFullYear(), todayNow.getMonth(), todayNow.getDate(), calendarHolidays, deletedHolidayKeys);
  const holidayToday = todayHolidays.length > 0 ? todayHolidays[0] : null;

  const bellNotifications = useMemo(
    () =>
      buildBellNotificationFeed(
        adminNotifications,
        autoNotificationSettings,
        customHolidays,
        deletedHolidayKeys
      ),
    [adminNotifications, autoNotificationSettings, customHolidays, deletedHolidayKeys]
  );

  const unseenBellCount = useMemo(
    () => bellNotifications.filter((item) => !seenBellIds.has(item.id)).length,
    [bellNotifications, seenBellIds]
  );

  const handleOpenBellModal = useCallback(() => {
    setShowTopRightMenu(false);
    setShowBellModal(true);
    if (bellNotifications.length > 0) {
      markBellNotificationsAsSeen(bellNotifications.map((item) => item.id));
    }
  }, [bellNotifications]);

  // Open Add Holiday Flow:
  // 1. If not signed in -> popup Google sign in first.
  // 2. If admin (muniphawa@gmail.com / niamkhasi@gmail.com) -> free lifetime addition without payment!
  // 3. If regular user -> check slots. If 0 slots -> show Paywall (Rs 499 for Temp / Rs 999 for Perm).
  const handleOpenAddHoliday = async (dateStr?: string) => {
    if (dateStr) {
      setAddHolidayPreselectedDate(dateStr);
    } else {
      setAddHolidayPreselectedDate(undefined);
    }

    let activeUser = currentUser;
    if (!activeUser) {
      try {
        activeUser = await loginWithGoogle();
      } catch (err) {
        console.warn('Sign in dismissed', err);
        return;
      }
    }

    if (!activeUser || !activeUser.email) return;

    const email = activeUser.email.toLowerCase();
    const userIsAdmin = ADMIN_EMAILS.some(e => e.toLowerCase() === email);

    if (userIsAdmin) {
      setShowAddPaidHoliday(true);
      return;
    }

    const currentSlots = billingClient.getSlots();
    setSlots(currentSlots);
    if (currentSlots.tempSlotsCount === 0 && currentSlots.permSlotsCount === 0) {
      setShowPaywall(true);
    } else {
      setShowAddPaidHoliday(true);
    }
  };

  // Initialize with real current date on mount (clamped to 2025-2100) & auto wish
  useEffect(() => {
    const today = new Date();
    let y = today.getFullYear();
    let m = today.getMonth();
    if (y < 2025) y = 2025;
    if (y > 2100) y = 2100;
    setCurrentYear(y);
    setCurrentMonth(m);

    // Register service worker if available
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then((reg) => console.log('App: ServiceWorker registered with scope:', reg.scope))
        .catch((err) => console.warn('App: ServiceWorker registration error:', err));
    }

    // Google Play Billing v6: On app start, call service.listPurchases() and if purchase exists, unlock that feature
    billingClient.checkAndRestorePurchases().then((restoreResult) => {
      if (restoreResult.restored) {
        setSlots(billingClient.getSlots());
        setReviewNoticeToast(`Google Play: Restored ${restoreResult.count} purchased holiday slot(s)!`);
        setTimeout(() => setReviewNoticeToast(null), 6000);
      }
    }).catch((err) => {
      console.warn('App start purchase restore check:', err);
    });

    // On holiday days, HolidayWishBanner stays shown at top of calendar without auto-opening the wish popup on launch
  }, []);

  // Scroll active year button into view
  useEffect(() => {
    if (yearRowRef.current) {
      const activeBtn = yearRowRef.current.querySelector<HTMLButtonElement>(`[data-year="${currentYear}"]`);
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [currentYear]);

  // Smooth Month Transition & Interactive Gesture State
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [snapBackAnimation, setSnapBackAnimation] = useState<boolean>(false);
  const [transitionState, setTransitionState] = useState<{
    dir: number; // 1 for next month, -1 for prev month
    targetYear: number;
    targetMonth: number;
    pendingDay?: number;
    isAnimating: boolean;
  } | null>(null);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const touchMoveRef = useRef<{ x: number; y: number } | null>(null);
  const isSwipingHorizontal = useRef<boolean | null>(null);
  const mouseStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const isDraggingMouse = useRef<boolean>(false);
  const hasSwiped = useRef<boolean>(false);

  // Buttery-smooth month transition (spring curve like mobile app switcher)
  const triggerSmoothMonthChange = (
    dir: number,
    pendingDay?: number,
    customTargetYear?: number,
    customTargetMonth?: number
  ) => {
    if (transitionState) return;

    let targetY = customTargetYear !== undefined ? customTargetYear : currentYear;
    let targetM = customTargetMonth !== undefined ? customTargetMonth : (currentMonth + dir);

    if (customTargetMonth === undefined) {
      if (targetM > 11) {
        targetM = 0;
        targetY++;
      } else if (targetM < 0) {
        targetM = 11;
        targetY--;
      }
    }

    if (targetY > 2100 || targetY < 2025) {
      setSnapBackAnimation(true);
      setDragOffset(0);
      setIsDragging(false);
      setTimeout(() => setSnapBackAnimation(false), 260);
      return;
    }

    // Trigger month switch transition
    setTransitionState({
      dir,
      targetYear: targetY,
      targetMonth: targetM,
      pendingDay,
      isAnimating: true,
    });
    setIsDragging(false);

    setTimeout(() => {
      setCurrentYear(targetY);
      setCurrentMonth(targetM);
      if (pendingDay !== undefined) {
        setSelectedDayInfo({ year: targetY, month: targetM, day: pendingDay });
      }
      setTransitionState(null);
      setDragOffset(0);
    }, 320);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (transitionState) return;
    if (e.touches.length === 1) {
      touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
      touchMoveRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      isSwipingHorizontal.current = null;
      hasSwiped.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (transitionState) return;
    if (!touchStartRef.current || e.touches.length !== 1) return;
    touchMoveRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    const diffX = touchMoveRef.current.x - touchStartRef.current.x;
    const diffY = touchMoveRef.current.y - touchStartRef.current.y;

    if (isSwipingHorizontal.current === null) {
      if (Math.abs(diffX) > 20 || Math.abs(diffY) > 20) {
        isSwipingHorizontal.current = Math.abs(diffX) > Math.abs(diffY) * 1.25;
      }
    }

    if (isSwipingHorizontal.current === true) {
      hasSwiped.current = true;
      let offset = diffX;
      // Rubber-band resistance at boundaries
      if ((currentYear <= 2025 && currentMonth === 0 && diffX > 0) ||
          (currentYear >= 2100 && currentMonth === 11 && diffX < 0)) {
        offset = diffX * 0.22;
      }
      setDragOffset(offset);
      setIsDragging(true);
    }
  };

  const handleTouchEnd = () => {
    if (transitionState) return;
    if (touchStartRef.current && isSwipingHorizontal.current === true) {
      const diffX = touchMoveRef.current ? touchMoveRef.current.x - touchStartRef.current.x : 0;
      const elapsed = Date.now() - touchStartRef.current.time;
      const velocity = Math.abs(diffX) / (elapsed || 1);

      if (Math.abs(diffX) > 48 || (velocity > 0.32 && Math.abs(diffX) > 20)) {
        if (diffX < 0) {
          triggerSmoothMonthChange(1);
        } else {
          triggerSmoothMonthChange(-1);
        }
      } else {
        setIsDragging(false);
        setSnapBackAnimation(true);
        setDragOffset(0);
        setTimeout(() => setSnapBackAnimation(false), 260);
      }
    } else {
      setIsDragging(false);
      setDragOffset(0);
    }

    touchStartRef.current = null;
    touchMoveRef.current = null;
    isSwipingHorizontal.current = null;
    setTimeout(() => {
      hasSwiped.current = false;
    }, 50);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (transitionState) return;
    if (e.button !== 0) return;
    mouseStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    isDraggingMouse.current = true;
    hasSwiped.current = false;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (transitionState) return;
    if (!isDraggingMouse.current || !mouseStartRef.current) return;
    const diffX = e.clientX - mouseStartRef.current.x;
    const diffY = e.clientY - mouseStartRef.current.y;

    if (Math.abs(diffX) > 20 && Math.abs(diffX) > Math.abs(diffY) * 1.25) {
      hasSwiped.current = true;
      let offset = diffX;
      if ((currentYear <= 2025 && currentMonth === 0 && diffX > 0) ||
          (currentYear >= 2100 && currentMonth === 11 && diffX < 0)) {
        offset = diffX * 0.22;
      }
      setDragOffset(offset);
      setIsDragging(true);
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (transitionState) return;
    if (isDraggingMouse.current && mouseStartRef.current) {
      const diffX = e.clientX - mouseStartRef.current.x;
      const elapsed = Date.now() - mouseStartRef.current.time;
      const velocity = Math.abs(diffX) / (elapsed || 1);

      if (Math.abs(diffX) > 48 || (velocity > 0.32 && Math.abs(diffX) > 20)) {
        if (diffX < 0) {
          triggerSmoothMonthChange(1);
        } else {
          triggerSmoothMonthChange(-1);
        }
      } else {
        setIsDragging(false);
        setSnapBackAnimation(true);
        setDragOffset(0);
        setTimeout(() => setSnapBackAnimation(false), 260);
      }
    } else {
      setIsDragging(false);
      setDragOffset(0);
    }
    isDraggingMouse.current = false;
    mouseStartRef.current = null;
    setTimeout(() => {
      hasSwiped.current = false;
    }, 50);
  };

  const goToday = () => {
    const today = new Date();
    let y = today.getFullYear();
    let m = today.getMonth();
    if (y < 2025) y = 2025;
    if (y > 2100) y = 2100;

    setSelectedDayInfo(null);
    setTodayPulsing(true);

    if (y !== currentYear || m !== currentMonth) {
      const dir = y > currentYear || (y === currentYear && m > currentMonth) ? 1 : -1;
      triggerSmoothMonthChange(dir, undefined, y, m);
    }

    setTimeout(() => {
      const todayCell = document.getElementById('today-calendar-cell');
      if (todayCell) {
        todayCell.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }, 380);

    setTimeout(() => {
      setTodayPulsing(false);
    }, 3000);
  };

  // Click on date in current month -> open day details
  const handleCurrentDayClick = (y: number, m: number, d: number) => {
    if (isDragging || transitionState) {
      return;
    }
    setSelectedDayInfo({ year: y, month: m, day: d });
  };

  // Click on leading/trailing date number -> smooth app-switch transition to that month
  const handleTrailingDayClick = (y: number, m: number, _d: number, dir: number) => {
    if (isDragging || transitionState) {
      return;
    }
    triggerSmoothMonthChange(dir, undefined, y, m);
  };

  const handleNavigateModalDay = (offset: number) => {
    if (!selectedDayInfo) return;
    const current = new Date(selectedDayInfo.year, selectedDayInfo.month, selectedDayInfo.day);
    current.setDate(current.getDate() + offset);
    const newY = current.getFullYear();
    const newM = current.getMonth();
    const newD = current.getDate();

    setSelectedDayInfo({
      year: newY,
      month: newM,
      day: newD,
    });

    if (newM !== currentMonth || newY !== currentYear) {
      triggerSmoothMonthChange(offset > 0 ? 1 : -1, newD, newY, newM);
    }
  };

  const handleDropdownMonthChange = (newMonth: number) => {
    if (newMonth === currentMonth || transitionState) return;
    const dir = newMonth > currentMonth ? 1 : -1;
    triggerSmoothMonthChange(dir, undefined, currentYear, newMonth);
  };

  const handlePrint = () => {
    window.print();
  };

  // Real today date for comparison
  const now = new Date();
  const isRealToday = (y: number, m: number, d: number) => {
    return now.getFullYear() === y && now.getMonth() === m && now.getDate() === d;
  };

  const monthDescription = KHASI_MONTH_DESCRIPTIONS[currentMonth];

  // Determine if we need adjacent month panel for smooth app-switching feel
  let adjYear = currentYear;
  let adjMonth = currentMonth;
  let showAdjacent = false;
  let adjDir = 0;

  if (transitionState) {
    showAdjacent = true;
    adjDir = transitionState.dir;
    adjYear = transitionState.targetYear;
    adjMonth = transitionState.targetMonth;
  } else if ((isDragging || snapBackAnimation) && dragOffset !== 0) {
    showAdjacent = true;
    adjDir = dragOffset < 0 ? 1 : -1;
    adjMonth = currentMonth + adjDir;
    adjYear = currentYear;
    if (adjMonth > 11) {
      adjMonth = 0;
      adjYear++;
    } else if (adjMonth < 0) {
      adjMonth = 11;
      adjYear--;
    }
  }

  // Active (current) card transform & transition
  let activeTransform = 'translateX(0px)';
  let activeOpacity = 1;
  let activeTransition = 'none';

  // Adjacent card transform & transition
  let adjacentTransform = adjDir > 0 ? 'translateX(100%)' : 'translateX(-100%)';
  let adjacentOpacity = 1;
  let adjacentTransition = 'none';

  const springEasing = 'cubic-bezier(0.22, 1, 0.36, 1)'; // iOS / Android springboard curve

  if (transitionState) {
    if (!transitionState.isAnimating) {
      activeTransform = 'translateX(0%)';
      activeOpacity = 1;
      activeTransition = 'none';
      adjacentTransform = transitionState.dir > 0 ? 'translateX(100%)' : 'translateX(-100%)';
      adjacentOpacity = 1;
      adjacentTransition = 'none';
    } else {
      activeTransform = transitionState.dir > 0 ? 'translateX(-100%) scale(0.985)' : 'translateX(100%) scale(0.985)';
      activeOpacity = 0.88;
      activeTransition = `transform 340ms ${springEasing}, opacity 340ms ease-out`;
      adjacentTransform = 'translateX(0%) scale(1)';
      adjacentOpacity = 1;
      adjacentTransition = `transform 340ms ${springEasing}, opacity 340ms ease-out`;
    }
  } else if (isDragging) {
    activeTransform = `translateX(${dragOffset}px)`;
    activeOpacity = 1 - Math.min(Math.abs(dragOffset) / 2500, 0.12);
    activeTransition = 'none';

    if (adjDir > 0) {
      adjacentTransform = `translateX(calc(100% + ${dragOffset}px))`;
    } else {
      adjacentTransform = `translateX(calc(-100% + ${dragOffset}px))`;
    }
    adjacentOpacity = 0.9 + Math.min(Math.abs(dragOffset) / 1000, 0.1);
    adjacentTransition = 'none';
  } else if (snapBackAnimation) {
    activeTransform = 'translateX(0px)';
    activeOpacity = 1;
    activeTransition = `transform 260ms ${springEasing}, opacity 260ms ease-out`;

    adjacentTransform = adjDir > 0 ? 'translateX(100%)' : 'translateX(-100%)';
    adjacentOpacity = 0.9;
    adjacentTransition = `transform 260ms ${springEasing}, opacity 260ms ease-out`;
  }

  const activeTheme = getThemePreset(themeId);
  const hasCustomTheme = themeId !== 'default';
  const themeGradientStyle = hasCustomTheme
    ? { background: activeTheme.gradient, textShadow: '0 1px 2px rgba(0, 0, 0, 0.28)' }
    : undefined;

  return (
    <div
      className={`min-h-screen flex flex-col justify-between selection:bg-[#f1c40f] selection:text-slate-900 ${
        darkMode ? 'kj-dark bg-slate-950 text-slate-100' : 'bg-slate-100'
      }`}
    >
      
      {/* Splash Screen */}
      {showSplash && <Splash onDismiss={handleDismissSplash} />}

      {/* Festival Fireworks Canvas Overlay (Non-blocking, controlled by SHOW_FIREWORKS & Admin toggle/time) */}
      <FestivalFireworks
        enabled={fireworksSettings.enabled}
        durationSeconds={fireworksSettings.durationSeconds}
        ready={fireworksReady}
        previewNonce={fireworksPreviewNonce}
      />

      {/* Main App Container */}
      <div
        className={`w-full max-w-5xl mx-auto flex-1 flex flex-col shadow-xl min-h-screen print:min-h-0 print:shadow-none print:w-full print:max-w-full print:m-0 print:p-0 print:bg-white ${
          darkMode ? 'bg-slate-900 text-slate-100' : 'bg-white'
        }`}
      >
        
        {/* PRINT-ONLY HEADER: Logo on top, 3 heading lines, Month heading */}
        <div className="hidden print:flex flex-col items-center justify-center text-center pt-2 pb-2 border-b-2 border-slate-900 mb-2 w-full">
          <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 mb-1 flex items-center justify-center">
            <img
              src="/khasi-jaintia-logo-2026.png?v=20261111"
              alt="Khasi Jaintia Emblem"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="text-[11px] font-bold text-slate-700 uppercase tracking-widest">
            {currentYear} • KHASI JAINTIA CALENDAR
          </div>
          <h1 className="text-xl font-black tracking-tight font-display text-slate-950 leading-tight">
            KHASI JAINTIA CALENDAR
          </h1>
          <div className="text-xs text-slate-600 font-semibold">
            By Ieij Iala Ka Jong
          </div>
          <div className="mt-1.5 px-4 py-0.5 rounded-md bg-slate-100 border border-slate-400 text-sm font-black text-slate-950 tracking-wider uppercase">
            {KHASI_MONTHS[currentMonth]} ({ENG_MONTHS[currentMonth]} {currentYear})
          </div>
        </div>

        {/* Top Header */}
        <header
          className="bg-[#0e2a3a] text-white px-2.5 py-2.5 sm:px-3 sm:py-3 md:p-4 sticky top-0 z-30 shadow-md no-print"
          style={themeGradientStyle}
        >

          {/* MOBILE-ONLY LOCKED HEADER (Fills full screen width; scales proportionally on small & big phones) */}
          <div className="md:hidden mobile-locked-header flex flex-col gap-2">

            {/* Mobile Header Top Row: Brand (Logo + Left-aligned Title) left, Bell + Menu aligned straight with top heading line */}
            <div className="flex flex-nowrap items-start justify-between gap-2 min-w-0 w-full">
              {/* Left: Logo + Title */}
              {!isApp ? (
                <a
                  href="/"
                  onClick={(e) => navigateToPage('/', e)}
                  className="flex flex-nowrap items-start gap-2.5 min-w-0 flex-1 hover:opacity-95 transition"
                  title="Khasi Jaintia Calendar Home"
                >
                  <div className="mobile-locked-logo rounded-full overflow-hidden shadow-lg flex items-center justify-center bg-transparent">
                    <img
                      src="/khasi-jaintia-logo-2026.png?v=20261111"
                      alt="Khasi Jaintia Emblem"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className={`mobile-locked-eyebrow font-semibold tracking-wide uppercase whitespace-nowrap truncate ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                      {currentYear} • KHASI JAINTIA CALENDAR
                    </div>
                    <div className="mobile-locked-title font-extrabold tracking-tight font-display text-white whitespace-nowrap truncate">
                      KHASI JAINTIA CALENDAR
                    </div>
                    <div className={`mobile-locked-subtitle font-semibold mt-1 whitespace-nowrap truncate ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                      By Ieij Iala Ka Jong
                    </div>
                  </div>
                </a>
              ) : (
                <div className="flex flex-nowrap items-start gap-2.5 min-w-0 flex-1">
                  <div className="mobile-locked-logo rounded-full overflow-hidden shadow-lg flex items-center justify-center bg-transparent">
                    <img
                      src="/khasi-jaintia-logo-2026.png?v=20261111"
                      alt="Khasi Jaintia Emblem"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className={`mobile-locked-eyebrow font-semibold tracking-wide uppercase whitespace-nowrap truncate ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                      {currentYear} • KHASI JAINTIA CALENDAR
                    </div>
                    <div className="mobile-locked-title font-extrabold tracking-tight font-display text-white whitespace-nowrap truncate">
                      KHASI JAINTIA CALENDAR
                    </div>
                    <div className={`mobile-locked-subtitle font-semibold mt-1 whitespace-nowrap truncate ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                      By Ieij Iala Ka Jong
                    </div>
                  </div>
                </div>
              )}

              {/* Right: Bell + 3-Line Menu aligned straight from top with first heading line */}
              <div className="flex flex-nowrap items-center gap-1.5 shrink-0" ref={mobileTopRightMenuRef}>
                <button
                  type="button"
                  onClick={handleOpenBellModal}
                  className="mobile-locked-icon-btn relative rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer border border-white/10 flex items-center justify-center"
                  title="Notifications"
                  aria-label="Open notifications"
                >
                  <Bell className="mobile-locked-btn-icon text-[#f1c40f]" />
                  {unseenBellCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center shadow-md border-2 border-[#0e2a3a]">
                      {unseenBellCount > 9 ? '9+' : unseenBellCount}
                    </span>
                  )}
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowTopRightMenu((prev) => !prev)}
                    className="mobile-locked-icon-btn rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer border border-white/10 flex items-center justify-center"
                    title="Menu"
                    aria-label="Open menu"
                    aria-expanded={showTopRightMenu}
                  >
                    <Menu className="mobile-locked-btn-icon text-white" />
                  </button>

                  {showTopRightMenu && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#0e2a3a] border-2 border-[#f1c40f] shadow-2xl p-1.5 z-50 text-white animate-in fade-in zoom-in-95 duration-150"
                      style={themeGradientStyle}
                    >
                      {/* Upcoming Festivals - Available to all users */}
                      {!isApp ? (
                        <a
                          href="/upcoming-festivals"
                          role="menuitem"
                          onClick={(e) => {
                            setShowTopRightMenu(false);
                            navigateToPage('/upcoming-festivals', e);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer"
                        >
                          <CalendarClock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          <span>Upcoming Festivals</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowTopRightMenu(false);
                            setShowUpcomingFestivalsModal(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer"
                        >
                          <CalendarClock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          <span>Upcoming Festivals</span>
                        </button>
                      )}

                      {/* Widgets - Unlocked for Admin, Locked (Coming Soon) for all other users */}
                      {!isApp ? (
                        <a
                          href="/add-widget"
                          role="menuitem"
                          onClick={(e) => {
                            setShowTopRightMenu(false);
                            navigateToPage('/add-widget', e);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                        >
                          <div className="flex items-center gap-2.5">
                            {isAdmin ? (
                              <LayoutGrid className="w-4 h-4 text-[#f1c40f] shrink-0" />
                            ) : (
                              <Lock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                            )}
                            <span>{isAdmin ? 'Add Widget' : 'Widgets'}</span>
                          </div>
                          {!isAdmin && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-[#f1c40f]/50 text-[#f1c40f] text-[9px] font-black uppercase tracking-wide shrink-0">
                              Coming Soon
                            </span>
                          )}
                        </a>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowTopRightMenu(false);
                            setShowWidgetsModal(true);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                        >
                          <div className="flex items-center gap-2.5">
                            {isAdmin ? (
                              <LayoutGrid className="w-4 h-4 text-[#f1c40f] shrink-0" />
                            ) : (
                              <Lock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                            )}
                            <span>{isAdmin ? 'Add Widget' : 'Widgets'}</span>
                          </div>
                          {!isAdmin && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-[#f1c40f]/50 text-[#f1c40f] text-[9px] font-black uppercase tracking-wide shrink-0">
                              Coming Soon
                            </span>
                          )}
                        </button>
                      )}

                      {/* Sources & Disclaimer - Full website page in Chrome, popup only in installed app */}
                      {!isApp ? (
                        <a
                          href="/sources-disclaimer"
                          role="menuitem"
                          onClick={(e) => {
                            setShowTopRightMenu(false);
                            navigateToPage('/sources-disclaimer', e);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                        >
                          <Info className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          <span>Sources &amp; Disclaimer</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowTopRightMenu(false);
                            setShowSourcesDisclaimerModal(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                        >
                          <Info className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          <span>Sources &amp; Disclaimer</span>
                        </button>
                      )}

                      {/* Settings - Dark Mode & Gradient Theme Colour (Saved on this device only) */}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowTopRightMenu(false);
                          setShowSettingsModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                      >
                        <Settings className="w-4 h-4 text-[#f1c40f] shrink-0" />
                        <span>Settings</span>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowTopRightMenu(false);
                            setShowAdminNotificationModal(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                        >
                          <Bell className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          <span>Notification</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile Button Row 1: + Add Holiday, Help, Guide, Rules (fills full width proportionally, single row) */}
            <div className="flex flex-nowrap items-center justify-start gap-1 min-[360px]:gap-1.5 w-full">
              {!isApp ? (
                <a
                  href="/add-holiday"
                  onClick={(e) => {
                    setAddHolidayPreselectedDate(undefined);
                    navigateToPage('/add-holiday', e);
                  }}
                  className={`mobile-locked-btn mobile-locked-btn-primary flex items-center justify-center rounded-lg font-black transition shadow-sm cursor-pointer ${
                    hasCustomTheme
                      ? 'text-white border border-white/45'
                      : 'bg-linear-to-r from-[#f1c40f] to-amber-400 hover:from-amber-400 hover:to-amber-500 text-slate-950'
                  }`}
                  style={themeGradientStyle}
                  title="Add holiday to calendar"
                >
                  <Plus className="mobile-locked-btn-icon stroke-[3]" />
                  <span className="font-extrabold">+ Add Holiday</span>
                  {!isAdmin && (slots.tempSlotsCount > 0 || slots.permSlotsCount > 0) ? (
                    <span className="px-1 py-0.2 rounded-full bg-slate-950 text-[#f1c40f] text-[9px] font-black shrink-0">
                      {slots.tempSlotsCount + slots.permSlotsCount}
                    </span>
                  ) : null}
                </a>
              ) : (
                <button
                  onClick={() => handleOpenAddHoliday()}
                  className={`mobile-locked-btn mobile-locked-btn-primary flex items-center justify-center rounded-lg font-black transition shadow-sm cursor-pointer ${
                    hasCustomTheme
                      ? 'text-white border border-white/45'
                      : 'bg-linear-to-r from-[#f1c40f] to-amber-400 hover:from-amber-400 hover:to-amber-500 text-slate-950'
                  }`}
                  style={themeGradientStyle}
                  title="Add holiday to calendar"
                >
                  <Plus className="mobile-locked-btn-icon stroke-[3]" />
                  <span className="font-extrabold">+ Add Holiday</span>
                  {!isAdmin && (slots.tempSlotsCount > 0 || slots.permSlotsCount > 0) ? (
                    <span className="px-1 py-0.2 rounded-full bg-slate-950 text-[#f1c40f] text-[9px] font-black shrink-0">
                      {slots.tempSlotsCount + slots.permSlotsCount}
                    </span>
                  ) : null}
                </button>
              )}

              {!isApp ? (
                <a
                  href="/help"
                  onClick={(e) => navigateToPage('/help', e)}
                  className="mobile-locked-btn mobile-locked-btn-help relative flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="Customer Care: WhatsApp (+919366360357) & Email (muniphawa@gmail.com)"
                >
                  <span className="text-[#f1c40f] shrink-0">💬</span>
                  <span>Help</span>
                  {isAdmin && pendingNotificationsCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-md border-2 border-[#0e2a3a]">
                      {pendingNotificationsCount}
                    </span>
                  )}
                </a>
              ) : (
                <button
                  onClick={() => setShowCustomerCare(true)}
                  className="mobile-locked-btn mobile-locked-btn-help relative flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="Customer Care: WhatsApp (+919366360357) & Email (muniphawa@gmail.com)"
                >
                  <span className="text-[#f1c40f] shrink-0">💬</span>
                  <span>Help</span>
                  {isAdmin && pendingNotificationsCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center animate-pulse shadow-md border-2 border-[#0e2a3a]">
                      {pendingNotificationsCount}
                    </span>
                  )}
                </button>
              )}

              {!isApp ? (
                <a
                  href="/guide"
                  onClick={(e) => navigateToPage('/guide', e)}
                  className="mobile-locked-btn mobile-locked-btn-guide flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition"
                  title="Learn about the 8 traditional market days"
                >
                  <BookOpen className="mobile-locked-btn-icon text-[#f1c40f]" />
                  <span>Guide</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowGuide(true)}
                  className="mobile-locked-btn mobile-locked-btn-guide flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition"
                  title="Learn about the 8 traditional market days"
                >
                  <BookOpen className="mobile-locked-btn-icon text-[#f1c40f]" />
                  <span>Guide</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/rules"
                  onClick={(e) => navigateToPage('/rules', e)}
                  className="mobile-locked-btn mobile-locked-btn-rules flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="Jingmana / Rules before adding holidays"
                >
                  <Scale className="mobile-locked-btn-icon text-[#f1c40f]" />
                  <span>Rules</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowRules(true)}
                  className="mobile-locked-btn mobile-locked-btn-rules flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="Jingmana / Rules before adding holidays"
                >
                  <Scale className="mobile-locked-btn-icon text-[#f1c40f]" />
                  <span>Rules</span>
                </button>
              )}
            </div>

            {/* Mobile Button Row 2: Finder, Holidays, Articles, KHASI UNITED logo (Gold Profile), Print icon (fills full width proportionally, single row) */}
            <div className="flex flex-nowrap items-center justify-start gap-1 min-[360px]:gap-1.5 w-full">
              {!isApp ? (
                <a
                  href="/finder"
                  onClick={(e) => navigateToPage('/finder', e)}
                  className="mobile-locked-btn mobile-locked-btn-finder flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition"
                  title="Find upcoming market dates"
                >
                  <Search className="mobile-locked-btn-icon text-[#0fb9a0]" />
                  <span>Finder</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowFinder(true)}
                  className="mobile-locked-btn mobile-locked-btn-finder flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition"
                  title="Find upcoming market dates"
                >
                  <Search className="mobile-locked-btn-icon text-[#0fb9a0]" />
                  <span>Finder</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/holidays"
                  onClick={(e) => navigateToPage('/holidays', e)}
                  className="mobile-locked-btn mobile-locked-btn-holidays flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="View Meghalaya state holidays and festivals"
                >
                  <Sparkles className="mobile-locked-btn-icon text-amber-300" />
                  <span>Holidays</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowHolidays(true)}
                  className="mobile-locked-btn mobile-locked-btn-holidays flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="View Meghalaya state holidays and festivals"
                >
                  <Sparkles className="mobile-locked-btn-icon text-amber-300" />
                  <span>Holidays</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/articles"
                  onClick={(e) => navigateToPage('/articles', e)}
                  className="mobile-locked-btn mobile-locked-btn-articles flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="Read 15 cultural articles of Khasi & Jaintia"
                >
                  <FileText className="mobile-locked-btn-icon text-[#f1c40f]" />
                  <span>Articles</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowArticles(true)}
                  className="mobile-locked-btn mobile-locked-btn-articles flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition cursor-pointer"
                  title="Read 15 cultural articles of Khasi & Jaintia"
                >
                  <FileText className="mobile-locked-btn-icon text-[#f1c40f]" />
                  <span>Articles</span>
                </button>
              )}

              {/* KHASI UNITED / User Profile Gold Circle (slightly taller than button height) */}
              {!currentUser ? (
                <button
                  onClick={loginWithGoogle}
                  className="mobile-locked-profile-btn flex items-center justify-center p-0.5 rounded-full border-2 border-[#f1c40f] bg-white/10 hover:bg-[#f1c40f]/20 transition shadow-sm cursor-pointer"
                  title="Sign in with Google"
                  aria-label="Sign in with Google"
                >
                  <User className="w-[18px] h-[18px] min-[360px]:w-5 min-[360px]:h-5 text-[#f1c40f]" />
                </button>
              ) : (
                <button
                  onClick={() => setShowProfileMenu(prev => !prev)}
                  className="mobile-locked-profile-btn relative flex items-center justify-center p-0.5 rounded-full border-2 border-[#f1c40f] bg-[#0e2a3a] hover:scale-105 hover:ring-2 hover:ring-[#f1c40f]/60 transition shadow-md cursor-pointer"
                  title={`Signed in as ${currentUser.displayName || currentUser.email}. Tap to view profile.`}
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-slate-800 flex items-center justify-center text-[#f1c40f] font-bold text-xs shrink-0">
                    {currentUser.photoURL ? (
                      <img
                        src={currentUser.photoURL}
                        alt={currentUser.displayName || 'User Profile'}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span>
                        {currentUser.displayName
                          ? currentUser.displayName[0].toUpperCase()
                          : currentUser.email
                          ? currentUser.email[0].toUpperCase()
                          : <User className="w-4 h-4" />}
                      </span>
                    )}
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 absolute bottom-0 right-0 border-2 border-[#0e2a3a]" />
                </button>
              )}

              {/* Print Icon */}
              <button
                onClick={handlePrint}
                className="mobile-locked-icon-btn flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition no-print cursor-pointer"
                title="Print current month"
                aria-label="Print current month"
              >
                <Printer className="mobile-locked-btn-icon" />
              </button>
            </div>
          </div>

          {/* DESKTOP HEADER (Unchanged layout for >= md / 768px) */}
          <div className="hidden md:flex flex-wrap items-center justify-between gap-3">
            
            {/* Brand Zone */}
            {!isApp ? (
              <a
                href="/"
                onClick={(e) => navigateToPage('/', e)}
                className="flex items-center gap-3 hover:opacity-95 transition order-1"
              >
                <div className="w-12 h-12 md:w-14 md:h-14 rounded-full overflow-hidden shrink-0 shadow-lg flex items-center justify-center bg-transparent">
                  <img
                    src="/khasi-jaintia-logo-2026.png?v=20261111"
                    alt="Khasi Jaintia Emblem"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className={`text-[11px] md:text-xs font-semibold tracking-wide uppercase ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                    {currentYear} • KHASI JAINTIA CALENDAR
                  </div>
                  {activeWebsiteRoute ? (
                    <div className="text-base md:text-xl font-extrabold tracking-tight font-display leading-tight">
                      KHASI JAINTIA CALENDAR
                    </div>
                  ) : (
                    <h1 className="text-base md:text-xl font-extrabold tracking-tight font-display leading-tight">
                      KHASI JAINTIA CALENDAR
                    </h1>
                  )}
                  <div className={`text-[11px] font-semibold mt-1 ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                    By Ieij Iala Ka Jong
                  </div>
                </div>
              </a>
            ) : (
              <div className="flex items-center gap-3 order-1">
                <div className="w-12 h-12 md:w-14 md:h-14 rounded-full overflow-hidden shrink-0 shadow-lg flex items-center justify-center bg-transparent">
                  <img
                    src="/khasi-jaintia-logo-2026.png?v=20261111"
                    alt="Khasi Jaintia Emblem"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className={`text-[11px] md:text-xs font-semibold tracking-wide uppercase ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                    {currentYear} • KHASI JAINTIA CALENDAR
                  </div>
                  <h1 className="text-base md:text-xl font-extrabold tracking-tight font-display leading-tight">
                    KHASI JAINTIA CALENDAR
                  </h1>
                  <div className={`text-[11px] font-semibold mt-1 ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
                    By Ieij Iala Ka Jong
                  </div>
                </div>
              </div>
            )}

            {/* Quick Action Navigation Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 md:gap-2 order-3 lg:order-2 w-full lg:w-auto lg:ml-auto">
              
              {/* PRIMARY ACTION: + Add Holiday */}
              {!isApp ? (
                <a
                  href="/add-holiday"
                  onClick={(e) => {
                    setAddHolidayPreselectedDate(undefined);
                    navigateToPage('/add-holiday', e);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition shadow-sm cursor-pointer ${
                    hasCustomTheme
                      ? 'text-white border border-white/45'
                      : 'bg-linear-to-r from-[#f1c40f] to-amber-400 hover:from-amber-400 hover:to-amber-500 text-slate-950'
                  }`}
                  style={themeGradientStyle}
                  title="Add holiday to calendar"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span className="font-extrabold">+ Add Holiday</span>
                  {!isAdmin && (slots.tempSlotsCount > 0 || slots.permSlotsCount > 0) ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-950 text-[#f1c40f] text-[10px] font-black">
                      {slots.tempSlotsCount + slots.permSlotsCount}
                    </span>
                  ) : null}
                </a>
              ) : (
                <button
                  onClick={() => handleOpenAddHoliday()}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition shadow-sm cursor-pointer ${
                    hasCustomTheme
                      ? 'text-white border border-white/45'
                      : 'bg-linear-to-r from-[#f1c40f] to-amber-400 hover:from-amber-400 hover:to-amber-500 text-slate-950'
                  }`}
                  style={themeGradientStyle}
                  title="Add holiday to calendar"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span className="font-extrabold">+ Add Holiday</span>
                  {!isAdmin && (slots.tempSlotsCount > 0 || slots.permSlotsCount > 0) ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-950 text-[#f1c40f] text-[10px] font-black">
                      {slots.tempSlotsCount + slots.permSlotsCount}
                    </span>
                  ) : null}
                </button>
              )}

              {/* CUSTOMER CARE: Help & Complaint */}
              {!isApp ? (
                <a
                  href="/help"
                  onClick={(e) => navigateToPage('/help', e)}
                  className="relative flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="Customer Care: WhatsApp (+919366360357) & Email (muniphawa@gmail.com)"
                >
                  <span className="text-[#f1c40f]">💬</span>
                  <span className="hidden sm:inline">Help & Complaint</span>
                  <span className="sm:hidden">Help</span>
                  {isAdmin && pendingNotificationsCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center animate-pulse shadow-md border-2 border-[#0e2a3a]">
                      {pendingNotificationsCount}
                    </span>
                  )}
                </a>
              ) : (
                <button
                  onClick={() => setShowCustomerCare(true)}
                  className="relative flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="Customer Care: WhatsApp (+919366360357) & Email (muniphawa@gmail.com)"
                >
                  <span className="text-[#f1c40f]">💬</span>
                  <span className="hidden sm:inline">Help & Complaint</span>
                  <span className="sm:hidden">Help</span>
                  {isAdmin && pendingNotificationsCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center animate-pulse shadow-md border-2 border-[#0e2a3a]">
                      {pendingNotificationsCount}
                    </span>
                  )}
                </button>
              )}

              {!isApp ? (
                <a
                  href="/guide"
                  onClick={(e) => navigateToPage('/guide', e)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                  title="Learn about the 8 traditional market days"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#f1c40f]" />
                  <span className="hidden sm:inline">8 Sngi Iew Guide</span>
                  <span className="sm:hidden">Guide</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowGuide(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                  title="Learn about the 8 traditional market days"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#f1c40f]" />
                  <span className="hidden sm:inline">8 Sngi Iew Guide</span>
                  <span className="sm:hidden">Guide</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/rules"
                  onClick={(e) => navigateToPage('/rules', e)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="Jingmana / Rules before adding holidays"
                >
                  <Scale className="w-3.5 h-3.5 text-[#f1c40f]" />
                  <span>Rules</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowRules(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="Jingmana / Rules before adding holidays"
                >
                  <Scale className="w-3.5 h-3.5 text-[#f1c40f]" />
                  <span>Rules</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/finder"
                  onClick={(e) => navigateToPage('/finder', e)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                  title="Find upcoming market dates"
                >
                  <Search className="w-3.5 h-3.5 text-[#0fb9a0]" />
                  <span className="hidden sm:inline">Find Market</span>
                  <span className="sm:hidden">Finder</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowFinder(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                  title="Find upcoming market dates"
                >
                  <Search className="w-3.5 h-3.5 text-[#0fb9a0]" />
                  <span className="hidden sm:inline">Find Market</span>
                  <span className="sm:hidden">Finder</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/holidays"
                  onClick={(e) => navigateToPage('/holidays', e)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="View Meghalaya state holidays and festivals"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Holidays</span>
                  <span className="sm:hidden">Holidays</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowHolidays(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="View Meghalaya state holidays and festivals"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span className="hidden sm:inline">Holidays</span>
                  <span className="sm:hidden">Holidays</span>
                </button>
              )}

              {!isApp ? (
                <a
                  href="/articles"
                  onClick={(e) => navigateToPage('/articles', e)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="Read 15 cultural articles of Khasi & Jaintia"
                >
                  <FileText className="w-3.5 h-3.5 text-[#f1c40f]" />
                  <span className="hidden sm:inline">Articles</span>
                  <span className="sm:hidden">Articles</span>
                </a>
              ) : (
                <button
                  onClick={() => setShowArticles(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
                  title="Read 15 cultural articles of Khasi & Jaintia"
                >
                  <FileText className="w-3.5 h-3.5 text-[#f1c40f]" />
                  <span className="hidden sm:inline">Articles</span>
                  <span className="sm:hidden">Articles</span>
                </button>
              )}

              {/* User Account / Profile inside Gold Circle */}
              <div className="relative">
                {!currentUser ? (
                  <button
                    onClick={loginWithGoogle}
                    className="flex items-center gap-1.5 p-0.5 rounded-full border-2 border-[#f1c40f] bg-white/10 hover:bg-[#f1c40f]/20 transition shadow-sm cursor-pointer group"
                    title="Sign in with Google"
                  >
                    <div className="w-8 h-8 md:w-9 md:h-9 rounded-full flex items-center justify-center text-[#f1c40f]">
                      <User className="w-4 h-4 md:w-5 md:h-5" />
                    </div>
                    <span className="text-xs font-semibold text-slate-200 pr-2 group-hover:text-white hidden sm:inline">
                      Sign In
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={() => setShowProfileMenu(prev => !prev)}
                    className="relative flex items-center p-0.5 rounded-full border-2 border-[#f1c40f] bg-[#0e2a3a] hover:scale-105 hover:ring-2 hover:ring-[#f1c40f]/60 transition shadow-md cursor-pointer group"
                    title={`Signed in as ${currentUser.displayName || currentUser.email}. Tap to view profile.`}
                  >
                    <div className="w-8 h-8 md:w-9 md:h-9 rounded-full overflow-hidden bg-slate-800 flex items-center justify-center text-[#f1c40f] font-bold text-xs shrink-0">
                      {currentUser.photoURL ? (
                        <img
                          src={currentUser.photoURL}
                          alt={currentUser.displayName || 'User Profile'}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span>
                          {currentUser.displayName
                            ? currentUser.displayName[0].toUpperCase()
                            : currentUser.email
                            ? currentUser.email[0].toUpperCase()
                            : <User className="w-4 h-4" />}
                        </span>
                      )}
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 absolute bottom-0 right-0 border-2 border-[#0e2a3a]" />
                  </button>
                )}
              </div>

              <button
                onClick={handlePrint}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs transition no-print"
                title="Print current month"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>

              {holidayToday && (
                <button
                  onClick={() => setActiveWishHoliday({ holiday: holidayToday, year: todayNow.getFullYear() })}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-black animate-pulse shadow-md transition ${
                    hasCustomTheme
                      ? 'text-white border border-white/50'
                      : 'bg-[#f1c40f] text-slate-950 hover:bg-amber-300'
                  }`}
                  style={themeGradientStyle}
                  title="View today's holiday greetings!"
                >
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Holiday Wish!</span>
                </button>
              )}

              <PWAInstallButton />
            </div>

            {/* Top-Right Corner: Bell Icon & Three-Line Bar Menu */}
            <div className="flex items-center gap-1.5 order-2 lg:order-3 ml-auto lg:ml-0 shrink-0" ref={desktopTopRightMenuRef}>
              <button
                type="button"
                onClick={handleOpenBellModal}
                className="relative p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer border border-white/10"
                title="Notifications"
                aria-label="Open notifications"
              >
                <Bell className="w-5 h-5 text-[#f1c40f]" />
                {unseenBellCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center shadow-md border-2 border-[#0e2a3a]">
                    {unseenBellCount > 9 ? '9+' : unseenBellCount}
                  </span>
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowTopRightMenu((prev) => !prev)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer border border-white/10"
                  title="Menu"
                  aria-label="Open menu"
                  aria-expanded={showTopRightMenu}
                >
                  <Menu className="w-5 h-5 text-white" />
                </button>

                {showTopRightMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#0e2a3a] border-2 border-[#f1c40f] shadow-2xl p-1.5 z-50 text-white animate-in fade-in zoom-in-95 duration-150"
                    style={themeGradientStyle}
                  >
                    {/* Upcoming Festivals - Available to all users */}
                    {!isApp ? (
                      <a
                        href="/upcoming-festivals"
                        role="menuitem"
                        onClick={(e) => {
                          setShowTopRightMenu(false);
                          navigateToPage('/upcoming-festivals', e);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer"
                      >
                        <CalendarClock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                        <span>Upcoming Festivals</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowTopRightMenu(false);
                          setShowUpcomingFestivalsModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer"
                      >
                        <CalendarClock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                        <span>Upcoming Festivals</span>
                      </button>
                    )}

                    {/* Widgets - Unlocked for Admin, Locked (Coming Soon) for all other users */}
                    {!isApp ? (
                      <a
                        href="/add-widget"
                        role="menuitem"
                        onClick={(e) => {
                          setShowTopRightMenu(false);
                          navigateToPage('/add-widget', e);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                      >
                        <div className="flex items-center gap-2.5">
                          {isAdmin ? (
                            <LayoutGrid className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          )}
                          <span>{isAdmin ? 'Add Widget' : 'Widgets'}</span>
                        </div>
                        {!isAdmin && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-[#f1c40f]/50 text-[#f1c40f] text-[9px] font-black uppercase tracking-wide shrink-0">
                            Coming Soon
                          </span>
                        )}
                      </a>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowTopRightMenu(false);
                          setShowWidgetsModal(true);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                      >
                        <div className="flex items-center gap-2.5">
                          {isAdmin ? (
                            <LayoutGrid className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-[#f1c40f] shrink-0" />
                          )}
                          <span>{isAdmin ? 'Add Widget' : 'Widgets'}</span>
                        </div>
                        {!isAdmin && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-[#f1c40f]/50 text-[#f1c40f] text-[9px] font-black uppercase tracking-wide shrink-0">
                            Coming Soon
                          </span>
                        )}
                      </button>
                    )}

                    {/* Sources & Disclaimer - Full website page in Chrome, popup only in installed app */}
                    {!isApp ? (
                      <a
                        href="/sources-disclaimer"
                        role="menuitem"
                        onClick={(e) => {
                          setShowTopRightMenu(false);
                          navigateToPage('/sources-disclaimer', e);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                      >
                        <Info className="w-4 h-4 text-[#f1c40f] shrink-0" />
                        <span>Sources &amp; Disclaimer</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowTopRightMenu(false);
                          setShowSourcesDisclaimerModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                      >
                        <Info className="w-4 h-4 text-[#f1c40f] shrink-0" />
                        <span>Sources &amp; Disclaimer</span>
                      </button>
                    )}

                    {/* Settings - Dark Mode & Gradient Theme Colour (Saved on this device only) */}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowTopRightMenu(false);
                        setShowSettingsModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                    >
                      <Settings className="w-4 h-4 text-[#f1c40f] shrink-0" />
                      <span>Settings</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowTopRightMenu(false);
                          setShowAdminNotificationModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/15 text-left text-xs font-bold text-white transition cursor-pointer mt-0.5"
                      >
                        <Bell className="w-4 h-4 text-[#f1c40f] shrink-0" />
                        <span>Notification</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Shared Profile Modal / Dialog - Centered in viewport */}
          {showProfileMenu && currentUser && (
            <div 
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
              role="dialog"
              aria-modal="true"
              aria-labelledby="profile-menu-title"
            >
              <div
                className="fixed inset-0"
                onClick={() => setShowProfileMenu(false)}
              />
              <div className="relative w-full max-w-xs sm:max-w-sm rounded-3xl bg-[#0e2a3a] border-2 border-[#f1c40f] shadow-2xl p-5 z-10 text-white animate-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between pb-3.5 border-b border-white/10 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-[#f1c40f] bg-slate-800 shrink-0 flex items-center justify-center shadow-sm">
                      {currentUser.photoURL ? (
                        <img
                          src={currentUser.photoURL}
                          alt={currentUser.displayName || 'Profile'}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-lg font-black text-[#f1c40f]">
                          {currentUser.displayName ? currentUser.displayName[0].toUpperCase() : 'U'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div id="profile-menu-title" className="font-bold text-sm text-white truncate">
                        {currentUser.displayName || 'Khasi Calendar User'}
                      </div>
                      <div className="text-[11px] text-slate-300 break-all">
                        {currentUser.email}
                      </div>
                      {isAdmin && (
                        <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-[#f1c40f] text-slate-950 text-[10px] font-black uppercase tracking-wider">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Admin</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Top close button to easily dismiss */}
                  <button
                    type="button"
                    onClick={() => setShowProfileMenu(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                    aria-label="Close"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="pt-3.5 space-y-2">
                  {isAdmin && (
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowAdminManager(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-linear-to-r from-[#f1c40f] to-amber-400 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-black transition cursor-pointer shadow-sm"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Admin Holiday Manager</span>
                    </button>
                  )}

                  {!isApp ? (
                    <a
                      href="/help"
                      onClick={(e) => navigateToPage('/help', e)}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>💬</span>
                        <span>Help & WhatsApp Support</span>
                      </div>
                      {isAdmin && pendingNotificationsCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black animate-pulse shadow-xs">
                          {pendingNotificationsCount} new
                        </span>
                      )}
                    </a>
                  ) : (
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowCustomerCare(true);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>💬</span>
                        <span>Help & WhatsApp Support</span>
                      </div>
                      {isAdmin && pendingNotificationsCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black animate-pulse shadow-xs">
                          {pendingNotificationsCount} new
                        </span>
                      )}
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowBannerSettings(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      <span>🎨</span>
                      <span>Banner Settings</span>
                    </button>
                  )}

                  {!isApp ? (
                    <a
                      href="/privacy-policy"
                      onClick={(e) => navigateToPage('/privacy-policy', e)}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Privacy Policy</span>
                    </a>
                  ) : (
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowPrivacyPolicy(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Privacy Policy</span>
                    </button>
                  )}

                  <button
                    onClick={async () => {
                      setShowProfileMenu(false);
                      await logout();
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/40 text-xs font-bold transition cursor-pointer mt-1"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Automatic Holiday Greeting Banner if today is a holiday */}
        {holidayToday && !dismissedHolidayBanner && (
          <div className="no-print">
            <HolidayWishBanner
              holiday={holidayToday}
              year={todayNow.getFullYear()}
              onOpenDetails={() => setActiveWishHoliday({ holiday: holidayToday, year: todayNow.getFullYear() })}
              onDismiss={() => setDismissedHolidayBanner(true)}
            />
          </div>
        )}

        {/* Offline & Auto-Sync Banner */}
        {!isOnline && (
          <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all no-print">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Offline Mode • Loaded from local storage (Calendar, Holidays & 8 Sngi Iew work offline without internet)</span>
          </div>
        )}

        {isOnline && showSyncedToast && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 shadow-xs animate-in fade-in transition-all no-print">
            <Check className="w-4 h-4 shrink-0" />
            <span>Internet Connected • Auto-synced all holidays from Firebase</span>
          </div>
        )}

        {/* Holiday Under Review Notification Banner */}
        {reviewNoticeToast && (
          <div className="bg-amber-600 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 shadow-md animate-in slide-in-from-top-2 duration-200 no-print">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-4 h-4 shrink-0 animate-pulse text-amber-200" />
              <span className="truncate">{reviewNoticeToast}</span>
            </div>
            <button
              onClick={() => setReviewNoticeToast(null)}
              className="p-1 rounded-md text-amber-100 hover:text-white hover:bg-amber-700/50 transition cursor-pointer shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeWebsiteRoute ? (
          <>
            {bannerReady && showBanner && isBannerActiveToday(bannerConfig) && (
              <div className="px-3 md:px-4 pt-3 bg-white border-b border-slate-200 pb-3 no-print">
                <BannerCarousel
                  config={bannerConfig}
                  onAutoDisappear={() => setShowBanner(false)}
                />
              </div>
            )}
            <WebsitePageLayout
              route={activeWebsiteRoute}
              onNavigateHome={(e) => navigateToPage('/', e)}
            >
              {activeWebsiteRoute === '/add-holiday' && (
                <div className="space-y-6">
                  <AddHolidayFormModal
                    asPage
                    onClose={() => navigateToPage('/')}
                    tempSlotsCount={slots.tempSlotsCount}
                    permSlotsCount={slots.permSlotsCount}
                    userEmail={currentUser?.email || ''}
                    orderId={recentPurchase?.orderId}
                    isAdmin={isAdmin}
                    initialDate={addHolidayPreselectedDate}
                    onSignInRequest={async () => {
                      try {
                        await loginWithGoogle();
                      } catch (err) {
                        console.warn('Sign in dismissed', err);
                      }
                    }}
                    onSaveHoliday={async (data) => {
                      await addPaidHoliday(data);
                      setSlots(billingClient.getSlots());
                      setAddHolidayPreselectedDate(undefined);
                      if (!isAdmin) {
                        setReviewNoticeToast(`"${data.title}": Your holiday is under review, wait for admin approve.`);
                        setTimeout(() => {
                          setReviewNoticeToast(null);
                        }, 8000);
                      }
                    }}
                    onNeedMoreSlots={() => {
                      const paywallEl = document.getElementById('website-paywall-section');
                      if (paywallEl) {
                        paywallEl.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    onOpenRules={() => navigateToPage('/rules')}
                  />
                  {!isAdmin && (
                    <div id="website-paywall-section">
                      <PaywallModal
                        asPage
                        onClose={() => navigateToPage('/')}
                        userEmail={currentUser?.email || ''}
                        onPurchaseSuccess={(purchase) => {
                          setRecentPurchase(purchase);
                          setSlots(billingClient.getSlots());
                        }}
                        onOpenHelpAndComplaint={() => navigateToPage('/help')}
                        tempSlotsCount={slots.tempSlotsCount}
                        permSlotsCount={slots.permSlotsCount}
                      />
                    </div>
                  )}
                </div>
              )}

              {activeWebsiteRoute === '/help' && (
                <CustomerCareModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  userEmail={currentUser?.email || ''}
                  isAdmin={isAdmin}
                  lastOrderId={billingClient.getLastOrderId()}
                  allHolidays={allPaidHolidays}
                  onSubmitReport={submitHolidayReport}
                  onOpenBannerSettings={() => setShowBannerSettings(true)}
                  onOpenFireworksSettings={() => setShowFireworksSettings(true)}
                  onApproveHoliday={approveHoliday}
                  onDenyHoliday={denyHoliday}
                  fireworksEnabled={fireworksSettings.enabled}
                  fireworksDuration={fireworksSettings.durationSeconds}
                />
              )}

              {activeWebsiteRoute === '/guide' && (
                <MarketGuideModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  onSelectMarketForFilter={(idx) => {
                    setHighlightMarketIdx(idx);
                    navigateToPage('/');
                  }}
                />
              )}

              {activeWebsiteRoute === '/rules' && (
                <RulesModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  onOpenHelp={() => navigateToPage('/help')}
                />
              )}

              {activeWebsiteRoute === '/finder' && (
                <MarketFinderModal
                  asPage
                  currentYear={currentYear}
                  currentMonth={currentMonth}
                  onClose={() => navigateToPage('/')}
                  onSelectDate={(y, m, d) => {
                    setCurrentYear(y);
                    setCurrentMonth(m);
                    navigateToPage('/');
                    setSelectedDayInfo({ year: y, month: m, day: d });
                  }}
                />
              )}

              {activeWebsiteRoute === '/holidays' && (
                <HolidaysModal
                  asPage
                  currentYear={currentYear}
                  onClose={() => navigateToPage('/')}
                  onSelectDate={(y, m, d) => {
                    setCurrentYear(y);
                    setCurrentMonth(m);
                    navigateToPage('/');
                    setSelectedDayInfo({ year: y, month: m, day: d });
                  }}
                  onViewWish={(hol, y) => {
                    setActiveWishHoliday({ holiday: hol, year: y });
                  }}
                  customHolidays={calendarHolidays}
                  deletedHolidayKeys={deletedHolidayKeys}
                  onOpenFirebaseManager={() => setShowHolidayManager(true)}
                  onOpenAddHoliday={() => navigateToPage('/add-holiday')}
                  isAdmin={isAdmin}
                  currentUserEmail={currentUser?.email || undefined}
                  currentUserId={currentUser?.uid || undefined}
                  onEditHolidayTitle={editPaidHolidayTitle}
                  onDeleteHoliday={deleteHolidayDoc}
                  onDeletePrivateNote={deleteNote}
                  onTogglePrivateNotify={toggleNoteNotification}
                />
              )}

              {activeWebsiteRoute === '/articles' && (
                <ArticlesModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  onOpenContactUs={() => navigateToPage('/contact')}
                />
              )}

              {activeWebsiteRoute === '/about' && (
                <AboutUsModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  onOpenContactUs={() => navigateToPage('/contact')}
                />
              )}

              {activeWebsiteRoute === '/privacy-policy' && (
                <PrivacyPolicyModal
                  asPage
                  onClose={() => navigateToPage('/')}
                />
              )}

              {activeWebsiteRoute === '/terms' && (
                <TermsConditionsModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  onOpenContactUs={() => navigateToPage('/contact')}
                />
              )}

              {activeWebsiteRoute === '/contact' && (
                <ContactUsModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  defaultEmail={currentUser?.email || ''}
                  defaultName={currentUser?.displayName || ''}
                />
              )}

              {activeWebsiteRoute === '/add-widget' && (
                <WidgetsModal
                  isPageMode
                  isAdmin={isAdmin}
                  onClose={() => navigateToPage('/')}
                />
              )}

              {activeWebsiteRoute === '/upcoming-festivals' && (
                <UpcomingFestivalsModal
                  asPage
                  onClose={() => navigateToPage('/')}
                  onSelectDate={(y, m, d) => {
                    setCurrentYear(y);
                    setCurrentMonth(m);
                    navigateToPage('/');
                    setSelectedDayInfo({ year: y, month: m, day: d });
                  }}
                  customHolidays={calendarHolidays}
                  deletedHolidayKeys={deletedHolidayKeys}
                />
              )}

              {activeWebsiteRoute === '/sources-disclaimer' && (
                <SourcesDisclaimerModal
                  asPage
                  onClose={() => navigateToPage('/')}
                />
              )}
            </WebsitePageLayout>
          </>
        ) : (
        <>
        {/* Year Row (2025 to 2100) */}
        <div
          ref={yearRowRef}
          className={`flex items-center gap-2 overflow-x-auto p-2.5 border-b no-scrollbar select-none no-print ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          {Array.from({ length: 76 }, (_, i) => 2025 + i).map(year => {
            const isActiveYear = currentYear === year;
            return (
              <button
                key={year}
                data-year={year}
                onClick={() => setCurrentYear(year)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-full border transition whitespace-nowrap tabular-nums cursor-pointer ${
                  isActiveYear
                    ? hasCustomTheme
                      ? 'text-white border-transparent shadow-sm'
                      : 'bg-[#0e2a3a] text-white border-[#0e2a3a] shadow-xs'
                    : darkMode
                    ? 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                style={isActiveYear && hasCustomTheme ? themeGradientStyle : undefined}
              >
                {year}
              </button>
            );
          })}
        </div>

        {/* Month Navigation & Controls */}
        <div
          className={`p-3 md:p-4 border-b space-y-3 no-print ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          
          {/* Month Navigation Row in single line without covering arrows */}
          <div className="flex items-center gap-1.5 sm:gap-2 w-full">
            <button
              onClick={() => triggerSmoothMonthChange(-1)}
              className={`p-2 sm:p-2.5 rounded-lg sm:rounded-xl border transition shrink-0 shadow-xs flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
              title="Previous month (or slide right)"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              value={currentMonth}
              onChange={e => handleDropdownMonthChange(Number(e.target.value))}
              className={`flex-1 min-w-0 px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-bold rounded-lg sm:rounded-xl border truncate focus:outline-hidden focus:ring-2 ${
                darkMode
                  ? 'kj-input-control border-slate-700 bg-slate-800 text-slate-100 focus:ring-amber-400'
                  : 'border-slate-300 bg-white text-slate-800 focus:ring-[#0e2a3a]'
              }`}
            >
              {ENG_MONTHS.map((eng, idx) => (
                <option key={idx} value={idx}>
                  {eng} / {KHASI_MONTHS[idx]}
                </option>
              ))}
            </select>

            <button
              onClick={() => triggerSmoothMonthChange(1)}
              className={`p-2 sm:p-2.5 rounded-lg sm:rounded-xl border transition shrink-0 shadow-xs flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
              title="Next month (or slide left)"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Compact Today Button */}
            <button
              onClick={goToday}
              className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl font-bold text-xs shadow-xs transition shrink-0 whitespace-nowrap flex items-center gap-1 cursor-pointer ${
                hasCustomTheme
                  ? 'text-white'
                  : 'bg-[#f1c40f] hover:bg-amber-400 text-slate-950'
              }`}
              style={themeGradientStyle}
              title="Go to Today"
            >
              <Calendar className={`w-3 h-3 ${hasCustomTheme ? 'text-white' : 'text-slate-950'}`} />
              <span>Today</span>
            </button>
          </div>

          {/* Banner Carousel (Full Screen Width Left-to-Right like Flipkart) */}
          {bannerReady && showBanner && isBannerActiveToday(bannerConfig) && (
            <BannerCarousel
              config={bannerConfig}
              onAutoDisappear={() => setShowBanner(false)}
            />
          )}

          {/* Month Subtitle, Seasonal Meaning & Slide Cue */}
          {monthDescription && (
            <div
              className={`px-1 text-xs flex flex-wrap items-center justify-between gap-x-2 gap-y-1 ${
                darkMode ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className={`font-bold ${darkMode ? 'text-amber-300' : 'text-[#0e2a3a]'}`}>
                  {KHASI_MONTHS[currentMonth]} ({ENG_MONTHS[currentMonth]} {currentYear})
                </span>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${darkMode ? 'text-teal-300' : 'text-[#0fb9a0]'}`}>
                  {monthDescription.season}
                </span>
                <span aria-hidden="true">·</span>
                <span className="italic">{monthDescription.meaning}</span>
              </div>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border flex items-center gap-1 select-none ${
                  darkMode
                    ? 'text-slate-300 bg-slate-800 border-slate-700'
                    : 'text-slate-400 bg-slate-100 border-slate-200'
                }`}
              >
                <span>👈</span>
                <span>Slide page to change month</span>
                <span>👉</span>
              </span>
            </div>
          )}

        </div>

        {/* Filter Toolbar */}
        <div
          className={`px-3 md:px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2.5 text-xs no-print ${
            darkMode
              ? 'bg-slate-800/80 border-slate-800 text-slate-200'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          
          {/* Name Display Mode */}
          <div className="flex items-center gap-1.5">
            <span className={`font-bold ${darkMode ? 'text-slate-200' : 'text-slate-600'}`}>Names:</span>
            <div
              className={`inline-flex rounded-lg p-0.5 ${
                darkMode ? 'bg-slate-900 border border-slate-700' : 'bg-slate-200/80'
              }`}
            >
              {(['Dual', 'Khasi', 'Jaintia'] as NameMode[]).map(mode => {
                const isActiveMode = nameMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => setNameMode(mode)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                      isActiveMode
                        ? hasCustomTheme
                          ? 'text-white shadow-xs'
                          : 'bg-[#0e2a3a] text-white shadow-xs'
                        : darkMode
                        ? 'text-slate-300 hover:text-white'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                    style={isActiveMode && hasCustomTheme ? themeGradientStyle : undefined}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Market Highlight Filter */}
          <div className="flex items-center gap-2">
            <span className={`font-bold ${darkMode ? 'text-slate-200' : 'text-slate-600'}`}>
              Highlight Market:
            </span>
            <select
              value={highlightMarketIdx === null ? '' : highlightMarketIdx}
              onChange={e => setHighlightMarketIdx(e.target.value === '' ? null : Number(e.target.value))}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg border focus:outline-hidden ${
                darkMode
                  ? 'kj-input-control border-slate-700 bg-slate-900 text-slate-100'
                  : 'border-slate-300 bg-white text-slate-800'
              }`}
            >
              <option value="">None (Show All)</option>
              {CYCLE.map(m => (
                <option key={m.index} value={m.index}>
                  ★ {m.khasi} / {m.pnar}
                </option>
              ))}
            </select>
            {highlightMarketIdx !== null && (
              <button
                onClick={() => setHighlightMarketIdx(null)}
                className={`text-[11px] underline ${
                  darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                Clear
              </button>
            )}
          </div>

        </div>

        {/* Calendar Grid Container with slide/swipe gesture support */}
        <div 
          className="p-2 md:p-3 flex-1 flex flex-col touch-pan-y select-none relative print:p-0 print:m-0"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          title="Slide or click trailing date numbers to change months"
        >
          
          {/* Day Headers (MON to SUN) - Fixed at top (uses light version of gradient theme) */}
          <div
            className={`grid grid-cols-7 rounded-t-xl text-center py-2.5 text-[11px] md:text-xs font-extrabold tracking-wider shadow-xs z-10 relative print:py-1 print:text-[10px] print:rounded-none ${
              hasCustomTheme
                ? 'border border-b-0 border-black/5'
                : darkMode
                ? 'bg-[#16384d] text-slate-100'
                : 'bg-[#0e2a3a] text-white'
            }`}
            style={
              hasCustomTheme
                ? {
                    background: darkMode ? activeTheme.weekGradientDark : activeTheme.weekGradientLight,
                    color: darkMode ? activeTheme.weekTextDark : activeTheme.weekTextLight,
                  }
                : undefined
            }
          >
            <div>MON</div>
            <div>TUE</div>
            <div>WED</div>
            <div>THU</div>
            <div>FRI</div>
            <div>SAT</div>
            <div>SUN</div>
          </div>

          {/* Smooth Sliding Viewport (Overflow Hidden like Mobile App Carousel) */}
          <div
            className={`relative overflow-hidden rounded-b-xl shadow-xs flex-1 min-h-[380px] print:min-h-0 print:overflow-visible print:bg-white print:shadow-none print:rounded-none ${
              darkMode ? 'bg-slate-900' : 'bg-slate-50'
            }`}
          >
            
            {/* Active Month Card */}
            <div
              style={{
                transform: activeTransform,
                opacity: activeOpacity,
                transition: activeTransition,
                willChange: 'transform, opacity',
              }}
              className="w-full h-full print:transform-none! print:opacity-100!"
            >
              <MonthGrid
                year={currentYear}
                month={currentMonth}
                nameMode={nameMode}
                highlightMarketIdx={highlightMarketIdx}
                todayPulsing={todayPulsing}
                customHolidays={calendarHolidays}
                deletedHolidayKeys={deletedHolidayKeys}
                getNotesForDate={getNotesForDate}
                onCurrentDayClick={handleCurrentDayClick}
                onTrailingDayClick={handleTrailingDayClick}
                isRealToday={isRealToday}
                darkMode={darkMode}
                themeGradient={hasCustomTheme ? activeTheme.gradient : null}
                themeAccentHex={activeTheme.accentHex}
              />
            </div>

            {/* Adjacent Month Card (slides alongside smoothly like switching apps on home screen) */}
            {showAdjacent && (
              <div
                className="no-print"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  transform: adjacentTransform,
                  opacity: adjacentOpacity,
                  transition: adjacentTransition,
                  willChange: 'transform, opacity',
                }}
              >
                <MonthGrid
                  year={adjYear}
                  month={adjMonth}
                  nameMode={nameMode}
                  highlightMarketIdx={highlightMarketIdx}
                  todayPulsing={false}
                  customHolidays={calendarHolidays}
                  deletedHolidayKeys={deletedHolidayKeys}
                  getNotesForDate={getNotesForDate}
                  onCurrentDayClick={handleCurrentDayClick}
                  onTrailingDayClick={handleTrailingDayClick}
                  isRealToday={isRealToday}
                  darkMode={darkMode}
                  themeGradient={hasCustomTheme ? activeTheme.gradient : null}
                  themeAccentHex={activeTheme.accentHex}
                />
              </div>
            )}

          </div>

        </div>

        {/* Cultural Quick Reference Banner - 8 Sngi Iew Dual Cycle */}
        <div
          className={`p-3 md:p-4 border-t space-y-2 no-print ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className={`flex items-center gap-1.5 font-bold ${darkMode ? 'text-slate-100' : 'text-slate-800'}`}>
              <span className="w-2 h-2 rounded-full bg-[#f1c40f]" />
              <span>
                8 Sngi Iew Cycle {nameMode === 'Dual' ? '(Khasi / Jaintia)' : nameMode === 'Khasi' ? '(Khasi)' : '(Jaintia)'}:
              </span>
              {highlightMarketIdx !== null && (
                <button
                  onClick={() => setHighlightMarketIdx(null)}
                  className={`font-normal text-[11px] underline ml-1 ${
                    darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  Clear filter
                </button>
              )}
            </div>

            {!isApp ? (
              <a
                href="/guide"
                onClick={(e) => navigateToPage('/guide', e)}
                className={`font-bold hover:underline text-xs flex items-center gap-1 ${
                  darkMode ? 'text-teal-300' : 'text-[#0fb9a0]'
                }`}
              >
                <span>Learn history & market locations</span>
                <span>&rarr;</span>
              </a>
            ) : (
              <button
                onClick={() => setShowGuide(true)}
                className={`font-bold hover:underline text-xs flex items-center gap-1 ${
                  darkMode ? 'text-teal-300' : 'text-[#0fb9a0]'
                }`}
              >
                <span>Learn history & market locations</span>
                <span>&rarr;</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {CYCLE.map(m => {
              const isSelected = highlightMarketIdx === m.index;
              const displayName = nameMode === 'Dual' ? `${m.khasi}/${m.pnar}` : nameMode === 'Khasi' ? m.khasi : m.pnar;
              return (
                <button
                  key={m.index}
                  onClick={() => setHighlightMarketIdx(isSelected ? null : m.index)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all duration-150 flex items-center gap-1 shadow-xs cursor-pointer ${
                    isSelected
                      ? hasCustomTheme
                        ? 'text-white border-transparent ring-2 ring-[#f1c40f]'
                        : 'bg-[#0e2a3a] text-white border-[#0e2a3a] ring-2 ring-[#f1c40f]'
                      : darkMode
                      ? 'bg-slate-800 text-slate-200 border-slate-700 hover:border-slate-500 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-slate-100'
                  }`}
                  style={isSelected && hasCustomTheme ? themeGradientStyle : undefined}
                  title={`Click to highlight all ${displayName} days in calendar`}
                >
                  {nameMode === 'Dual' ? (
                    <>
                      <span
                        className={
                          isSelected
                            ? hasCustomTheme
                              ? 'text-white font-bold'
                              : 'text-[#f1c40f] font-bold'
                            : darkMode
                            ? 'text-slate-100 font-bold'
                            : 'text-slate-900 font-bold'
                        }
                      >
                        {m.khasi}
                      </span>
                      <span className={isSelected && hasCustomTheme ? 'text-white/75 font-light' : 'text-slate-400 font-light'}>
                        /
                      </span>
                      <span
                        className={
                          isSelected
                            ? hasCustomTheme
                              ? 'text-white/95 font-medium'
                              : 'text-teal-300 font-medium'
                            : darkMode
                            ? 'text-teal-300 font-medium'
                            : 'text-teal-800 font-medium'
                        }
                      >
                        {m.pnar}
                      </span>
                    </>
                  ) : nameMode === 'Khasi' ? (
                    <span
                      className={
                        isSelected
                          ? hasCustomTheme
                            ? 'text-white font-bold'
                            : 'text-[#f1c40f] font-bold'
                          : darkMode
                          ? 'text-slate-100 font-bold'
                          : 'text-slate-900 font-bold'
                      }
                    >
                      {m.khasi}
                    </span>
                  ) : (
                    <span
                      className={
                        isSelected
                          ? hasCustomTheme
                            ? 'text-white font-bold'
                            : 'text-[#f1c40f] font-bold'
                          : darkMode
                          ? 'text-teal-300 font-bold'
                          : 'text-teal-900 font-bold'
                      }
                    >
                      {m.pnar}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        </>
        )}

        {/* Footer with new order */}
        <footer
          className="text-center p-6 md:p-8 bg-[#0e2a3a] text-white space-y-3 sm:space-y-4 no-print"
          style={themeGradientStyle}
        >
          
          {/* 1. First line on top: Real links in Chrome Browser View; popup buttons in Installed App View */}
          {!isApp ? (
            <div className="flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-3 gap-y-2">
              <a
                href="/about"
                onClick={(e) => navigateToPage('/about', e)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                About Us
              </a>
              <span className="text-white/40 font-normal select-none" aria-hidden="true">|</span>
              <a
                href="/privacy-policy"
                onClick={(e) => navigateToPage('/privacy-policy', e)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                Privacy Policy
              </a>
              <span className="text-white/40 font-normal select-none" aria-hidden="true">|</span>
              <a
                href="/terms"
                onClick={(e) => navigateToPage('/terms', e)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                Terms &amp; Conditions
              </a>
              <span className="text-white/40 font-normal select-none" aria-hidden="true">|</span>
              <a
                href="/contact"
                onClick={(e) => navigateToPage('/contact', e)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                Contact Us
              </a>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-3 gap-y-2">
              <button
                type="button"
                onClick={() => setShowAboutUs(true)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                About Us
              </button>
              <span className="text-white/40 font-normal select-none" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => setShowPrivacyPolicy(true)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                Privacy Policy
              </button>
              <span className="text-white/40 font-normal select-none" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => setShowTerms(true)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
              <span className="text-white/40 font-normal select-none" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={() => setShowContactUs(true)}
                className="text-white hover:text-[#f1c40f] font-bold text-sm sm:text-base px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"
              >
                Contact Us
              </button>
            </div>
          )}

          {/* 2. Second line: Crafted with pride for our people */}
          <div className={`text-xs sm:text-sm font-medium tracking-wide ${hasCustomTheme ? 'text-white/90' : 'text-slate-300'}`}>
            Crafted with pride for our people
          </div>

          {/* 3. Third line: KHASI JAINTIA CALENDAR \n By Ieij Iala Ka Jong */}
          <div className="pt-0.5">
            <div className="text-base sm:text-lg font-black tracking-tight font-display text-white">
              KHASI JAINTIA CALENDAR
            </div>
            <div className={`text-xs sm:text-sm font-bold mt-0.5 ${hasCustomTheme ? 'text-white/95' : 'text-[#f1c40f]'}`}>
              By Ieij Iala Ka Jong
            </div>
          </div>

        </footer>

      </div>

      {/* Day Details Modal */}
      {selectedDayInfo && (
        <DayModal
          year={selectedDayInfo.year}
          month={selectedDayInfo.month}
          day={selectedDayInfo.day}
          onClose={() => setSelectedDayInfo(null)}
          onNavigateDay={handleNavigateModalDay}
          notes={getNotesForDate(`${selectedDayInfo.year}-${String(selectedDayInfo.month + 1).padStart(2, '0')}-${String(selectedDayInfo.day).padStart(2, '0')}`)}
          onAddNote={addNote}
          onDeleteNote={deleteNote}
          onToggleNoteNotification={toggleNoteNotification}
          customHolidays={calendarHolidays}
          deletedHolidayKeys={deletedHolidayKeys}
          currentUserEmail={currentUser?.email || undefined}
          currentUserId={currentUser?.uid || undefined}
          isAdmin={isAdmin}
          onEditHolidayTitle={editPaidHolidayTitle}
          onDeleteHoliday={deleteHolidayDoc}
          onOpenAddHoliday={(dateStr) => {
            if (!isApp) {
              setSelectedDayInfo(null);
              setAddHolidayPreselectedDate(dateStr);
              navigateToPage('/add-holiday');
            } else {
              handleOpenAddHoliday(dateStr);
            }
          }}
          onViewWish={(hol, y) => {
            setActiveWishHoliday({ holiday: hol, year: y });
          }}
        />
      )}

      {/* 8 Sngi Iew Guide Modal */}
      {showGuide && (
        <MarketGuideModal
          onClose={() => setShowGuide(false)}
          onSelectMarketForFilter={(idx) => setHighlightMarketIdx(idx)}
        />
      )}

      {/* Jingmana / Rules Modal */}
      {showRules && (
        <RulesModal
          onClose={() => setShowRules(false)}
          onOpenHelp={() => setShowCustomerCare(true)}
        />
      )}

      {/* Sngi Iew Market Finder Modal */}
      {showFinder && (
        <MarketFinderModal
          currentYear={currentYear}
          currentMonth={currentMonth}
          onClose={() => setShowFinder(false)}
          onSelectDate={(y, m, d) => {
            setCurrentYear(y);
            setCurrentMonth(m);
            setSelectedDayInfo({ year: y, month: m, day: d });
          }}
        />
      )}

      {/* Holidays List Modal */}
      {showHolidays && (
        <HolidaysModal
          currentYear={currentYear}
          onClose={() => setShowHolidays(false)}
          onSelectDate={(y, m, d) => {
            setCurrentYear(y);
            setCurrentMonth(m);
            setSelectedDayInfo({ year: y, month: m, day: d });
          }}
          onViewWish={(hol, y) => {
            setActiveWishHoliday({ holiday: hol, year: y });
          }}
          customHolidays={calendarHolidays}
          deletedHolidayKeys={deletedHolidayKeys}
          onOpenFirebaseManager={() => setShowHolidayManager(true)}
          onOpenAddHoliday={() => handleOpenAddHoliday()}
          isAdmin={isAdmin}
          currentUserEmail={currentUser?.email || undefined}
          currentUserId={currentUser?.uid || undefined}
          onEditHolidayTitle={editPaidHolidayTitle}
          onDeleteHoliday={deleteHolidayDoc}
          onDeletePrivateNote={deleteNote}
          onTogglePrivateNotify={toggleNoteNotification}
        />
      )}

      {/* Firebase Holiday Manager Modal (Legacy Admin Templates) */}
      {showHolidayManager && (
        <FirebaseHolidayManagerModal
          onClose={() => setShowHolidayManager(false)}
          currentUser={currentUser}
          isAdmin={isAdmin}
          onLogin={async () => { await loginWithGoogle(); }}
          onLogout={logout}
          customHolidays={customHolidays}
          onAddHoliday={addHoliday}
          onUpdateHoliday={updateHoliday}
          onDeleteHoliday={deleteHoliday}
        />
      )}

      {/* Google Play Billing v6 Paywall Modal (1 Pay = 1 Holiday) */}
      {showPaywall && (
        <PaywallModal
          onClose={() => setShowPaywall(false)}
          userEmail={currentUser?.email || ''}
          onPurchaseSuccess={(purchase) => {
            setShowPaywall(false);
            setRecentPurchase(purchase);
            setSlots(billingClient.getSlots());
            setShowAddPaidHoliday(true);
          }}
          onOpenHelpAndComplaint={() => {
            setShowPaywall(false);
            setShowCustomerCare(true);
          }}
          tempSlotsCount={slots.tempSlotsCount}
          permSlotsCount={slots.permSlotsCount}
        />
      )}

      {/* Purchase Success Dialog with Order ID and WhatsApp Chat Support */}
      {recentPurchase && !showAddPaidHoliday && (
        <PurchaseSuccessModal
          purchase={recentPurchase}
          userEmail={currentUser?.email || ''}
          onProceedToAddHoliday={() => {
            setRecentPurchase(null);
            setShowAddPaidHoliday(true);
          }}
          onClose={() => {
            setRecentPurchase(null);
            setShowAddPaidHoliday(true);
          }}
        />
      )}

      {/* Add Holiday / Birthday Form Modal */}
      {showAddPaidHoliday && (
        <AddHolidayFormModal
          onClose={() => {
            setShowAddPaidHoliday(false);
            setAddHolidayPreselectedDate(undefined);
          }}
          tempSlotsCount={slots.tempSlotsCount}
          permSlotsCount={slots.permSlotsCount}
          userEmail={currentUser?.email || ''}
          orderId={recentPurchase?.orderId}
          isAdmin={isAdmin}
          initialDate={addHolidayPreselectedDate}
          onSaveHoliday={async (data) => {
            await addPaidHoliday(data);
            setSlots(billingClient.getSlots());
            setAddHolidayPreselectedDate(undefined);
            if (!isAdmin) {
              setReviewNoticeToast(`"${data.title}": Your holiday is under review, wait for admin approve.`);
              setTimeout(() => {
                setReviewNoticeToast(null);
              }, 8000);
            }
          }}
          onNeedMoreSlots={() => {
            setShowAddPaidHoliday(false);
            setShowPaywall(true);
          }}
          onOpenRules={() => setShowRules(true)}
        />
      )}

      {/* Customer Care: WhatsApp Support (+919366360357), Email, & Report Bad Holiday */}
      {showCustomerCare && (
        <CustomerCareModal
          onClose={() => setShowCustomerCare(false)}
          userEmail={currentUser?.email || ''}
          isAdmin={isAdmin}
          lastOrderId={billingClient.getLastOrderId()}
          allHolidays={allPaidHolidays}
          onSubmitReport={submitHolidayReport}
          onOpenBannerSettings={() => setShowBannerSettings(true)}
          onOpenFireworksSettings={() => setShowFireworksSettings(true)}
          onApproveHoliday={approveHoliday}
          onDenyHoliday={denyHoliday}
          fireworksEnabled={fireworksSettings.enabled}
          fireworksDuration={fireworksSettings.durationSeconds}
        />
      )}

      {/* Privacy Policy Modal */}
      {showPrivacyPolicy && (
        <PrivacyPolicyModal
          onClose={() => setShowPrivacyPolicy(false)}
        />
      )}

      {/* About Us Modal */}
      {showAboutUs && (
        <AboutUsModal
          onClose={() => setShowAboutUs(false)}
          onOpenContactUs={() => {
            setShowAboutUs(false);
            setShowContactUs(true);
          }}
        />
      )}

      {/* Terms and Conditions Modal */}
      {showTerms && (
        <TermsConditionsModal
          onClose={() => setShowTerms(false)}
          onOpenContactUs={() => {
            setShowTerms(false);
            setShowContactUs(true);
          }}
        />
      )}

      {/* Contact Us Modal */}
      {showContactUs && (
        <ContactUsModal
          onClose={() => setShowContactUs(false)}
          defaultEmail={currentUser?.email || ''}
          defaultName={currentUser?.displayName || ''}
        />
      )}

      {/* Articles Modal (15 Cultural Articles) */}
      {showArticles && (
        <ArticlesModal
          onClose={() => setShowArticles(false)}
          onOpenContactUs={() => {
            setShowArticles(false);
            setShowContactUs(true);
          }}
        />
      )}

      {/* Banner Carousel Settings Modal - Only accessible to authorized admins */}
      {showBannerSettings && isAdmin && (
        <BannerSettingsModal
          onClose={() => setShowBannerSettings(false)}
          onSaved={() => {
            const cfg = getBannerConfig();
            setBannerConfig(cfg);
            setShowBanner(isBannerActiveToday(cfg));
          }}
        />
      )}

      {/* Festival Fireworks Settings Modal - Only accessible to authorized admins */}
      {showFireworksSettings && isAdmin && (
        <FireworksSettingsModal
          onClose={() => setShowFireworksSettings(false)}
          initialSettings={fireworksSettings}
          onSave={async (next) => {
            await saveFireworksSettingsToFirestore(next);
            if (next.enabled) {
              setFireworksPreviewNonce((n) => n + 1);
            }
          }}
        />
      )}

      {/* Android Play Console Build & Export Modal */}
      {showAndroidBuild && (
        <AndroidBuildModal
          onClose={() => setShowAndroidBuild(false)}
          sharedUrl="https://ais-pre-ifskr2gibimdmh23zskyjq-536277912342.asia-east1.run.app"
        />
      )}

      {/* Admin Delete Power Modal (muniphawa@gmail.com & niamkhasi@gmail.com) */}
      {showAdminManager && isAdmin && (
        <AdminHolidayManagerModal
          onClose={() => setShowAdminManager(false)}
          currentUserEmail={currentUser?.email || ''}
          allHolidays={allPaidHolidays}
          reports={reports}
          onDeleteHoliday={deleteHolidayDoc}
          onEditHolidayTitle={editPaidHolidayTitle}
        />
      )}

      {/* Automatic & Interactive Holiday Wish Greeting Modal */}
      {activeWishHoliday && (
        <HolidayWishModal
          holiday={activeWishHoliday.holiday}
          year={activeWishHoliday.year}
          onClose={() => setActiveWishHoliday(null)}
        />
      )}

      {/* Widgets Modal - Locked (Coming Soon) for regular users, unlocked for Admin */}
      {showWidgetsModal && (
        <WidgetsModal
          isAdmin={isAdmin}
          onClose={() => setShowWidgetsModal(false)}
        />
      )}

      {/* Upcoming Festivals Modal - Auto-rotates from calendar festival & holiday list */}
      {showUpcomingFestivalsModal && (
        <UpcomingFestivalsModal
          onClose={() => setShowUpcomingFestivalsModal(false)}
          onSelectDate={(y, m, d) => {
            setShowUpcomingFestivalsModal(false);
            setCurrentYear(y);
            setCurrentMonth(m);
            setSelectedDayInfo({ year: y, month: m, day: d });
          }}
          customHolidays={calendarHolidays}
          deletedHolidayKeys={deletedHolidayKeys}
        />
      )}

      {/* Sources & Disclaimer Popup - Only works inside installed app, Chrome uses full website page */}
      {showSourcesDisclaimerModal && isApp && (
        <SourcesDisclaimerModal
          onClose={() => setShowSourcesDisclaimerModal(false)}
        />
      )}

      {/* Settings Modal - Dark Mode & Gradient Theme Colour (Saved locally on device) */}
      {showSettingsModal && (
        <SettingsModal
          onClose={() => setShowSettingsModal(false)}
          darkMode={darkMode}
          onSetDarkMode={(enabled) => {
            setDarkMode(enabled);
            saveDarkModePreference(enabled);
          }}
          activeThemeId={themeId}
          onSetThemeId={(nextThemeId) => {
            setThemeId(nextThemeId);
            saveThemeIdPreference(nextThemeId);
          }}
        />
      )}

      {/* Notification Bell Inbox Modal - Available to all users */}
      {showBellModal && (
        <NotificationBellModal
          onClose={() => setShowBellModal(false)}
          notifications={bellNotifications}
        />
      )}

      {/* Admin Notification Center Modal - Hidden from regular users */}
      {showAdminNotificationModal && isAdmin && (
        <AdminNotificationModal
          onClose={() => setShowAdminNotificationModal(false)}
          customNotifications={adminNotifications}
          autoSettings={autoNotificationSettings}
          customHolidays={customHolidays}
          deletedHolidayKeys={deletedHolidayKeys}
        />
      )}

      {/* Exit App Confirmation Popup (triggered by Back button on Home page) */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-app-dialog-title"
        >
          <div className="fixed inset-0" onClick={handleCancelExit} />
          <div
            className={`relative z-10 w-full max-w-xs rounded-3xl p-5 shadow-2xl border animate-in zoom-in-95 duration-150 text-center space-y-4 ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <h2
              id="exit-app-dialog-title"
              className="text-lg font-black font-display tracking-tight"
            >
              Exit app?
            </h2>
            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              Do you want to leave Khasi Jaintia Calendar?
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleConfirmExit}
                className="py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm text-white shadow-sm hover:opacity-95 transition cursor-pointer"
                style={
                  hasCustomTheme
                    ? { background: activeTheme.gradient, textShadow: '0 1px 2px rgba(0, 0, 0, 0.25)' }
                    : { backgroundColor: '#dc2626' }
                }
              >
                Yes, Exit
              </button>
              <button
                type="button"
                onClick={handleCancelExit}
                className={`py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm border transition cursor-pointer ${
                  darkMode
                    ? 'bg-slate-800 border-slate-600 text-white hover:bg-slate-700'
                    : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-slate-200'
                }`}
              >
                No, Stay
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
