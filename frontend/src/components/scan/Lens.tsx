import { useAnimationFrame } from 'motion/react'
import { useRef, type CSSProperties, type ReactNode } from 'react'

import { useReducedMotion } from '../../hooks/useReducedMotion'

const LENS_RADIUS = 18 // % of the frame side
const ZOOM = 1.8

/**
 * The computer-vision "lens": the photo is shown dimmed and grey, and a
 * circular lens glides over it showing the same photo in full colour,
 * magnified, with an instrument reticle on top.
 *
 * How the magnifier works: the colour copy is scaled by ZOOM around the
 * lens centre (`transform-origin` = lens position), so the point under the
 * lens stays put while everything around it grows. Then `clip-path` cuts
 * that copy down to a circle at the same position.
 *
 * The lens position lives in two CSS variables (--lx, --ly) written
 * directly on the element every frame. No React state is updated, so a
 * 60 fps animation causes zero re-renders.
 */
export function Lens({
  src,
  alt,
  moving = true,
  tone = 'accent',
  children,
}: {
  src: string
  alt: string
  moving?: boolean
  tone?: 'accent' | 'flag' | 'pass'
  /** Overlays (captions, readouts) drawn above the image. */
  children?: ReactNode
}) {
  const root = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()

  useAnimationFrame((ms) => {
    if (!root.current || still || !moving) return
    const s = ms / 1000
    // A Lissajous path: two sines with different speeds never repeat
    // exactly, so the lens wanders over the whole frame like a searching eye.
    const x = 50 + 28 * Math.sin(s * 0.9)
    const y = 50 + 26 * Math.sin(s * 1.3 + 1)
    root.current.style.setProperty('--lx', `${x}%`)
    root.current.style.setProperty('--ly', `${y}%`)
  })

  const ring = { accent: 'var(--color-accent)', flag: 'var(--color-flag)', pass: 'var(--color-pass)' }[tone]

  return (
    <div
      ref={root}
      className="relative aspect-square w-full overflow-hidden bg-coal"
      style={{ '--lx': '50%', '--ly': '50%' } as CSSProperties}
    >
      <img src={src} alt={alt} className="absolute inset-0 size-full object-cover brightness-[.45] contrast-125 grayscale" />

      {/* Measurement grid over the dimmed photo. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(var(--color-rule) 1px, transparent 1px), linear-gradient(90deg, var(--color-rule) 1px, transparent 1px)',
          backgroundSize: '12.5% 12.5%',
        }}
      />

      <div aria-hidden="true" className="absolute inset-0" style={{ clipPath: `circle(${LENS_RADIUS}% at var(--lx) var(--ly))` }}>
        <img
          src={src}
          alt=""
          className="absolute inset-0 size-full object-cover"
          style={{ transform: `scale(${ZOOM})`, transformOrigin: 'var(--lx) var(--ly)' }}
        />
      </div>

      {/* Reticle: same centre and size as the clipped circle. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2"
        style={{ left: 'var(--lx)', top: 'var(--ly)', width: `${LENS_RADIUS * 2}%` }}
      >
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
          <circle cx="50" cy="50" r="49" fill="none" stroke={ring} strokeWidth="1.2" />
          <circle cx="50" cy="50" r="4" fill="none" stroke={ring} strokeWidth="1" />
          <path d="M50 0v14M50 86v14M0 50h14M86 50h14" stroke={ring} strokeWidth="1" />
        </svg>
        {/* Rotating tick ring, like a focusing barrel. */}
        <svg viewBox="0 0 100 100" className="absolute -inset-[10%] size-[120%] animate-[spin_9s_linear_infinite] overflow-visible">
          {Array.from({ length: 36 }, (_, i) => (
            <line
              key={i}
              x1="50"
              y1="1"
              x2="50"
              y2={i % 3 === 0 ? 6 : 3.5}
              stroke={ring}
              strokeWidth="0.8"
              opacity={i % 3 === 0 ? 0.9 : 0.5}
              transform={`rotate(${i * 10} 50 50)`}
            />
          ))}
        </svg>
      </div>

      {children}
    </div>
  )
}
