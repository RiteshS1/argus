/**
 * Language detection settings for i18next-browser-languagedetector.
 *
 * Order of precedence (first supported language wins):
 *   1. localStorage: a choice made earlier with the EN / 日本語 toggle;
 *   2. navigator: the browser's preferred languages, which reflect the
 *      visitor's OS and region settings (this is how "the country where
 *      it's viewed" is known without a geolocation service);
 *   3. timeZone: our own small detector, a hint for Japanese devices whose
 *      browser is set to English;
 *   then i18next's fallbackLng, English.
 */
import type { CustomDetector } from 'i18next-browser-languagedetector'

export const LOCALES = ['en', 'ja'] as const
export type Locale = (typeof LOCALES)[number]
export const STORAGE_KEY = 'argus.locale'

/** Pure, so it is unit-tested: an IANA time zone → a locale hint (or none). */
export function localeFromTimeZone(timeZone: string | undefined): Locale | undefined {
  return timeZone === 'Asia/Tokyo' ? 'ja' : undefined
}

/** Plugs `localeFromTimeZone` into the detector's lookup chain. */
export const timeZoneDetector: CustomDetector = {
  name: 'timeZone',
  lookup: () => localeFromTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone),
}

export const detectionOptions = {
  order: ['localStorage', 'navigator', 'timeZone'],
  lookupLocalStorage: STORAGE_KEY,
  caches: ['localStorage'], // remember the language across visits
  convertDetectedLanguage: (lng: string) => lng.split('-')[0], // "ja-JP" → "ja"
}
