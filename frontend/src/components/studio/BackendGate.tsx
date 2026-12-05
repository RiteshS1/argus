import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useReducedMotion } from '../../hooks/useReducedMotion'
import { api } from '../../lib/api'
import { Eye } from '../ui/Eye'

/** Don't show the wake screen when the backend answers this fast (avoids a flash). */
const SHOW_AFTER_MS = 700
/** Wait between health retries while the instance boots. */
const RETRY_MS = 2000
/** A normal cold start takes about a minute; past this, say it's slower than usual. */
const SLOW_AFTER_S = 120
/** How long each line of the guide's speech stays before the next one starts. */
const LINE_MS = 8000
/** Typing speed of the speech bubble. */
const CHAR_MS = 22

/**
 * Holds the studio screens until the backend is up.
 *
 * The backend runs on a free Cloud Run instance that scales to zero, so the
 * first visit after a quiet spell boots it (about a minute: the container
 * starts and loads PyTorch, EasyOCR, MediaPipe and LightGBM). `/api/health`
 * only answers once that's done, so one successful call means the studio's
 * other requests will be fast. Meanwhile Argus "talks" the visitor through
 * the wait, a skeleton shows the shape of the screen to come, and links lead
 * to pages that work without the backend (guide, flowchart).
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
  const lines = t('wake.lines', { returnObjects: true })
  // Step through the lines once, then stay on the last; "slow" overrides.
  const line = slow ? t('wake.slow') : lines[Math.min(Math.floor((seconds * 1000) / LINE_MS), lines.length - 1)]

  return (
    <section role="status" aria-live="polite" className="space-y-8">
      <div className="flex max-w-3xl items-start gap-4">
        <span className="mt-1 grid size-14 shrink-0 place-items-center rounded-full border border-accent/60 bg-coal">
          <Eye state="looking" size={34} className="animate-pulse" />
        </span>
        <div className="relative flex-1 rounded-lg border border-rule bg-coal p-4 sm:p-5">
          {/* The bubble's tail, pointing at the eye. */}
          <span aria-hidden="true" className="absolute -left-[7px] top-6 size-3 rotate-45 border-b border-l border-rule bg-coal" />
          <p className="font-mono text-xs text-accent">{t('wake.speaker')}</p>
          <Typed key={line} text={line} />
          <div className="wake-bar mt-4 h-0.5 overflow-hidden bg-smoke" aria-hidden="true" />
          <p className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-mist">
            <span>{t('wake.usually')}</span>
            <span className="tabular-nums">{t('wake.elapsed', { s: seconds })}</span>
          </p>
        </div>
      </div>

      <div className="max-w-3xl">
        <p className="text-sm text-mist">{t('wake.meanwhile')}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link to="/app/guide" className="btn-ghost text-sm">
            {t('wake.readGuide')}
          </Link>
          <Link to="/app/pipeline" className="btn-ghost text-sm">
            {t('wake.seeFlow')}
          </Link>
        </div>
      </div>

      <Skeleton />
    </section>
  )
}

/** Types `text` out one character at a time (instantly with reduced motion). */
function Typed({ text }: { text: string }) {
  const still = useReducedMotion()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (still) return
    const id = window.setInterval(() => setShown((n) => (n >= text.length ? n : n + 1)), CHAR_MS)
    return () => window.clearInterval(id)
  }, [text, still])
  const visible = still ? text : text.slice(0, shown)
  return (
    <p className="mt-1.5 min-h-[3.2em] text-paper/90">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {visible}
        {!still && visible.length < text.length && <span className="ml-0.5 inline-block h-[1em] w-[0.5ch] translate-y-[0.15em] animate-blink-caret bg-accent" />}
      </span>
    </p>
  )
}

/** The rough shape of a studio screen, shimmering until the real one arrives. */
function Skeleton() {
  return (
    <div aria-hidden="true" className="grid gap-8 opacity-70 xl:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <div className="skeleton h-10 w-2/3" />
        <div className="skeleton h-4 w-1/2" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2">
          <div className="skeleton h-36" />
          <div className="skeleton h-36" />
        </div>
        <div className="skeleton h-40" />
      </div>
      <div className="space-y-3">
        <div className="skeleton h-4 w-1/3" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-16" />
        ))}
      </div>
    </div>
  )
}
