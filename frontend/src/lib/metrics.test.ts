import { describe, expect, it } from 'vitest'

import { bestThreshold, confusionAt, cost, costCurve, histogram, per100, prCurve, rates } from './metrics'
import type { ScorePoint } from './types'

// Hand-checkable dataset: 3 real issues, 3 fine images.
const points: ScorePoint[] = [
  { score: 0.9, label: 1 },
  { score: 0.8, label: 0 },
  { score: 0.7, label: 1 },
  { score: 0.4, label: 0 },
  { score: 0.3, label: 1 },
  { score: 0.1, label: 0 },
]

describe('confusionAt', () => {
  it('counts outcomes at a threshold (score >= t is flagged)', () => {
    expect(confusionAt(points, 0.5)).toEqual({ tp: 2, fp: 1, fn: 1, tn: 2 })
    expect(confusionAt(points, 0.0)).toEqual({ tp: 3, fp: 3, fn: 0, tn: 0 })
  })
})

describe('rates', () => {
  it('computes precision, recall and F1', () => {
    const r = rates({ tp: 2, fp: 1, fn: 1, tn: 2 })
    expect(r.precision).toBeCloseTo(2 / 3)
    expect(r.recall).toBeCloseTo(2 / 3)
    expect(r.f1).toBeCloseTo(2 / 3)
  })

  it('returns null instead of dividing by zero', () => {
    expect(rates({ tp: 0, fp: 0, fn: 2, tn: 1 }).precision).toBeNull()
    expect(rates({ tp: 0, fp: 1, fn: 0, tn: 1 }).recall).toBeNull()
  })
})

describe('bestThreshold', () => {
  it('lowers the threshold when misses are expensive', () => {
    const cheapMiss = bestThreshold(points, 0.5)
    const expensiveMiss = bestThreshold(points, 10)
    expect(expensiveMiss).toBeLessThan(cheapMiss)
    // With misses 10× worse, catching every issue (t = 0.3) is optimal.
    expect(expensiveMiss).toBe(0.3)
    expect(cost(confusionAt(points, expensiveMiss), 10)).toBe(2) // two false alerts
  })
})

describe('prCurve', () => {
  it('spans recall from 0 to 1', () => {
    const curve = prCurve(points)
    expect(curve[0].recall).toBe(0)
    expect(curve.at(-1)?.recall).toBe(1)
  })
})

describe('histogram', () => {
  it('bins scores by truth, with 1.0 in the last bin', () => {
    const bins = histogram(
      [
        { score: 0.05, label: 0 },
        { score: 0.95, label: 1 },
        { score: 1, label: 1 },
        { score: 0.5, label: 0 },
      ],
      4,
    )
    expect(bins.map((b) => [b.fine, b.issue])).toEqual([
      [1, 0],
      [0, 0],
      [1, 0],
      [0, 2],
    ])
  })
})

describe('costCurve', () => {
  it('evaluates cost at evenly spaced thresholds', () => {
    const pts = [
      { score: 0.2, label: 0 as const },
      { score: 0.8, label: 1 as const },
    ]
    const curve = costCurve(pts, 5, 2) // thresholds 0, 0.5, 1
    expect(curve).toEqual([
      { threshold: 0, cost: 1 }, // flags both: one false alert
      { threshold: 0.5, cost: 0 }, // perfect split
      { threshold: 1, cost: 5 }, // flags nothing: one miss × 5
    ])
  })
})

describe('per100', () => {
  it('always sums to exactly 100', () => {
    const out = per100({ tp: 1, fp: 1, fn: 1, tn: 0 })
    expect(out.tp + out.fp + out.fn + out.tn).toBe(100)
    expect(out).toEqual({ tp: 34, fp: 33, fn: 33, tn: 0 })
  })
})
