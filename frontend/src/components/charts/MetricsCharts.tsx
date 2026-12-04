/**
 * Readable views of the same (score, label) data the metrics lab already has.
 * Each answers one plain question:
 *   PlainSummary   "what happens at this threshold?"           (sentences)
 *   UnitChart      "out of 100 photos, how many of each?"      (10×10 squares)
 *   ScoreHistogram "how well does the score separate them?"    (mirrored bars)
 *   CostCurve      "why is the suggested threshold the best?"  (line, minimum marked)
 * Colours follow the outcome everywhere: caught = pass, missed = flag,
 * false alert = audit, correctly passed = tn. Text stays in text colours.
 */
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { pct } from '../../lib/labels'
import { costCurve, histogram, per100, type Confusion } from '../../lib/metrics'
import type { ScorePoint } from '../../lib/types'

type Outcome = keyof Confusion
// Ordered by truth: real problems (caught, missed), then fine photos (false alert, passed).
const ORDER: Outcome[] = ['tp', 'fn', 'fp', 'tn']
const FILL: Record<Outcome, string> = { tp: 'bg-pass', fn: 'bg-flag', fp: 'bg-audit', tn: 'bg-tn' }

/** The current threshold in four sentences, each led by its number. */
export function PlainSummary({ c, threshold }: { c: Confusion; threshold: number }) {
  const { t } = useTranslation()
  const total = c.tp + c.fp + c.fn + c.tn
  const rows: [number, string, string][] = [
    [c.tp + c.fp, t('metrics.plain.flagged', { total }), 'bg-accent'],
    [c.tp, t('metrics.plain.caught', { issues: c.tp + c.fn }), 'bg-pass'],
    [c.fn, t('metrics.plain.missed'), 'bg-flag'],
    [c.fp, t('metrics.plain.falseAlerts'), 'bg-audit'],
  ]
  return (
    <section aria-labelledby="plain-heading" className="border border-rule bg-coal p-5">
      <h2 id="plain-heading" className="text-sm text-mist">
        {t('metrics.plain.title', { value: pct(threshold) })}
      </h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {rows.map(([n, text, swatch]) => (
          <li key={text} className="flex items-baseline gap-3">
            <span className={`size-2.5 shrink-0 translate-y-[-0.2rem] ${swatch}`} aria-hidden="true" />
            <span className="font-display display-wide text-3xl tabular-nums">{n}</span>
            <span className="text-sm text-paper/80">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** 100 squares split between the four outcomes; hovering a legend row highlights its squares. */
export function UnitChart({ c }: { c: Confusion }) {
  const { t } = useTranslation()
  const [focus, setFocus] = useState<Outcome | null>(null)
  const shares = per100(c)
  const squares = ORDER.flatMap((k) => Array.from({ length: shares[k] }, () => k))
  const summary = ORDER.map((k) => `${t('metrics.matrix', { returnObjects: true })[k][0]}: ${shares[k]}`).join(', ')

  return (
    <section aria-labelledby="unit-heading">
      <h2 id="unit-heading" className="font-display text-lg">
        {t('metrics.per100Title')}
      </h2>
      <p className="mt-1 text-sm text-paper/70">{t('metrics.per100Body')}</p>
      <div className="mt-4 flex flex-wrap items-start gap-6">
        <div role="img" aria-label={summary} className="grid w-56 grid-cols-10 gap-0.5">
          {squares.map((k, i) => (
            <span
              key={i}
              className={`aspect-square transition-opacity duration-200 ${FILL[k]} ${focus && focus !== k ? 'opacity-15' : ''}`}
            />
          ))}
        </div>
        <ul className="min-w-48 flex-1 space-y-1.5 text-sm">
          {ORDER.map((k) => (
            <li
              key={k}
              onMouseEnter={() => setFocus(k)}
              onMouseLeave={() => setFocus(null)}
              className="flex cursor-default items-center gap-2 rounded-sm px-1.5 py-1 transition-colors hover:bg-smoke"
            >
              <span className={`size-3 shrink-0 ${FILL[k]}`} aria-hidden="true" />
              <span className="flex-1">{t('metrics.matrix', { returnObjects: true })[k][0]}</span>
              <span className="font-mono tabular-nums">{shares[k]}</span>
              <span className="w-14 text-right font-mono text-xs text-mist tabular-nums">({c[k]})</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

const W = 600
const H = 240
const PAD = { l: 8, r: 8, t: 12, b: 28 }
const plotW = W - PAD.l - PAD.r
const TICKS = [0, 0.25, 0.5, 0.75, 1]

/** Mirrored histogram: real problems above the axis, fine photos below, threshold as a line. */
export function ScoreHistogram({ points, threshold }: { points: ScorePoint[]; threshold: number }) {
  const { t } = useTranslation()
  const bins = useMemo(() => histogram(points, 20), [points])
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...bins.map((b) => Math.max(b.issue, b.fine)))
  const mid = PAD.t + (H - PAD.t - PAD.b) / 2
  const half = (H - PAD.t - PAD.b) / 2 - 2
  const bw = plotW / bins.length
  const x = (v: number) => PAD.l + v * plotW
  const hb = hover === null ? null : bins[hover]

  return (
    <section aria-labelledby="hist-heading">
      <h2 id="hist-heading" className="font-display text-lg">
        {t('metrics.histTitle')}
      </h2>
      <p className="mt-1 max-w-xl text-sm text-paper/70">{t('metrics.histBody')}</p>
      <Legend items={[['bg-flag', t('metrics.histIssue')], ['bg-tn', t('metrics.histFine')]]} />
      <div className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t('metrics.histTitle')} onMouseLeave={() => setHover(null)}>
          {/* Flagged region: everything at or right of the threshold. */}
          <rect x={x(threshold)} y={PAD.t} width={x(1) - x(threshold)} height={H - PAD.t - PAD.b} fill="var(--color-accent)" opacity={0.06} />
          {bins.map((b, i) => {
            const up = (b.issue / max) * half
            const down = (b.fine / max) * half
            return (
              <g key={i} onMouseEnter={() => setHover(i)}>
                <rect x={PAD.l + i * bw} y={PAD.t} width={bw} height={H - PAD.t - PAD.b} fill="transparent" />
                <rect x={PAD.l + i * bw + 1} y={mid - up} width={bw - 2} height={up} rx={2} fill="var(--color-flag)" opacity={hover === null || hover === i ? 1 : 0.45} />
                <rect x={PAD.l + i * bw + 1} y={mid} width={bw - 2} height={down} rx={2} fill="var(--color-tn)" opacity={hover === null || hover === i ? 1 : 0.45} />
              </g>
            )
          })}
          <line x1={PAD.l} x2={W - PAD.r} y1={mid} y2={mid} stroke="var(--color-rule)" />
          <line x1={x(threshold)} x2={x(threshold)} y1={PAD.t - 4} y2={H - PAD.b} stroke="var(--color-accent)" strokeWidth={2} />
          {TICKS.map((v) => (
            <text key={v} x={x(v)} y={H - 8} textAnchor={v === 0 ? 'start' : v === 1 ? 'end' : 'middle'} fontSize={11} fill="var(--color-mist)">
              {v}
            </text>
          ))}
        </svg>
        {hb && (
          <p className="pointer-events-none absolute right-0 top-0 border border-rule bg-ink px-2 py-1 font-mono text-xs">
            {t('metrics.binTip', { from: hb.from.toFixed(2), to: hb.to.toFixed(2), issue: hb.issue, fine: hb.fine })}
          </p>
        )}
      </div>
      <p className="text-center font-mono text-xs text-mist">{t('metrics.histAxis')} →</p>
    </section>
  )
}

/** Expected cost by threshold; the minimum is the suggestion, the dot is the current slider. */
export function CostCurve({ points, missCost, threshold }: { points: ScorePoint[]; missCost: number; threshold: number }) {
  const { t } = useTranslation()
  const curve = useMemo(() => costCurve(points, missCost), [points, missCost])
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...curve.map((p) => p.cost))
  const best = curve.reduce((a, b) => (b.cost < a.cost ? b : a))
  const x = (v: number) => PAD.l + v * plotW
  const y = (c: number) => PAD.t + (1 - c / max) * (H - PAD.t - PAD.b)
  const path = curve.map((p, i) => `${i ? 'L' : 'M'}${x(p.threshold)},${y(p.cost)}`).join(' ')
  const current = curve[Math.round(threshold * (curve.length - 1))]
  const hp = hover === null ? null : curve[hover]

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const v = ((e.clientX - box.left) / box.width) * W // client px → viewBox units
    setHover(Math.max(0, Math.min(curve.length - 1, Math.round(((v - PAD.l) / plotW) * (curve.length - 1)))))
  }

  return (
    <section aria-labelledby="cost-heading">
      <h2 id="cost-heading" className="font-display text-lg">
        {t('metrics.costTitle')}
      </h2>
      <p className="mt-1 max-w-xl text-sm text-paper/70">{t('metrics.costBody', { k: missCost })}</p>
      <Legend items={[['bg-paper', t('metrics.you')], ['bg-pass', t('metrics.best')]]} />
      <div className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t('metrics.costTitle')} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {TICKS.map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-rule)" strokeDasharray="2 4" />
              <text x={x(v)} y={H - 8} textAnchor={v === 0 ? 'start' : v === 1 ? 'end' : 'middle'} fontSize={11} fill="var(--color-mist)">
                {v}
              </text>
            </g>
          ))}
          <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth={2} />
          {hp && <line x1={x(hp.threshold)} x2={x(hp.threshold)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-mist)" />}
          <circle cx={x(best.threshold)} cy={y(best.cost)} r={6} fill="var(--color-pass)" stroke="var(--color-ink)" strokeWidth={2} />
          {current && <circle cx={x(current.threshold)} cy={y(current.cost)} r={6} fill="var(--color-paper)" stroke="var(--color-ink)" strokeWidth={2} />}
        </svg>
        {hp && (
          <p className="pointer-events-none absolute right-0 top-0 border border-rule bg-ink px-2 py-1 font-mono text-xs">
            {t('metrics.costTip', { value: pct(hp.threshold), c: hp.cost })}
          </p>
        )}
      </div>
      <p className="text-center font-mono text-xs text-mist">{t('metrics.thresholdLabel')} →</p>
    </section>
  )
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-4 text-xs text-paper/80">
      {items.map(([swatch, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={`size-2.5 ${swatch}`} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  )
}
