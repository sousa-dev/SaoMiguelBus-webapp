import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserLocalStorage, webStorage } from '@/lib/persist-storage';
import { getOrCreateSessionId } from '@/lib/session';

/** A window whose `localStorage` getter throws, as Chrome does when site data is blocked. */
function blockStorage() {
  const win = { addEventListener: () => {}, removeEventListener: () => {} };
  Object.defineProperty(win, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException(
        "Failed to read the 'localStorage' property from 'Window': Access is denied for this document.",
        'SecurityError',
      );
    },
  });
  vi.stubGlobal('window', win);
  // `localStorage` as a bare global resolves to the same throwing getter in a browser.
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => (win as { localStorage: Storage }).localStorage,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe('blocked localStorage (AIssue #18017–#18019)', () => {
  it('browserLocalStorage returns null instead of throwing', () => {
    blockStorage();
    expect(() => browserLocalStorage()).not.toThrow();
    expect(browserLocalStorage()).toBeNull();
  });

  it('webStorage falls back to memory for the page', () => {
    blockStorage();
    const storage = webStorage();
    storage.setItem('k', 'v');
    expect(storage.getItem('k')).toBe('v');
    expect(webStorage().getItem('k')).toBe('v');
    storage.removeItem('k');
    expect(storage.getItem('k')).toBeNull();
  });

  it('keeps a value whose write fails (quota) for the page', () => {
    const backing = new Map<string, string>([['q', 'old']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => backing.get(key) ?? null,
        setItem: () => {
          throw new DOMException('quota', 'QuotaExceededError');
        },
        removeItem: (key: string) => backing.delete(key),
      },
    });
    const storage = webStorage();
    storage.setItem('q', 'new');
    expect(storage.getItem('q')).toBe('new');
  });

  it('the session id stays stable when storage is blocked', () => {
    blockStorage();
    expect(getOrCreateSessionId()).toBe(getOrCreateSessionId());
  });

  it('the analytics queue no longer throws', async () => {
    blockStorage();
    const { loadAnalyticsQueue, setAnalyticsQueueStorageForTests } = await import('@/lib/analytics-queue');
    setAnalyticsQueueStorageForTests(null);
    await expect(loadAnalyticsQueue()).resolves.toEqual([]);
  });
});
