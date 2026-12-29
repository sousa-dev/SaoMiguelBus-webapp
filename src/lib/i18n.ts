import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import de from '@/locales/de.json';
import en from '@/locales/en.json';
import es from '@/locales/es.json';
import fr from '@/locales/fr.json';
import it from '@/locales/it.json';
import pt from '@/locales/pt.json';
import uk from '@/locales/uk.json';
import zh from '@/locales/zh.json';

export const FALLBACK_LOCALE = 'pt';

export const SUPPORTED_LOCALES = ['pt', 'en', 'de', 'es', 'fr', 'it', 'uk', 'zh'] as const;

export const LANGUAGE_NAMES: Record<string, string> = {
  pt: 'Português',
  en: 'English',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  uk: 'Українська',
  zh: '中文',
};

/** Where the visitor's language is remembered. */
export const LOCALE_STORAGE_KEY = 'smb_lang';
/**
 * The key used until the detection fix. A check that ran before detection had finished
 * saved `pt` under it for every visitor, whatever their browser language.
 */
export const LEGACY_LOCALE_STORAGE_KEY = 'smb_locale';

/**
 * Carries a real language choice over from the legacy key and drops the rest. A legacy
 * `pt` cannot be told apart from the value the old bug wrote, so it is discarded and the
 * browser language decides again (Portuguese browsers still get Portuguese). Any other
 * value was picked by the visitor in the language menu, so it is kept.
 */
export function migrateLegacyLocale(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): void {
  const legacy = storage.getItem(LEGACY_LOCALE_STORAGE_KEY);
  if (legacy == null) return;
  if (legacy !== FALLBACK_LOCALE && storage.getItem(LOCALE_STORAGE_KEY) == null) {
    storage.setItem(LOCALE_STORAGE_KEY, legacy);
  }
  storage.removeItem(LEGACY_LOCALE_STORAGE_KEY);
}

try {
  if (typeof localStorage !== 'undefined') migrateLegacyLocale(localStorage);
} catch {
  // Storage blocked (private mode, embedded webview): detection falls back to the browser language.
}

const resources = {
  pt: { translation: pt },
  en: { translation: en },
  de: { translation: de },
  es: { translation: es },
  fr: { translation: fr },
  it: { translation: it },
  uk: { translation: uk },
  zh: { translation: zh },
};

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    // Every locale is bundled, so nothing needs to load: initialise in this tick, so the
    // detected language is already set when the first component (or test) reads it.
    initAsync: false,
    fallbackLng: FALLBACK_LOCALE,
    supportedLngs: SUPPORTED_LOCALES as unknown as string[],
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LOCALE_STORAGE_KEY,
      caches: ['localStorage'],
      // `de-DE` -> `de`: the app's locales are language-only, and `i18n.language` is what
      // the language menu compares against and what analytics reports.
      convertDetectedLanguage: (lng: string) => lng.split('-')[0].toLowerCase(),
    },
  });

// No "is the language supported?" check that forces the default here: one that ran before
// `init` had resolved overwrote the detected language with `pt` for every visitor.
// `supportedLngs` + `fallbackLng` already cover a browser language with no translation.

export default i18n;
