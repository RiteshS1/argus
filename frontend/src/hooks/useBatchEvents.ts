import { useEffect, useReducer } from 'react'

import { urls } from '../lib/api'
import { initialScan, scanReducer, type ScanState } from '../lib/scan'
import type { BatchEvent } from '../lib/types'

const EVENT_TYPES: BatchEvent['type'][] = [
  'batch_start',
  'stage',
  'image_done',
  'batch_done',
  'batch_failed',
]

/**
 * Subscribe to a batch's Server-Sent Events and fold them into ScanState.
 *
 * The server names each event (`event: stage`), so we listen per type;
 * `onmessage` only fires for unnamed events. EventSource reconnects by
 * itself after network blips, and the server replays history on reconnect,
 * so we reset the state whenever a fresh `batch_start` arrives.
 */
export function useBatchEvents(batchId: number): ScanState {
  const [state, dispatch] = useReducer(
    (s: ScanState, e: BatchEvent) => scanReducer(e.type === 'batch_start' ? initialScan : s, e),
    initialScan,
  )

  useEffect(() => {
    const source = new EventSource(urls.events(batchId))
    const handlers = EVENT_TYPES.map((type) => {
      const handler = (msg: MessageEvent<string>) => {
        const event = JSON.parse(msg.data) as BatchEvent
        dispatch(event)
        if (event.type === 'batch_done' || event.type === 'batch_failed') source.close()
      }
      source.addEventListener(type, handler)
      return [type, handler] as const
    })
    return () => {
      handlers.forEach(([type, handler]) => source.removeEventListener(type, handler))
      source.close() // stop the stream when the component unmounts
    }
  }, [batchId])

  return state
}
