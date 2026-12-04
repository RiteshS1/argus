/**
 * Scan state machine: folds the stream of batch events into "what is every
 * image doing right now?". A pure reducer (state, event) → state, so it is
 * trivially unit-testable and replaying the same events always rebuilds the
 * same picture (useful when the browser reconnects and the server replays).
 */
import type { BatchDetail, BatchEvent } from './types'

export interface Slot {
  imageId: number
  position: number
  stage: string | null // current pipeline stage, null = waiting
  finished: boolean
  flagged: boolean
  score: number | null
  reasons: string[]
}

export interface ScanState {
  stages: string[]
  slots: Slot[]
  finished: boolean
  failed: boolean
  /** Server had no event history (e.g. after a restart): load results from the batch instead. */
  needsSnapshot: boolean
}

export const initialScan: ScanState = {
  stages: [],
  slots: [],
  finished: false,
  failed: false,
  needsSnapshot: false,
}

function updateSlot(state: ScanState, position: number, patch: Partial<Slot>): ScanState {
  return {
    ...state,
    slots: state.slots.map((s) => (s.position === position ? { ...s, ...patch } : s)),
  }
}

export function scanReducer(state: ScanState, event: BatchEvent): ScanState {
  switch (event.type) {
    case 'batch_start':
      return {
        ...state,
        stages: event.stages,
        slots: event.images.map((im) => ({
          imageId: im.id,
          position: im.position,
          stage: null,
          finished: false,
          flagged: false,
          score: null,
          reasons: [],
        })),
      }
    case 'stage':
      return updateSlot(state, event.position, { stage: event.stage })
    case 'image_done':
      return updateSlot(state, event.position, {
        stage: null,
        finished: true,
        flagged: event.flagged,
        score: event.score,
        reasons: event.reasons,
      })
    case 'batch_done':
      return { ...state, finished: true, needsSnapshot: Boolean(event.snapshot) }
    case 'batch_failed':
      return { ...state, finished: true, failed: true }
  }
}

/** Build a finished scan state from stored batch results (no live events). */
export function scanFromBatch(batch: BatchDetail, stages: string[] = []): ScanState {
  return {
    stages,
    finished: true,
    failed: batch.status === 'failed',
    needsSnapshot: false,
    slots: batch.images.map((im) => ({
      imageId: im.id,
      position: im.position,
      stage: null,
      finished: im.done,
      flagged: im.flagged,
      score: im.meta_score,
      reasons: im.reasons,
    })),
  }
}
