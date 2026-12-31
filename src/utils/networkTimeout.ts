/**
 * Small startup performance & resilience helpers:
 * - withTimeout: ensures slow/hung online requests never stall the app
 * - runAfterFirstPaint: defers background network work until after calendar paints
 */

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label = 'Request'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function runAfterFirstPaint(fn: () => void, delayMs = 300): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let cancelled = false;
  let timerId: number | null = null;
  let rafId: number | null = null;

  rafId = window.requestAnimationFrame(() => {
    if (cancelled) return;
    timerId = window.setTimeout(() => {
      if (cancelled) return;
      fn();
    }, delayMs);
  });

  return () => {
    cancelled = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
    }
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  };
}
