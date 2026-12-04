/**
 * Pick the starting language. Pure (inputs in, locale out) so it is
 * unit-tested without a browser.
 *
 * Order of precedence:
 *   1. a choice the visitor made earlier with the toggle (saved locally);
 *   2. the browser's preferred languages, which reflect the visitor's OS
 *      and region settings (this is how "the country where it's viewed"
 *      is known without asking a geolocation service);
 *   3. the time zone, as a hint for Japanese devices set to English;
 *   4. English.
 */
export const LOCALES = ['en', 'ja'] as const
export type Locale = (typeof LOCALES)[number]

const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale)

export function detectLocale(input: {
  saved: string | null
  languages: readonly string[]
  timeZone: string | undefined
}): Locale {
  if (isLocale(input.saved)) return input.saved
  for (const tag of input.languages) {
    const base = tag.toLowerCase().split('-')[0] // "ja-JP" → "ja"
    if (isLocale(base)) return base
  }
  if (input.timeZone === 'Asia/Tokyo') return 'ja'
  return 'en'
}
