import { describe, expect, it } from 'vitest'

import { bestThreshold, confusionAt, cost, prCurve, rates } from './metrics'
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
