import { useTranslation } from 'react-i18next'

import type { CurvePoint } from '../lib/metrics'

const SIZE = 280
const PAD = 48 // room for tick numbers plus the rotated axis title
const span = SIZE - PAD * 1.5

/** Data (0–1) → SVG pixels. SVG's y axis points down, hence the flip. */
const sx = (recall: number) => PAD + recall * span
const sy = (precision: number) => PAD / 2 + (1 - precision) * span

/**
 * Precision–recall curve, drawn as plain SVG. Every point is one possible
 * threshold; the dot marks the threshold currently chosen with the slider.
 * Moving right catches more issues (recall) but usually flags more good
 * images too (lower precision): that's the trade-off.
 */
export function PRCurve({ curve, current }: { curve: CurvePoint[]; current: { precision: number; recall: number } }) {
  const { t } = useTranslation()
  const path = curve.map((p, i) => `${i ? 'L' : 'M'}${sx(p.recall)},${sy(p.precision)}`).join(' ')
  const ticks = [0, 0.25, 0.5, 0.75, 1]

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full max-w-md" role="img" aria-label={t('metrics.curve')}>
      {ticks.map((t) => (
        <g key={t} className="text-[10px]" fill="var(--color-mist)">
          <line x1={sx(t)} x2={sx(t)} y1={sy(0)} y2={sy(1)} stroke="var(--color-rule)" />
          <line x1={sx(0)} x2={sx(1)} y1={sy(t)} y2={sy(t)} stroke="var(--color-rule)" />
          <text x={sx(t)} y={sy(0) + 14} textAnchor="middle">
            {t}
          </text>
          <text x={sx(0) - 6} y={sy(t) + 3} textAnchor="end">
            {t}
          </text>
        </g>
      ))}
      <text x={sx(0.5)} y={SIZE - 2} textAnchor="middle" className="text-[11px]" fill="var(--color-mist)">
        {t('metrics.curveX')}
      </text>
      <text
        transform={`translate(12 ${sy(0.5)}) rotate(-90)`}
        textAnchor="middle"
        className="text-[11px]"
        fill="var(--color-mist)"
      >
        {t('metrics.curveY')}
      </text>
      <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth={2} />
      <circle cx={sx(current.recall)} cy={sy(current.precision)} r={6} fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth={2} />
    </svg>
  )
}
