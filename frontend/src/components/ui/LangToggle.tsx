import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'

import { useLocale } from '../../i18n'
import { LOCALES } from '../../i18n/detect'

const SHORT = { en: 'EN', ja: '日本語' } as const

/**
 * EN / 日本語 switch. A segmented control: the accent block slides to the
 * active language (shared `layoutId` lets Motion animate between buttons).
 */
export function LangToggle() {
  const { t, i18n } = useTranslation()
  const locale = useLocale()
  // changeLanguage also caches the choice in localStorage (detector `caches`).
  const setLocale = (l: string) => void i18n.changeLanguage(l)
  return (
    <div role="group" aria-label={t('common.switchLanguage')} translate="no" className="flex border border-paper/60 text-sm">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`relative px-3 py-1 transition-colors ${locale === l ? 'text-ink' : 'text-paper hover:text-accent'}`}
        >
          {locale === l && (
            <motion.span layoutId="lang-pill" className="absolute inset-0 bg-accent" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          )}
          <span className="relative">{SHORT[l]}</span>
        </button>
      ))}
    </div>
  )
}
