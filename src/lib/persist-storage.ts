import type { StateStorage } from 'zustand/middleware';

/**
 * The page's `localStorage`, or null when it has none or the browser denies access to it.
 *
 * `typeof localStorage` is not a safe check: when storage is blocked (site data disabled,
 * some in-app browsers and sandboxed frames) merely reading the property throws a
 * `SecurityError` (AIssue #18017–#18019, where it escaped from the analytics queue).
 */
export function browserLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

const memory = new Map<string, string>();
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => {
    memory.set(name, value);
  },
  removeItem: (name) => {
    memory.delete(name);
  },
};

/**
 * `localStorage` when the page can use it, otherwise an in-memory map that lasts until the page
 * is closed. Keeps zustand's persist middleware (and the analytics queue) working when storage
 * is blocked, and silent during prerendering and node-environment tests.
 */
export function webStorage(): StateStorage {
  const storage = browserLocalStorage();
  if (!storage) return memoryStorage;
  return {
    getItem: (name) => {
      // A value that could not be written (see setItem) is newer than the stored one.
      if (memory.has(name)) return memory.get(name) ?? null;
      try {
        return storage.getItem(name);
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        storage.setItem(name, value);
        memory.delete(name);
      } catch {
        // Quota exceeded or access revoked mid-session: keep the value for this page.
        memoryStorage.setItem(name, value);
      }
    },
    removeItem: (name) => {
      try {
        storage.removeItem(name);
      } catch {
        /* ignore */
      }
      memoryStorage.removeItem(name);
    },
  };
}
