import { useState, useEffect, useRef, useCallback } from 'react';

interface UseBackExitGuardOptions {
  currentPath: string;
  overlayCount: number;
  onCloseTopOverlay: () => void;
  onNavigateHome: () => void;
}

interface UseBackExitGuardResult {
  showLeaveDialog: boolean;
  stayOnApp: () => void;
}

const GUARD_KEY = 'kjGuard';
const AUTO_CLOSE_MS = 3000;

function currentUrl(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

export function useBackExitGuard({
  currentPath,
  overlayCount,
  onCloseTopOverlay,
  onNavigateHome,
}: UseBackExitGuardOptions): UseBackExitGuardResult {
  const [showLeaveDialog, setShowLeaveDialog] = useState<boolean>(false);

  const currentPathRef = useRef<string>(currentPath);
  const overlayCountRef = useRef<number>(overlayCount);
  const prevOverlayCountRef = useRef<number>(overlayCount);
  const showLeaveDialogRef = useRef<boolean>(showLeaveDialog);
  const onCloseTopOverlayRef = useRef(onCloseTopOverlay);
  const onNavigateHomeRef = useRef(onNavigateHome);
  const initializedRef = useRef<boolean>(false);
  const skipNextPopRef = useRef<number>(0);
  const autoCloseTimerRef = useRef<number | null>(null);
  const skipResetTimerRef = useRef<number | null>(null);

  currentPathRef.current = currentPath;
  overlayCountRef.current = overlayCount;
  showLeaveDialogRef.current = showLeaveDialog;
  onCloseTopOverlayRef.current = onCloseTopOverlay;
  onNavigateHomeRef.current = onNavigateHome;

  const clearAutoCloseTimer = useCallback(() => {
    if (autoCloseTimerRef.current !== null) {
      window.clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
  }, []);

  // Re-arm the single homepage history trap strictly once: [base] -> [base, trap]
  const reArmTrap = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (currentPathRef.current !== '/' || overlayCountRef.current > 0) return;
    if (window.history.state?.[GUARD_KEY] === 'trap') return;
    window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
  }, []);

  const stayOnApp = useCallback(() => {
    clearAutoCloseTimer();
    setShowLeaveDialog(false);
    reArmTrap();
  }, [clearAutoCloseTimer, reArmTrap]);

  // Single back-button trap handler for the whole app (no duplicates, no Yes/Exit).
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!initializedRef.current) {
      initializedRef.current = true;
      if (currentPathRef.current === '/' && overlayCountRef.current === 0) {
        const state = window.history.state;
        if (state?.[GUARD_KEY] === 'base') {
          window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
        } else if (state?.[GUARD_KEY] !== 'trap') {
          window.history.replaceState({ [GUARD_KEY]: 'base' }, '', currentUrl());
          window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
        }
      }
    }

    const handlePopState = () => {
      // Ignore synthetic popstate fired when removing an orphaned overlay entry on X close.
      if (skipNextPopRef.current > 0) {
        skipNextPopRef.current -= 1;
        return;
      }

      // While leave popup is open, NEVER intercept, NEVER pushState, NEVER close popup.
      // Let natural TWA back exit immediately.
      if (showLeaveDialogRef.current) {
        return;
      }

      // 1. If a modal/overlay is open, close only the topmost one (no leave popup).
      if (overlayCountRef.current > 0) {
        onCloseTopOverlayRef.current();
        return;
      }

      // 2. If on a sub-page, go back to homepage (no leave popup).
      if (currentPathRef.current !== '/') {
        onNavigateHomeRef.current();
        return;
      }

      // 3. First Back press on homepage: show popup and do NOT pushState again so the
      //    second Back press naturally leaves the TWA immediately.
      setShowLeaveDialog(true);
      clearAutoCloseTimer();
      autoCloseTimerRef.current = window.setTimeout(() => {
        autoCloseTimerRef.current = null;
        setShowLeaveDialog(false);
        reArmTrap();
      }, AUTO_CLOSE_MS);
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      clearAutoCloseTimer();
      if (skipResetTimerRef.current !== null) {
        window.clearTimeout(skipResetTimerRef.current);
        skipResetTimerRef.current = null;
      }
    };
  }, [clearAutoCloseTimer, reArmTrap]);

  // Keep history stack strictly aligned with open overlays so closing a modal via X
  // never leaves an extra entry between [trap] and [base].
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prev = prevOverlayCountRef.current;
    prevOverlayCountRef.current = overlayCount;

    if (overlayCount > prev) {
      if (showLeaveDialogRef.current) {
        clearAutoCloseTimer();
        setShowLeaveDialog(false);
      }
      for (let i = prev; i < overlayCount; i++) {
        window.history.pushState({ [GUARD_KEY]: 'overlay' }, '', currentUrl());
      }
    } else if (overlayCount < prev) {
      // If modal was closed via X button (not Back press), the top history entry is still 'overlay'.
      if (window.history.state?.[GUARD_KEY] === 'overlay') {
        const diff = prev - overlayCount;
        skipNextPopRef.current += 1;
        window.history.go(-diff);
        if (skipResetTimerRef.current !== null) {
          window.clearTimeout(skipResetTimerRef.current);
        }
        skipResetTimerRef.current = window.setTimeout(() => {
          skipResetTimerRef.current = null;
          if (skipNextPopRef.current > 0) {
            skipNextPopRef.current -= 1;
          }
        }, 250);
      }
    }
  }, [overlayCount, clearAutoCloseTimer]);

  return { showLeaveDialog, stayOnApp };
}
