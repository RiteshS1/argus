import { describe, expect, it } from 'vitest'

import { initialScan, scanReducer } from './scan'
import type { BatchEvent } from './types'

const events: BatchEvent[] = [
  {
    type: 'batch_start',
    total: 2,
    stages: ['quality', 'faces', 'meta'],
    images: [
      { id: 10, position: 0 },
      { id: 11, position: 1 },
    ],
  },
  { type: 'stage', image_id: 10, position: 0, stage: 'faces' },
]

describe('scanReducer', () => {
  it('tracks the current stage of each image', () => {
    const state = events.reduce(scanReducer, initialScan)
    expect(state.slots.map((s) => s.stage)).toEqual(['faces', null])
  })

  it('records results and completion', () => {
    const state = [
      ...events,
      { type: 'image_done', image_id: 10, position: 0, score: 0.91, flagged: true, reasons: ['Blurry'] },
      { type: 'batch_done', flagged: 1 },
    ].reduce((s, e) => scanReducer(s, e as BatchEvent), initialScan)
    expect(state.slots[0]).toMatchObject({ finished: true, flagged: true, stage: null })
    expect(state.finished).toBe(true)
    expect(state.needsSnapshot).toBe(false)
  })

  it('asks for a snapshot when the server has no history', () => {
    const state = scanReducer(initialScan, { type: 'batch_done', snapshot: true })
    expect(state.needsSnapshot).toBe(true)
  })
})
