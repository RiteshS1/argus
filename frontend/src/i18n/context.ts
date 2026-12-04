import { createContext, use } from 'react'

import type { Locale } from './detect'
import type { Dict } from './en'

export interface I18n {
  locale: Locale
  t: Dict
  setLocale: (l: Locale) => void
}

export const I18nContext = createContext<I18n | null>(null)

/** The current locale and its dictionary: `const { t } = useI18n()`. */
export function useI18n(): I18n {
  const ctx = use(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
