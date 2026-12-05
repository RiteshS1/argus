import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { prewarm } from '../lib/api'

const SECTIONS = ['cv', 'decision', 'uses', 'built', 'limits'] as const

/** Stripe colour per stack layer, reusing the studio's actor colours. */
const LAYER_STRIPE = ['border-l-human', 'border-l-mist', 'border-l-cv', 'border-l-ml', 'border-l-decide']

/**
 * The studio's field guide: computer vision, the decision model, real-life
 * uses, the stack and the limits, in one long read. It needs no backend
 * (the route is `offline` in router.tsx), so it's where the wake screen
 * sends visitors; opening it also starts waking the backend.
 */
export function GuidePage() {
  const { t } = useTranslation()
  useEffect(prewarm, [])
  const toc = t('guide.toc', { returnObjects: true })

  return (
    <article className="mx-auto max-w-5xl space-y-20 pb-16">
      <header className="max-w-3xl">
        <h1 className="font-display display-wide text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.95]">{t('guide.title')}</h1>
        <p className="mt-4 text-lg text-paper/80">{t('guide.intro')}</p>
        <nav aria-label={t('guide.title')} className="mt-6 flex flex-wrap gap-2">
          {SECTIONS.map((id, i) => (
            <a key={id} href={`#${id}`} className="border border-rule px-3 py-1 text-sm text-paper/80 transition-colors hover:border-accent hover:text-accent">
              {toc[i]}
            </a>
          ))}
        </nav>
      </header>

      <Section id="cv" title={t('guide.cvTitle')} body={t('guide.cvBody')}>
        <ul className="grid gap-4 md:grid-cols-2">
          {t('guide.cv', { returnObjects: true }).map((c) => (
            <li key={c.name} className="group min-w-0 border border-l-4 border-rule border-l-cv bg-coal p-5 transition-colors hover:border-paper/30">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl">{c.name}</h3>
                <span className="border border-rule bg-smoke px-2 py-0.5 text-xs" title={t('guide.techLabel')}>
                  {c.tech}
                </span>
              </div>
              <p className="mt-3 break-words font-mono text-xs text-cv">{c.formula}</p>
              <p className="mt-3 text-sm leading-relaxed text-paper/80">{c.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="decision" title={t('guide.decisionTitle')}>
        {/* A real sequence (measure → decide → learn), so numbering carries meaning. */}
        <ol className="grid gap-4 md:grid-cols-3">
          {t('guide.decision', { returnObjects: true }).map((d, i) => (
            <li key={d.name} className="border-t-2 border-ml pt-4">
              <span className="font-mono text-xs text-ml">{i + 1}</span>
              <h3 className="mt-1 font-display text-lg">{d.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-paper/80">{d.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="uses" title={t('guide.usesTitle')} body={t('guide.usesBody')}>
        <ul className="grid gap-4 md:grid-cols-2">
          {t('guide.uses', { returnObjects: true }).map((u) => (
            <li key={u.name} className="border border-rule bg-coal p-5 transition-colors hover:border-accent/60">
              <h3 className="font-display text-lg">{u.name}</h3>
              <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
                <dt className="text-mist">{t('guide.whoLabel')}</dt>
                <dd>{u.who}</dd>
                <dt className="text-mist">{t('guide.checksLabel')}</dt>
                <dd>{u.checks}</dd>
                <dt className="text-mist">{t('guide.gainLabel')}</dt>
                <dd className="text-pass">{u.gain}</dd>
              </dl>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="built" title={t('guide.builtTitle')} body={t('guide.builtBody')}>
        <ol aria-label={t('guide.builtTitle')} className="flex flex-wrap items-center gap-x-2 gap-y-3 font-mono text-xs">
          {t('guide.flow', { returnObjects: true }).map((step, i, all) => (
            <li key={step} className="flex items-center gap-2">
              <span className="border border-rule bg-coal px-2.5 py-1.5">{step}</span>
              {i < all.length - 1 && (
                <span aria-hidden="true" className="text-mist">
                  →
                </span>
              )}
            </li>
          ))}
        </ol>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t('guide.layers', { returnObjects: true }).map((layer, i) => (
            <li key={layer.name} className={`border border-l-4 border-rule bg-coal p-4 ${LAYER_STRIPE[i % LAYER_STRIPE.length]}`}>
              <h3 className="font-display">{layer.name}</h3>
              <ul className="mt-2 space-y-1 text-sm text-paper/80">
                {layer.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="limits" title={t('guide.limitsTitle')}>
        <ul className="max-w-3xl space-y-3">
          {t('guide.limits', { returnObjects: true }).map((l) => (
            <li key={l} className="border-l-2 border-audit pl-4 text-paper/80">
              {l}
            </li>
          ))}
        </ul>
      </Section>
    </article>
  )
}

function Section({ id, title, body, children }: { id: string; title: string; body?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-20">
      <h2 id={`${id}-heading`} className="font-display display-wide text-[clamp(1.6rem,2.8vw,2.4rem)] leading-tight">
        {title}
      </h2>
      {body && <p className="mt-3 max-w-3xl text-paper/75">{body}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}
