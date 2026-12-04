import { Link } from 'react-router'

import { useI18n } from '../../i18n'

const REPO = 'https://github.com/RiteshS1/argus'
const PORTFOLIO = 'https://riteshh.in'

/**
 * Studio footer: half a screen of cream paper. The page inverts here
 * (ink on paper) to close the story, with the name set as large as the
 * viewport allows.
 */
export function Footer() {
  const { t } = useI18n()
  const f = t.footer
  const link = 'underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-flag hover:text-flag'
  return (
    <footer className="relative flex min-h-[60svh] flex-col justify-between overflow-hidden bg-paper text-ink">
      <div className="mx-auto grid w-full max-w-[90rem] gap-12 px-4 pt-20 sm:px-8 lg:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="max-w-xl text-balance font-display display-wide text-[clamp(1.8rem,3.6vw,3.2rem)] leading-[0.98] text-ink">{f.cta}</p>
          <Link to="/app" className="btn-primary mt-8">
            {t.common.openStudio}
          </Link>
        </div>
        <nav aria-label={f.studio}>
          <h2 className="font-mono text-sm font-normal text-ink/60">{f.studio}</h2>
          <ul className="mt-3 space-y-2 text-lg">
            <li>
              <Link to="/app" className={link}>
                {t.studio.nav.newBatch}
              </Link>
            </li>
            <li>
              <Link to="/app/metrics/portrait" className={link}>
                {t.studio.nav.metrics}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label={f.source}>
          <h2 className="font-mono text-sm font-normal text-ink/60">{f.source}</h2>
          <ul className="mt-3 space-y-2 text-lg">
            <li>
              <a href={REPO} className={link} target="_blank" rel="noreferrer">
                {f.sourceCode}
              </a>
            </li>
            <li>
              <a href={`${REPO}/blob/main/docs/FILES.md`} className={link} target="_blank" rel="noreferrer">
                {f.docs}
              </a>
            </li>
          </ul>
        </nav>
      </div>

      <div className="mx-auto w-full max-w-[90rem] px-4 sm:px-8">
        <div className="flex flex-col gap-3 border-t border-ink/25 py-5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink/70">{f.credits}</p>
          <p>
            {f.builtBefore}
            <a
              href={PORTFOLIO}
              target="_blank"
              rel="noreferrer"
              className="bg-amber px-1.5 py-0.5 font-medium text-ink shadow-[3px_3px_0_var(--color-flag)] transition-transform hover:-translate-y-0.5"
            >
              riteshh
            </a>
            {f.builtAfter}
          </p>
        </div>
      </div>

      {/* The giant wordmark, cropped by the bottom edge on purpose. */}
      <p aria-hidden="true" className="select-none text-center font-display display-wide text-[20.5vw] leading-[0.72] tracking-tighter text-ink">
        ARGUS
      </p>
    </footer>
  )
}
