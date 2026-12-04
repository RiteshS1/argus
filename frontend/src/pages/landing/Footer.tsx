import { Link } from 'react-router'

import { useI18n } from '../../i18n'

const REPO = 'https://github.com/RiteshS1/argus'
const PORTFOLIO = 'https://riteshh.in/'

/**
 * Studio footer: half a screen, closing on the name set as large as the
 * viewport allows. The wordmark is an outline that fills in on hover,
 * a quiet last interaction in black and white.
 */
export function Footer() {
  const { t } = useI18n()
  const f = t.footer
  const link = 'text-paper/80 underline decoration-rule underline-offset-4 transition-colors hover:text-accent hover:decoration-accent'
  return (
    <footer className="relative flex min-h-[60svh] flex-col justify-between overflow-hidden border-t border-rule bg-ink">
      <div className="mx-auto grid w-full max-w-[90rem] gap-12 px-4 pt-20 sm:px-8 lg:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="max-w-xl text-balance font-display display-wide text-[clamp(1.8rem,3.6vw,3.2rem)] leading-[0.98]">{f.cta}</p>
          <Link to="/app" className="btn-primary mt-8">
            {t.common.openStudio}
          </Link>
        </div>
        <nav aria-label={f.studio}>
          <h2 className="font-mono text-xs font-normal text-mist">{f.studio}</h2>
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
          <h2 className="font-mono text-xs font-normal text-mist">{f.source}</h2>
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
        <div className="flex flex-col gap-3 border-t border-rule py-5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-mist">{f.credits}</p>
          <p className="text-paper/80">
            {f.builtBefore}
            {/* The one highlight on the page: an inverted chip. */}
            <a
              href={PORTFOLIO}
              target="_blank"
              rel="noreferrer"
              className="bg-accent px-1.5 py-0.5 font-medium text-ink outline-offset-2 transition-[outline-color] hover:outline hover:outline-1 hover:outline-accent"
            >
              riteshh
            </a>
            {f.builtAfter}
          </p>
        </div>
      </div>

      {/* The giant wordmark: outlined, fills white on hover, cropped by the bottom edge. */}
      <p
        aria-hidden="true"
        className="select-none text-center font-display display-wide text-[20.5vw] leading-[0.72] tracking-tighter text-transparent transition-colors duration-700 [-webkit-text-stroke:1px_var(--color-paper)] hover:text-paper"
      >
        ARGUS
      </p>
    </footer>
  )
}
