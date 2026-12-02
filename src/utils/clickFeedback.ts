/**
 * Universal Click & Touch Feedback Utility
 * 
 * Provides smooth, native-app style button shrink and color flash feedback
 * on any clicked button, option, link, or interactive element.
 */

export function initClickFeedback(): void {
  if (typeof window === 'undefined') return;

  // Prevent multiple initializations
  if ((window as unknown as { __appClickFeedbackInitialized?: boolean }).__appClickFeedbackInitialized) {
    return;
  }
  (window as unknown as { __appClickFeedbackInitialized?: boolean }).__appClickFeedbackInitialized = true;

  let activeElement: HTMLElement | null = null;
  let activeTimer: number | null = null;
  let pressStartTime = 0;

  const clearFeedback = () => {
    if (!activeElement) return;
    const el = activeElement;
    activeElement = null;

    if (activeTimer) {
      window.clearTimeout(activeTimer);
      activeTimer = null;
    }

    const elapsed = Date.now() - pressStartTime;
    const minDisplayTime = 160; // minimum duration so quick taps produce visible feedback
    const remainingTime = Math.max(0, minDisplayTime - elapsed);

    setTimeout(() => {
      el.classList.remove('app-click-feedback-active');
    }, remainingTime);
  };

  window.addEventListener('pointerdown', (e: PointerEvent) => {
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget) return;

    const clickable = rawTarget.closest(
      'button, [role="button"], a, select, input[type="button"], input[type="submit"], input[type="radio"], input[type="checkbox"], [role="tab"], .cursor-pointer, [data-clickable]'
    ) as HTMLElement | null;

    if (!clickable) return;

    // Avoid shrinking modals or whole dialog backdrops
    if (clickable.matches('[role="dialog"], [aria-modal="true"], .fixed.inset-0')) {
      return;
    }

    // Clear previous if any
    if (activeElement && activeElement !== clickable) {
      activeElement.classList.remove('app-click-feedback-active');
    }

    activeElement = clickable;
    pressStartTime = Date.now();
    clickable.classList.add('app-click-feedback-active');

    // Safety timeout in case pointerup is cancelled or dragged outside
    if (activeTimer) window.clearTimeout(activeTimer);
    activeTimer = window.setTimeout(clearFeedback, 500);
  }, { passive: true, capture: true });

  window.addEventListener('pointerup', clearFeedback, { passive: true });
  window.addEventListener('pointercancel', clearFeedback, { passive: true });
}
