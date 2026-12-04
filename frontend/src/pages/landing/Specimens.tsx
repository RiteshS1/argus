import { useQuery } from '@tanstack/react-query'
import { useAnimationFrame } from 'motion/react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import { useReducedMotion } from '../../hooks/useReducedMotion'
import { featureLabel, reasonLabel } from '../../lib/labels'
import { sobel, toGray } from '../../lib/sobel'

/** Shape of public/specimens/specimens.json (written by backend/scripts/hero_specimens.py). */
interface Specimen {
  id: string
  src: string
  width: number
  height: number
  score: number
  flagged: boolean
  reasons: string[]
  features: Record<string, number>
  boxes: { kind: string; x: number; y: number; w: number; h: number; label: string; confidence: number }[]
  landmarks: Partial<Record<'oval' | 'lips' | 'rightEye' | 'leftEye' | 'mesh', [number, number][]>>
  heatmap?: string
}

// Which two measurements each panel prints in its readout.
const READOUT: Record<string, string[]> = {
  portrait: ['min_ear', 'blur_var'],
  cut: ['blur_var', 'brightness'],
  blur: ['blur_var', 'min_ear'],
  crack: ['crack_prob', 'blur_var'],
}

// One cycle: sweep across (SWEEP), hold the machine view (HOLD), wipe back (BACK).
const SWEEP = 6
const HOLD = 2.5
const BACK = 1.2
const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2 // ease-in-out

/** Scan progress 0→1→0 for a time in seconds. */
function progress(seconds: number): number {
  const t = seconds % (SWEEP + HOLD + BACK)
  if (t < SWEEP) return ease(t / SWEEP)
  if (t < SWEEP + HOLD) return 1
  return 1 - ease((t - SWEEP - HOLD) / BACK)
}

/**
 * The hero figure: a batch of four real photos and a scan that passes over
 * them. Behind the scan line each photo flips to what Argus sees: Sobel
 * edges, face landmarks, detection boxes, the crack heatmap, the measured
 * values and the verdict.
 *
 * One number drives everything: `--p` (scan progress, 0–1) on the strip,
 * written every frame without React re-renders. Each panel derives its own
 * reveal `--r` from `--p` and its index in pure CSS (see `panelStyle`).
 */
export function Specimens() {
  const { data: specimens = [] } = useQuery({
    queryKey: ['specimens'],
    queryFn: () => fetch('/specimens/specimens.json').then((r) => r.json() as Promise<Specimen[]>),
    staleTime: Infinity, // a static file: fetch once
  })
  const strip = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()

  useAnimationFrame((ms) => {
    strip.current?.style.setProperty('--p', String(still ? 1 : progress(ms / 1000)))
  })

  return (
    <div ref={strip} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" style={{ '--p': '0' } as CSSProperties}>
      {specimens.map((s, i) => (
        <Panel key={s.id} specimen={s} index={i} count={specimens.length} />
      ))}
    </div>
  )
}

/**
 * --r: this panel's reveal, 0→1 while the scan crosses its quarter of the strip.
 * On narrow screens (2×2 grid) every panel uses the whole sweep instead; that
 * override, and "hover holds the machine view", live in index.css (.specimen).
 */
const panelStyle = (index: number, count: number) =>
  ({
    '--r': `clamp(0, calc(var(--p) * ${count} - ${index}), 1)`,
  }) as CSSProperties

