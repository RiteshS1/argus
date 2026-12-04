import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { Marquee } from '../../components/ui/Marquee'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useLocale } from '../../i18n'
import { splitForReveal } from '../../lib/text'
import { Specimens } from './Specimens'

const EASE = [0.22, 1, 0.36, 1] as const // fast out, gentle settle

/**
 * Hero: the headline rises word by word, then the figure below it shows
 * the product doing its job on four real photos (the page's one
 * orchestrated entrance; everything after this is scroll-driven).
 */
export function Hero() {
  const { t } = useTranslation()
  const locale = useLocale()
  const still = useReducedMotion()
  const rise = (delay: number) =>
    still ? {} : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay, ease: EASE } }

  return (
    <section id="top" className="relative">
      <div className="mx-auto max-w-[90rem] px-4 pb-16 pt-28 sm:px-8 lg:pt-32">
        <h1 key={locale} className="font-display display-wide max-w-6xl text-[clamp(2.6rem,7.4vw,7.6rem)] leading-[0.9]">
          {splitForReveal(t('hero.title'), locale).map((word, i) => (
            // Each word slides up from behind its own clipping box.
            <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-top">
              <motion.span
                className="inline-block whitespace-pre"
                initial={still ? false : { y: '105%' }}
                animate={{ y: 0 }}
                transition={{ duration: 0.9, delay: 0.1 + i * 0.07, ease: EASE }}
              >
                {word}
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.div {...rise(0.6)} className="mt-10 grid gap-8 border-t border-rule pt-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <p className="max-w-2xl text-lg leading-relaxed text-paper/80">{t('hero.body')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/app" className="btn-primary">
              {t('hero.primary')}
            </Link>
            <a href="#how" className="btn-ghost">
              {t('hero.secondary')}
            </a>
          </div>
        </motion.div>

        <motion.figure {...rise(0.9)} className="mt-14">
          <Specimens />
          <figcaption className="mt-6 grid gap-2 border-t border-rule pt-4 text-sm text-mist sm:grid-cols-[6rem_1fr]">
            <span className="font-mono text-paper">{t('hero.figure')}</span>
            <span className="max-w-3xl">
              {t('hero.caption')} <span className="text-mist/70">{t('hero.credit')}</span>
            </span>
          </figcaption>
        </motion.figure>
      </div>
      <Marquee items={t('marquee', { returnObjects: true })} />
    </section>
  )
}
