/**
 * Line-art scenes for the landing page's use cases, one per application,
 * all on a 320×200 canvas in the landing palette (white on black). Each
 * scene also names the spot Argus flags (`box`), which UseCaseCard draws on
 * a raised 3D layer above the drawing.
 */
import type { ReactNode } from 'react'

export interface Scene {
  art: (id: string) => ReactNode
  box: { x: number; y: number; w: number; h: number }
}

const LINE = { fill: 'none', stroke: 'var(--color-paper)', strokeWidth: 1.4 } as const
const FAINT = { ...LINE, opacity: 0.45 }

/** A head-and-shoulders silhouette; eyes open or shut (a drawing helper, not a component). */
function person(x: number, y: number, shut = false) {
  return (
    <g>
      <circle cx={x} cy={y} r={12} {...LINE} />
      <path d={`M${x - 24} ${y + 40} v-6 q0 -16 24 -16 q24 0 24 16 v6`} {...LINE} />
      {shut ? (
        <path d={`M${x - 7} ${y - 1} h4 M${x + 3} ${y - 1} h4`} {...LINE} />
      ) : (
        <>
          <circle cx={x - 5} cy={y - 1} r={1.6} fill="var(--color-paper)" />
          <circle cx={x + 5} cy={y - 1} r={1.6} fill="var(--color-paper)" />
        </>
      )}
    </g>
  )
}

export const SCENES: Scene[] = [
  // Event photography: a contact sheet, one frame with closed eyes.
  {
    art: () => (
      <g>
        {[0, 1, 2].flatMap((col) =>
          [0, 1].map((row) => {
            const x = 30 + col * 92
            const y = 20 + row * 86
            return (
              <g key={`${col}-${row}`}>
                <rect x={x} y={y} width={80} height={76} {...FAINT} />
                {person(x + 40, y + 32, col === 2 && row === 0)}
              </g>
            )
          }),
        )}
      </g>
    ),
    box: { x: 222, y: 34, w: 56, h: 28 },
  },
  // ID intake: an ID card whose photo is blurred.
  {
    art: (id) => (
      <g>
        <defs>
          <filter id={`${id}-blur`}>
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
        </defs>
        <rect x={40} y={36} width={240} height={132} rx={10} {...LINE} />
        <rect x={56} y={58} width={70} height={88} {...FAINT} />
        <g filter={`url(#${id}-blur)`}>
          {person(91, 92)}
        </g>
        {[66, 84, 102, 120, 138].map((y, i) => (
          <line key={y} x1={142} x2={i % 2 ? 230 : 262} y1={y} y2={y} {...FAINT} />
        ))}
      </g>
    ),
    box: { x: 52, y: 54, w: 78, h: 96 },
  },
  // Infrastructure: a bridge pier with a crack and the model's heatmap.
  {
    art: (id) => (
      <g>
        <defs>
          <radialGradient id={`${id}-heat`}>
            <stop offset="0%" stopColor="var(--color-paper)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--color-paper)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <line x1={10} x2={310} y1={50} y2={50} {...LINE} />
        <line x1={10} x2={310} y1={60} y2={60} {...LINE} />
        <path d="M10 60 Q60 140 110 60 M210 60 Q260 140 310 60" {...FAINT} />
        <rect x={130} y={60} width={60} height={120} {...LINE} />
        <line x1={0} x2={320} y1={180} y2={180} {...FAINT} />
        <ellipse cx={160} cy={118} rx={34} ry={40} fill={`url(#${id}-heat)`} />
        <path d="M150 82 l6 12 -5 10 8 14 -4 12 7 16" {...LINE} strokeWidth={2} />
      </g>
    ),
    box: { x: 136, y: 76, w: 48, h: 82 },
  },
  // Insurance evidence: a phone photo with its burned-in timestamp.
  {
    art: () => (
      <g>
        <rect x={104} y={14} width={112} height={176} rx={14} {...LINE} />
        <rect x={114} y={34} width={92} height={120} {...FAINT} />
        <path d="M124 110 l36 -30 36 30 M132 104 v40 h56 v-40" {...LINE} />
        <rect x={152} y={122} width={16} height={22} {...FAINT} />
        <text x={160} y={170} textAnchor="middle" fontSize={11} fontFamily="IBM Plex Mono, monospace" fill="var(--color-paper)">
          2026-03-14 09:41
        </text>
      </g>
    ),
    box: { x: 108, y: 158, w: 104, h: 18 },
  },
  // Factory: parts on a conveyor; one has a scratch.
  {
    art: () => (
      <g>
        <line x1={10} x2={310} y1={140} y2={140} {...LINE} />
        <line x1={10} x2={310} y1={156} y2={156} {...LINE} />
        {[30, 80, 130, 180, 230, 280].map((x) => (
          <circle key={x} cx={x} cy={148} r={6} {...FAINT} className="usecase-roll" />
        ))}
        {[34, 104, 174, 244].map((x, i) => (
          <g key={x}>
            <rect x={x} y={96} width={44} height={44} rx={4} {...LINE} />
            <circle cx={x + 22} cy={118} r={9} {...FAINT} />
            {i === 2 && <path d={`M${x + 6} 104 l12 9 6 -3 14 12`} {...LINE} strokeWidth={2} />}
          </g>
        ))}
      </g>
    ),
    box: { x: 168, y: 90, w: 56, h: 56 },
  },
  // Online shop: a product shot washed out by glare.
  {
    art: (id) => (
      <g>
        <defs>
          <radialGradient id={`${id}-glare`}>
            <stop offset="0%" stopColor="var(--color-paper)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--color-paper)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d="M20 150 Q160 120 300 150" {...FAINT} />
        <path d="M144 40 h32 v18 q16 10 16 30 v70 h-64 v-70 q0 -20 16 -30 z" {...LINE} />
        <rect x={132} y={100} width={56} height={30} {...FAINT} />
        <circle cx={178} cy={80} r={56} fill={`url(#${id}-glare)`} />
      </g>
    ),
    box: { x: 122, y: 32, w: 82, h: 140 },
  },
]
