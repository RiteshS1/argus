import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { api } from '../../lib/api'
import { Eye } from '../ui/Eye'

/** Don't show the wake screen when the backend answers this fast (avoids a flash). */
const SHOW_AFTER_MS = 700
/** Wait between health retries while the instance boots. */
const RETRY_MS = 2000
/** A normal cold start takes about a minute; past this, say it's slower than usual. */
const SLOW_AFTER_S = 120

/**
 * Holds the studio screens until the backend is up.
 *
 * The backend runs on a free Cloud Run instance that scales to zero, so the
 * first visit after a quiet spell boots it (about a minute: the container
 * starts and loads PyTorch, EasyOCR, MediaPipe and LightGBM). `/api/health`
 * only answers once that's done, so one successful call means the studio's
 * other requests will be fast. The sidebar stays usable meanwhile.
 */
export function BackendGate({ children }: { children: ReactNode }) {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
    retry: true, // keep trying until the instance is up
    retryDelay: RETRY_MS,
    staleTime: Infinity, // once awake, don't gate again during this visit
  })
  const elapsed = useElapsedSeconds(!health.isSuccess)

  if (health.isSuccess) return children
  if (elapsed * 1000 < SHOW_AFTER_MS) return null
  return <WakeScreen seconds={Math.floor(elapsed)} slow={elapsed > SLOW_AFTER_S} />
}

/** Seconds since mount, ticking while `running`. */
function useElapsedSeconds(running: boolean): number {
  const [start] = useState(() => performance.now())
  const [now, setNow] = useState(start)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(performance.now()), 250)
    return () => window.clearInterval(id)
  }, [running])
  return (now - start) / 1000
}

function WakeScreen({ seconds, slow }: { seconds: number; slow: boolean }) {
  const { t } = useTranslation()
  return (
    <section role="status" aria-live="polite" className="mx-auto max-w-2xl py-10">
      <div className="flex items-center gap-4">
        <Eye state="looking" size={40} className="animate-pulse" />
        <h1 className="font-display display-wide text-[clamp(1.8rem,3.4vw,2.8rem)] leading-[0.95]">{t('wake.title')}</h1>
      </div>
      <p className="mt-5 text-paper/80">{t('wake.body')}</p>

      <div className="wake-bar mt-8 h-1 overflow-hidden bg-smoke" aria-hidden="true" />
      <p className="mt-2 flex justify-between font-mono text-xs text-mist">
        <span>{t('wake.usually')}</span>
        <span className="tabular-nums">{t('wake.elapsed', { s: seconds })}</span>
      </p>

      <h2 className="mt-8 text-sm text-mist">{t('wake.loadingTitle')}</h2>
      <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
        {t('wake.loading', { returnObjects: true }).map((item) => (
          <li key={item} className="flex items-baseline gap-2">
            <span className="size-1.5 shrink-0 translate-y-[-0.15rem] bg-accent" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>

      <p className="mt-8 border-l-2 border-rule pl-3 text-sm text-paper/70">{slow ? t('wake.slow') : t('wake.meanwhile')}</p>
    </section>
  )
}
