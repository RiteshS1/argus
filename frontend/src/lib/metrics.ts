/**
 * Classification metrics computed in the browser, so the threshold slider
 * updates instantly without a server round-trip.
 *
 * Vocabulary (an image is "positive" when it really has an issue):
 *   flagged & issue     → TP (true positive)
 *   flagged & fine      → FP, a *false alert* (wastes reviewer time)
 *   not flagged & issue → FN, a *missed case* (the expensive mistake)
 *   not flagged & fine  → TN
 *
 *   precision = TP / (TP + FP)   "of what we flagged, how much was real?"
 *   recall    = TP / (TP + FN)   "of the real issues, how many did we catch?"
 */
import type { ScorePoint } from './types'

export interface Confusion {
  tp: number
  fp: number
  fn: number
  tn: number
}

export interface Rates {
  precision: number | null // null when nothing is flagged (0/0 is undefined)
  recall: number | null // null when there are no real issues
  f1: number | null
}

/** Count the four outcomes when images scoring ≥ threshold are flagged. */
export function confusionAt(points: ScorePoint[], threshold: number): Confusion {
  const c: Confusion = { tp: 0, fp: 0, fn: 0, tn: 0 }
  for (const { score, label } of points) {
    const flagged = score >= threshold
    if (flagged && label === 1) c.tp++
    else if (flagged) c.fp++
    else if (label === 1) c.fn++
    else c.tn++
  }
  return c
}

const ratio = (num: number, den: number) => (den === 0 ? null : num / den)

export function rates({ tp, fp, fn }: Confusion): Rates {
  const precision = ratio(tp, tp + fp)
  const recall = ratio(tp, tp + fn)
  // F1 = harmonic mean of precision and recall: punishes either being low.
  const f1 =
    precision === null || recall === null || precision + recall === 0
      ? null
      : (2 * precision * recall) / (precision + recall)
  return { precision, recall, f1 }
}

/**
 * Expected cost of a threshold. A false alert costs 1 unit of reviewer
 * time; a missed case costs `missCost` units (e.g. 10 = "a miss is 10× worse").
 */
export function cost(c: Confusion, missCost: number): number {
  return c.fp + missCost * c.fn
}

/** Candidate thresholds: every distinct score, plus one above the max ("flag nothing"). */
function candidates(points: ScorePoint[]): number[] {
  const unique = [...new Set(points.map((p) => p.score))].sort((a, b) => a - b)
  return [...unique, (unique.at(-1) ?? 0) + 1e-6]
}

/**
 * The threshold with the lowest expected cost. Only thresholds equal to an
 * observed score can change the outcome, so trying each one finds the exact
 * optimum. On ties the higher threshold wins (fewer flags for the same cost).
 */
export function bestThreshold(points: ScorePoint[], missCost: number): number {
  let best = 0.5
  let bestCost = Infinity
  for (const t of candidates(points)) {
    const value = cost(confusionAt(points, t), missCost)
    if (value <= bestCost) {
      best = t
      bestCost = value
    }
  }
  return Math.min(best, 1)
}

export interface CurvePoint {
  threshold: number
  precision: number
  recall: number
}

/** Precision–recall curve: one point per candidate threshold, ordered by recall. */
export function prCurve(points: ScorePoint[]): CurvePoint[] {
  return candidates(points)
    .map((threshold) => {
      const r = rates(confusionAt(points, threshold))
      return { threshold, precision: r.precision ?? 1, recall: r.recall ?? 0 }
    })
    .sort((a, b) => a.recall - b.recall || b.precision - a.precision)
}

export interface Bin {
  from: number
  to: number
  fine: number // photos that were really fine (label 0)
  issue: number // photos that really had a problem (label 1)
}

/**
 * Score histogram split by the truth. If the model is good, fine photos
 * pile up on the left (low scores) and problems on the right; the overlap
 * in the middle is where every threshold has to make mistakes.
 */
export function histogram(points: ScorePoint[], bins = 20): Bin[] {
  const out: Bin[] = Array.from({ length: bins }, (_, i) => ({ from: i / bins, to: (i + 1) / bins, fine: 0, issue: 0 }))
  for (const p of points) {
    const i = Math.min(bins - 1, Math.floor(p.score * bins)) // score 1.0 goes in the last bin
    if (p.label === 1) out[i].issue++
    else out[i].fine++
  }
  return out
}

/** Expected cost at evenly spaced thresholds 0, 1/steps, …, 1 (for the cost chart). */
export function costCurve(points: ScorePoint[], missCost: number, steps = 100): { threshold: number; cost: number }[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const threshold = i / steps
    return { threshold, cost: cost(confusionAt(points, threshold), missCost) }
  })
}

/**
 * Split 100 squares between the four outcomes in proportion to their counts
 * (largest-remainder rounding, so the parts always add up to exactly 100).
 */
export function per100(c: Confusion): Confusion {
  const total = c.tp + c.fp + c.fn + c.tn
  if (total === 0) return { tp: 0, fp: 0, fn: 0, tn: 0 }
  const keys = ['tp', 'fp', 'fn', 'tn'] as const
  const exact = keys.map((k) => (c[k] / total) * 100)
  const floors = exact.map(Math.floor)
  let left = 100 - floors.reduce((a, b) => a + b, 0)
  // Hand the leftover squares to the largest fractional parts.
  const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of order) {
    if (left-- <= 0) break
    floors[i]++
  }
  return { tp: floors[0], fp: floors[1], fn: floors[2], tn: floors[3] }
}
