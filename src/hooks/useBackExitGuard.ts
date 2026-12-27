import { useState, useEffect, useRef, useCallback } from 'react';

interface UseBackExitGuardOptions {
  currentPath: string;
  overlayCount: number;
  onCloseTopOverlay: () => void;
  onNavigateHome: () => void;
}

interface UseBackExitGuardResult {
  showExitDialog: boolean;
  confirmExit: () => void;
  cancelExit: () => void;
}

const GUARD_KEY = 'kjGuard';

function currentUrl(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

export function useBackExitGuard({
  currentPath,
  overlayCount,
  onCloseTopOverlay,
  onNavigateHome,
}: UseBackExitGuardOptions): UseBackExitGuardResult {
  const [showExitDialog, setShowExitDialog] = useState<boolean>(false);

  const currentPathRef = useRef<string>(currentPath);
  const overlayCountRef = useRef<number>(overlayCount);
  const prevOverlayCountRef = useRef<number>(overlayCount);
  const showExitDialogRef = useRef<boolean>(showExitDialog);
  const onCloseTopOverlayRef = useRef(onCloseTopOverlay);
  const onNavigateHomeRef = useRef(onNavigateHome);
  const initializedRef = useRef<boolean>(false);

  currentPathRef.current = currentPath;
  overlayCountRef.current = overlayCount;
  showExitDialogRef.current = showExitDialog;
  onCloseTopOverlayRef.current = onCloseTopOverlay;
  onNavigateHomeRef.current = onNavigateHome;

  const armTrap = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (currentPathRef.current !== '/' || overlayCountRef.current > 0) return;
    if (window.history.state?.[GUARD_KEY] === 'trap') return;
    window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
  }, []);

  // Initialize trap once on homepage and register a single popstate listener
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

    // Push one gesture-backed trap entry on first user tap so Chrome Android
    // does not skip the homepage history guard on Back press.
    const handleFirstGesture = () => {
      if (currentPathRef.current === '/' && overlayCountRef.current === 0) {
        window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
      }
    };

    const handlePopState = () => {
      // If exit dialog is already open, close it and keep the trap armed.
      if (showExitDialogRef.current) {
        setShowExitDialog(false);
        armTrap();
        return;
      }

      // If any modal/overlay is open, close only the topmost one (no exit popup).
      if (overlayCountRef.current > 0) {
        onCloseTopOverlayRef.current();
        return;
      }

      // If on a sub-page, return to homepage (no exit popup) and arm trap.
      if (currentPathRef.current !== '/') {
        onNavigateHomeRef.current();
        if (window.location.pathname === '/' && window.history.state?.[GUARD_KEY] !== 'trap') {
          window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
        }
        return;
      }

      // On homepage with no overlay open: ALWAYS ask before exiting and keep trap armed.
      if (window.history.state?.[GUARD_KEY] !== 'trap') {
        window.history.pushState({ [GUARD_KEY]: 'trap' }, '', currentUrl());
      }
      setShowExitDialog(true);
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [armTrap]);

  // Push one history entry when a new overlay/modal opens (never call history.go on X close).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prev = prevOverlayCountRef.current;
    prevOverlayCountRef.current = overlayCount;

    if (overlayCount > prev) {
      window.history.pushState({ [GUARD_KEY]: 'overlay' }, '', currentUrl());
    } else if (overlayCount === 0 && currentPath === '/' && !showExitDialog) {
      armTrap();
    }
  }, [overlayCount, currentPath, showExitDialog, armTrap]);

  // Ensure homepage trap is armed whenever user lands on '/' without overlays.
  useEffect(() => {
    if (currentPath === '/' && overlayCount === 0 && !showExitDialog) {
      armTrap();
    }
  }, [currentPath, overlayCount, showExitDialog, armTrap]);

  const cancelExit = useCallback(() => {
    setShowExitDialog(false);
    armTrap();
  }, [armTrap]);

  const confirmExit = useCallback(() => {
    setShowExitDialog(false);
    if (typeof window === 'undefined') return;

    // Prefer native wrapper exit bridges if available.
    const win = window as unknown as {
      Android?: { exitApp?: () => void };
      AndroidInterface?: { exitApp?: () => void };
    };
    const nav = navigator as unknown as {
      app?: { exitApp?: () => void };
    };

    if (typeof win.Android?.exitApp === 'function') {
      win.Android.exitApp();
      return;
    }
    if (typeof win.AndroidInterface?.exitApp === 'function') {
      win.AndroidInterface.exitApp();
      return;
    }
    if (typeof nav.app?.exitApp === 'function') {
      nav.app.exitApp();
      return;
    }

    // Never call history.back() — that returns to homepage and breaks the trap.
    try {
      window.close();
    } catch {
      // Host browser may restrict script-initiated window close.
    }

    // Keep the homepage trap armed so if the host blocks window.close(),
    // the next Back press still triggers the exit confirmation popup.
    armTrap();
  }, [armTrap]);

  return { showExitDialog, confirmExit, cancelExit };
}
