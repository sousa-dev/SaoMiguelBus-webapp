// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

// A German browser that visited before the fix: the old bug left `smb_locale=pt` behind.
Object.defineProperty(window.navigator, 'languages', { value: ['de-DE', 'de', 'en'], configurable: true });
Object.defineProperty(window.navigator, 'language', { value: 'de-DE', configurable: true });
window.localStorage.setItem('smb_locale', 'pt');

const i18n = (await import('@/lib/i18n')).default;

describe('language detection', () => {
  it('serves the browser language instead of forcing the default', async () => {
    await new Promise<void>((resolve) => {
      if (i18n.isInitialized) resolve();
      else i18n.on('initialized', () => resolve());
    });
    expect(i18n.resolvedLanguage).toBe('de');
    expect(window.localStorage.getItem('smb_lang')).toBe('de');
    expect(window.localStorage.getItem('smb_locale')).toBeNull();
  });
});