function Panel({ specimen: s, index, count }: { specimen: Specimen; index: number; count: number }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)

  // Compute the edge map once, when the photo has loaded.
  useEffect(() => {
    const img = new Image()
    img.src = s.src
    img.onload = () => {
      const ctx = canvas.current?.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.drawImage(img, 0, 0, s.width, s.height)
      const pixels = ctx.getImageData(0, 0, s.width, s.height)
      const edges = sobel(toGray(pixels.data), s.width, s.height)
      for (let i = 0; i < edges.length; i++) {
        pixels.data.set([edges[i], edges[i], edges[i], 255], i * 4) // grey → RGBA
      }
      ctx.putImageData(pixels, 0, 0)
    }
  }, [s.src, s.width, s.height])

  const W = s.width
  const H = s.height
  const pts = (list: [number, number][] = []) => list.map(([x, y]) => `${x * W},${y * H}`).join(' ')

  return (
    <figure className="specimen group relative" style={panelStyle(index, count)} tabIndex={0}>
      <div className="relative overflow-hidden border border-rule bg-coal" style={{ aspectRatio: `${W} / ${H}` }}>
        <img src={s.src} alt="" className="absolute inset-0 size-full object-cover" />

        {/* Machine view, revealed from the left as --r grows. */}
        <div className="absolute inset-0" style={{ clipPath: 'inset(0 calc((1 - var(--r)) * 100%) 0 0)' }}>
          <canvas ref={canvas} width={W} height={H} className="absolute inset-0 size-full" />
          {s.heatmap && <img src={s.heatmap} alt="" className="absolute inset-0 size-full opacity-60 mix-blend-screen" />}
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
            <g fill="#fff">
              {(s.landmarks.mesh ?? []).map(([x, y], i) => (
                <circle key={i} cx={x * W} cy={y * H} r={1.6} opacity={0.75} />
              ))}
            </g>
            <g fill="none" stroke="#fff" strokeWidth={1.2}>
              <polygon points={pts(s.landmarks.oval)} opacity={0.6} />
              <polygon points={pts(s.landmarks.lips)} />
              <polygon points={pts(s.landmarks.rightEye)} strokeWidth={2} />
              <polygon points={pts(s.landmarks.leftEye)} strokeWidth={2} />
            </g>
            {s.boxes.map((b, i) => (
              <g key={i}>
                <rect x={b.x * W} y={b.y * H} width={b.w * W} height={b.h * H} fill="none" stroke="#fff" strokeWidth={1.5} strokeDasharray="6 4" />
                <text x={b.x * W + 4} y={b.y * H - 6 < 14 ? b.y * H + 16 : b.y * H - 6} fill="#fff" fontSize={14} fontFamily="IBM Plex Mono, monospace">
                  {b.kind} {b.confidence.toFixed(2)}
                </text>
              </g>
            ))}
          </svg>

          <span className="absolute left-2 top-2 bg-ink/80 px-1.5 py-0.5 font-mono text-[10px] text-mist">{t('hero.machine')}</span>
          <span
            className={`absolute right-2 top-2 px-2 py-0.5 font-mono text-xs ${s.flagged ? 'bg-accent text-ink' : 'border border-accent bg-ink/70 text-accent'}`}
          >
            {s.flagged ? t('hero.flag') : t('hero.pass')} {s.score.toFixed(2)}
          </span>
        </div>

        {/* The scan line rides the reveal edge; visible only mid-sweep. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-px bg-accent shadow-[0_0_14px_2px_rgba(255,255,255,0.7)]"
          style={{ left: 'calc(var(--r) * 100%)', opacity: 'clamp(0, calc(min(var(--r), 1 - var(--r)) * 40), 1)' }}
        />
      </div>

      <figcaption className="mt-3 space-y-1.5 font-mono text-[11px] leading-snug text-mist">
        {READOUT[s.id]?.map((key) =>
          s.features[key] === undefined ? null : (
            <p key={key} className="flex justify-between gap-2">
              <span>{featureLabel(t, key)}</span>
              <span className="text-paper">{s.features[key].toFixed(2)}</span>
            </p>
          ),
        )}
        {s.reasons.length > 0 && <p className="text-paper">{s.reasons.map((r) => reasonLabel(t, r)).join(', ')}</p>}
        <p className="font-sans text-xs text-mist/90">{(t('hero.notes', { returnObjects: true }) as Record<string, string>)[s.id]}</p>
      </figcaption>
    </figure>
  )
}
