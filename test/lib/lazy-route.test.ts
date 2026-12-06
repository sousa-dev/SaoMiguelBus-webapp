import { afterEach, describe, expect, it, vi } from 'vitest';

import { isChunkLoadError, reloadOnceForChunkError } from '@/lib/lazy-route';

function stubBrowser(session: Map<string, string> | null) {
  const reload = vi.fn();
  vi.stubGlobal('window', { location: { reload } });
  vi.stubGlobal(
    'sessionStorage',
    session
      ? {
          getItem: (key: string) => session.get(key) ?? null,
          setItem: (key: string, value: string) => session.set(key, value),
        }
      : {
          getItem: () => {
            throw new DOMException('denied', 'SecurityError');
          },
        },
  );
  return reload;
}

afterEach(() => vi.unstubAllGlobals());

describe('lazy route chunk errors (AIssue #18016)', () => {
  it('recognises each browser’s chunk error', () => {
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js')),
    ).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true);
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
  });

  it('reloads once, then lets the error through', () => {
    const reload = stubBrowser(new Map());
    expect(reloadOnceForChunkError(1_000_000)).toBe(true);
    expect(reloadOnceForChunkError(1_010_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadOnceForChunkError(1_100_000)).toBe(true);
  });

  it('never reloads when the guard cannot be stored', () => {
    const reload = stubBrowser(null);
    expect(reloadOnceForChunkError()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
