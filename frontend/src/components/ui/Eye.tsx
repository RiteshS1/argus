/**
 * The Argus eye: the one icon of the whole interface. Its state mirrors
 * a photo's state in the pipeline:
 *   closed  = waiting      looking = being checked right now
 *   pass    = looks fine   flag    = flagged for review
 * The lid "opens" with a scaleY transition, so state changes animate.
 */
export type EyeState = 'closed' | 'looking' | 'pass' | 'flag'

const IRIS: Record<EyeState, string> = {
  closed: 'var(--color-mist)',
  looking: 'var(--color-accent)',
  pass: 'var(--color-pass)',
  flag: 'var(--color-flag)',
}

export function Eye({ state = 'looking', size = 24, className = '' }: { state?: EyeState; size?: number; className?: string }) {
  const open = state !== 'closed'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {/* Closed: a lid line with lashes, visible only when shut. */}
      <g className="transition-opacity duration-300" opacity={open ? 0 : 1} stroke="var(--color-mist)" strokeWidth="1.6" fill="none">
        <path d="M3 12c3 4 15 4 18 0" />
        <path d="M7 15l-1 2M12 16v2.2M17 15l1 2" />
      </g>
      <g
        className="origin-center transition-transform duration-300 ease-out"
        style={{ transform: `scaleY(${open ? 1 : 0.05})`, transformBox: 'fill-box' }}
      >
        {/* Outlined almond (monochrome); the iris carries the state colour. */}
        <path d="M2.5 12c3.5-6 15.5-6 19 0-3.5 6-15.5 6-19 0Z" fill="var(--color-ink)" stroke="var(--color-paper)" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="4.4" fill={IRIS[state]} />
        <circle cx="12" cy="12" r="2" fill="var(--color-ink)" />
        <circle cx="13.4" cy="10.6" r="0.8" fill="var(--color-paper)" />
      </g>
    </svg>
  )
}
