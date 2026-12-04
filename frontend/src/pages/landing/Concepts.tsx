import { useTranslation } from 'react-i18next'

interface Concept {
  name: string
  formula: string
  body: string
}

/** Computer vision and human-in-the-loop ideas, each with its formula. */
export function Concepts() {
  const { t } = useTranslation()
  return (
    <section id="concepts" className="scroll-mt-16 border-t border-rule">
      <div className="mx-auto max-w-[90rem] px-4 py-24 sm:px-8 lg:py-32">
        <h2 className="font-display display-wide text-[clamp(2.2rem,5vw,4.5rem)] leading-[0.95]">{t('concepts.title')}</h2>
        <div className="mt-14 grid gap-16 lg:grid-cols-2 lg:gap-12">
          <Column title={t('concepts.cvTitle')} intro={t('concepts.cvIntro')} items={t('concepts.cv', { returnObjects: true })} />
          <Column title={t('concepts.hitlTitle')} intro={t('concepts.hitlIntro')} items={t('concepts.hitl', { returnObjects: true })} />
        </div>

        <div className="mt-28">
          <h3 className="text-sm font-normal text-mist">{t('concepts.resultsTitle')}</h3>
          <dl className="mt-4 grid border-t border-paper/70 sm:grid-cols-3">
            {t('concepts.results', { returnObjects: true }).map((r) => (
              <div key={r.label} className="border-b border-rule py-8 sm:border-b-0 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0">
                <dt className="sr-only">{r.label}</dt>
                <dd className="font-display display-wide text-[clamp(3rem,6vw,5.5rem)] leading-none text-accent">{r.value}</dd>
                <dd className="mt-3 max-w-xs text-paper/75">{r.label}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 max-w-3xl text-sm text-mist">{t('concepts.resultsNote')}</p>
        </div>
      </div>
    </section>
  )
}

function Column({ title, intro, items }: { title: string; intro: string; items: Concept[] }) {
  return (
    <div>
      <h3 className="font-display display-wide text-3xl">{title}</h3>
      <p className="mt-3 max-w-lg text-paper/70">{intro}</p>
      <ul className="mt-8 space-y-4">
        {items.map((item) => (
          <ConceptCard key={item.name} {...item} />
        ))}
      </ul>
    </div>
  )
}

/** Hover lifts the card onto a hard accent shadow and lights its formula. */
export function ConceptCard({ name, formula, body }: Concept) {
  return (
    <li className="group border border-rule bg-ink p-6 transition-colors duration-300 hover:border-paper/60 hover:bg-coal">
      <h4 className="font-display text-xl">{name}</h4>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap border-l-2 border-rule bg-coal px-3 py-2 font-mono text-sm text-paper/80 transition-colors group-hover:border-accent group-hover:text-accent">
        {formula}
      </pre>
      <p className="mt-3 text-paper/75">{body}</p>
    </li>
  )
}
