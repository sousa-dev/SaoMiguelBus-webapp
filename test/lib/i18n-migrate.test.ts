import { describe, expect, it } from 'vitest';

import { LEGACY_LOCALE_STORAGE_KEY, LOCALE_STORAGE_KEY, migrateLegacyLocale } from '@/lib/i18n';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('migrateLegacyLocale', () => {
  // The old bug saved `pt` for every visitor, so a legacy `pt` says nothing about the visitor.
  it('drops a legacy pt so the browser language decides again', () => {
    const storage = memoryStorage({ [LEGACY_LOCALE_STORAGE_KEY]: 'pt' });
    migrateLegacyLocale(storage);
    expect(storage.data.has(LEGACY_LOCALE_STORAGE_KEY)).toBe(false);
    expect(storage.data.has(LOCALE_STORAGE_KEY)).toBe(false);
  });

  it('keeps a language the visitor picked themselves', () => {
    const storage = memoryStorage({ [LEGACY_LOCALE_STORAGE_KEY]: 'de' });
    migrateLegacyLocale(storage);
    expect(storage.data.get(LOCALE_STORAGE_KEY)).toBe('de');
    expect(storage.data.has(LEGACY_LOCALE_STORAGE_KEY)).toBe(false);
  });

  it('never overwrites a choice already saved under the new key', () => {
    const storage = memoryStorage({ [LEGACY_LOCALE_STORAGE_KEY]: 'de', [LOCALE_STORAGE_KEY]: 'fr' });
    migrateLegacyLocale(storage);
    expect(storage.data.get(LOCALE_STORAGE_KEY)).toBe('fr');
  });

  it('does nothing for a first-time visitor', () => {
    const storage = memoryStorage();
    migrateLegacyLocale(storage);
    expect(storage.data.size).toBe(0);
  });
});
