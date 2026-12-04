import { motion } from 'motion/react'
import { lazy, Suspense, useRef } from 'react'
import { Link } from 'react-router'

import { Marquee } from '../../components/ui/Marquee'
import { useInView } from '../../hooks/useInView'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useI18n } from '../../i18n'
import { splitForReveal } from '../../lib/text'

// three.js is large; load the 3D scene in its own chunk so the text paints first.
const EyeSphere = lazy(() => import('../../components/three/EyeSphere'))

const EASE = [0.22, 1, 0.36, 1] as const // fast out, gentle settle

/**
 * Hero: the headline rises word by word while the hundred eyes open one by
 * one: the page's single orchestrated entrance.
 */
export function Hero() {
  const { t, locale } = useI18n()
  const still = useReducedMotion()
  const stage = useRef<HTMLDivElement>(null)
  const visible = useInView(stage)

  return (
    <section id="top" className="relative flex min-h-svh flex-col">
      <div className="mx-auto grid w-full max-w-[90rem] flex-1 items-center gap-6 px-4 pb-10 pt-24 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
        <div className="order-2 lg:order-1">
          <h1 key={locale} className="font-display display-wide text-[clamp(2.75rem,7.2vw,7rem)] leading-[0.92]">
            {splitForReveal(t.hero.title, locale).map((word, i) => (
              // Each word slides up from behind its own clipping box.
              <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-top">
                <motion.span
                  className="inline-block whitespace-pre"
                  initial={still ? false : { y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.07, ease: EASE }}
                >
                  {word}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.div
            initial={still ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7, ease: EASE }}
          >
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-paper/80">{t.hero.body}</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/app" className="btn-primary">
                {t.hero.primary}
              </Link>
              <a href="#how" className="btn-ghost">
                {t.hero.secondary}
              </a>
            </div>
            <p className="mt-8 font-mono text-sm text-mist">
              {t.hero.hint}
              <span aria-hidden="true" className="ml-1 inline-block h-4 w-2 translate-y-0.5 animate-blink-caret bg-amber" />
            </p>
          </motion.div>
        </div>

        <div ref={stage} className="order-1 mx-auto aspect-square w-full max-w-[min(40rem,80svh)] lg:order-2">
          <Suspense fallback={null}>
            <EyeSphere still={still} paused={!visible} label={t.hero.sceneLabel} />
          </Suspense>
        </div>
      </div>
      <Marquee items={t.marquee} />
    </section>
  )
}
