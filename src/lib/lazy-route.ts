import { type ComponentType, lazy } from 'react';

const RELOAD_KEY = 'smb_chunk_reload_at';
/** One automatic reload per window: a chunk that still fails right after a reload is a real error. */
const RELOAD_WINDOW_MS = 60_000;

/** The message each browser gives a failed `import()` of a code-split chunk. */
const CHUNK_ERROR_PATTERNS = [
  /Importing a module script failed/i, // Safari, and every iOS browser (WebKit)
  /Failed to fetch dynamically imported module/i, // Chromium
  /error loading dynamically imported module/i, // Firefox
  /Unable to preload CSS/i, // Vite's preload helper
];

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

/**
 * Reloads the page once so it fetches the current build. Returns false (and does nothing) when
 * the page already reloaded for this a moment ago, or when the guard cannot be stored: without
 * it a chunk that is really missing would reload forever.
 */
export function reloadOnceForChunkError(now = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (now - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * `React.lazy` for a route. Every deploy replaces the hashed chunks, so a tab opened before it
 * asks for files that no longer exist, and a flaky network can drop the request too; both reject
 * with a chunk error (AIssue #18016, `/transit/live` on iOS). Browsers cache a failed module
 * import, so retrying in place does not help: reload once to get the new build instead, and
 * let the error reach the route's error boundary only if that already happened.
 */
// Same constraint as React.lazy's own signature.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyRoute<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy<T>(async () => {
    try {
      return await load();
    } catch (error) {
      if (isChunkLoadError(error) && reloadOnceForChunkError()) {
        // Keep the Suspense fallback on screen while the page reloads.
        return new Promise<never>(() => {});
      }
      throw error;
    }
  });
}
