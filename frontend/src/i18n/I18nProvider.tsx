/**
 * Tiny i18n layer: a React context holding the current locale and its
 * dictionary. No library needed for two languages; the dictionaries are
 * plain typed objects, so a missing translation fails the build.
 *
 * Japanese is bundled too (it is only text), so switching is instant.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { I18nContext } from './context'
import { detectLocale, type Locale } from './detect'
import en, { type Dict } from './en'
import ja from './ja'

const DICTS: Record<Locale, Dict> = { en, ja }
const STORAGE_KEY = 'argus.locale'

/** localStorage can throw (private mode, blocked storage); never let that break the page. */
function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function initialLocale(): Locale {
  return detectLocale({
    saved: readSaved(),
    languages: navigator.languages ?? [navigator.language],
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next) // remember an explicit choice
    } catch {
      // Not saved; the choice still applies for this visit.
    }
  }, [])

  // Keep <html lang> and the tab title in sync: screen readers and the
  // browser's font fallback for Japanese glyphs both rely on `lang`.
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = DICTS[locale].meta.title
  }, [locale])

  const value = useMemo(() => ({ locale, t: DICTS[locale], setLocale }), [locale, setLocale])
  return <I18nContext value={value}>{children}</I18nContext>
}
