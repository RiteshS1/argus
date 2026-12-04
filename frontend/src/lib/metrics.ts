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
