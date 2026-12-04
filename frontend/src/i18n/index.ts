/**
 * Internationalisation with i18next, the de-facto standard for React apps
 * (react-i18next for hooks, i18next-browser-languagedetector for detection).
 *
 * - Copy lives in JSON files per language (locales/en.json is the source),
 *   the format translation platforms such as Crowdin or Lokalise import.
 * - Keys are type-checked (see i18next.d.ts): `t('upload.titel')` is a
 *   compile error. A unit test checks that ja.json has every key of en.json.
 * - Plurals use i18next's CLDR suffixes: `ready_one` / `ready_other` in
 *   English; Japanese has no plural forms, so only `_other`.
 * - Both languages are bundled (it's only text), so switching is instant.
 */
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next, useTranslation } from 'react-i18next'

import { detectionOptions, LOCALES, timeZoneDetector, type Locale } from './detect'
import en from './locales/en.json'
import ja from './locales/ja.json'

export const resources = { en: { translation: en }, ja: { translation: ja } } as const

const detector = new LanguageDetector()
detector.addDetector(timeZoneDetector)

void i18n
  .use(detector)
  .use(initReactI18next)
  .init({
    resources,
    supportedLngs: [...LOCALES],
    fallbackLng: 'en',
    load: 'languageOnly',
    interpolation: { escapeValue: false }, // React already escapes output
    detection: detectionOptions,
  })

// Keep <html lang> and the tab title in sync: screen readers and the
// browser's font fallback for Japanese glyphs both rely on `lang`.
const syncDocument = (lng: string) => {
  document.documentElement.lang = lng
  document.title = i18n.t('meta.title')
}
syncDocument(i18n.resolvedLanguage ?? 'en')
i18n.on('languageChanged', syncDocument)

/** The active locale, narrowed to the ones we ship. */
export function useLocale(): Locale {
  const { i18n: instance } = useTranslation()
  return (instance.resolvedLanguage ?? 'en') as Locale
}

export default i18n
