import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'

import { DnaHelix } from '../components/three/DnaHelix'
import { ScanBeam } from '../components/ScanBeam'
import { useBatchEvents } from '../hooks/useBatchEvents'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { api } from '../lib/api'
import { PROFILES, STAGE_LABELS } from '../lib/labels'
import { scanFromBatch } from '../lib/scan'

/** Live view of a batch being scanned: the DNA helix plus a stage readout. */
export default function ScanPage() {
  const batchId = Number(useParams().batchId)
  const still = useReducedMotion()
  const live = useBatchEvents(batchId)
  const { data: batch } = useQuery({
    queryKey: ['batch', batchId],
    queryFn: () => api.batch(batchId),
    // Poll until the *server* says the batch is finished. The server marks it
    // done only after the audit sample is committed, so the final counts are
    // authoritative (the SSE stream can finish a moment earlier).
    refetchInterval: (query) =>
      ['done', 'failed'].includes(query.state.data?.status ?? '') ? false : 2000,
  })

  // After a server restart there's no event history: rebuild from stored results.
  const scan = live.needsSnapshot && batch ? scanFromBatch(batch, live.stages) : live
  const done = scan.slots.filter((s) => s.finished).length
  const flagged = scan.slots.filter((s) => s.flagged).length
  const active = scan.slots.find((s) => s.stage !== null)
  const total = scan.slots.length || batch?.total || 0

  return (
    <div className="grid min-h-[calc(100svh-57px)] lg:grid-cols-[1fr_20rem]">
      <section className="relative min-h-[50svh]" aria-label="Scan progress">
        <DnaHelix slots={scan.slots} still={still} />
        <Legend />
      </section>

      <aside className="flex flex-col gap-6 border-t border-rule p-6 lg:border-l lg:border-t-0">
        <div>
          <h1 className="text-2xl font-semibold">{batch?.name ?? 'Batch'}</h1>
          {batch && <p className="text-sm text-mist">{PROFILES[batch.profile].name}</p>}
        </div>

        {/* aria-live: screen readers announce progress as it changes. */}
        <p aria-live="polite" className="text-lg">
          <span className="font-mono text-3xl">{done}</span>
          <span className="text-mist"> of </span>
          <span className="font-mono">{total}</span>
          <span className="text-mist"> scanned</span>
          {flagged > 0 && (
            <>
              <span className="text-mist">, </span>
              <span className="font-mono text-flag">{flagged}</span>
              <span className="text-mist"> flagged</span>
            </>
          )}
        </p>

        {active && !scan.finished && (
          <>
            <ScanBeam imageId={active.imageId} label={`Image ${active.position + 1}`} />
            <ol className="space-y-1.5">
              {scan.stages.map((stage) => {
                const index = scan.stages.indexOf(stage)
                const current = scan.stages.indexOf(active.stage ?? '')
                const state = index < current ? 'done' : index === current ? 'now' : 'todo'
                return (
                  <li key={stage} className="flex items-center gap-2.5 text-sm">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${
                        state === 'done' ? 'bg-pass' : state === 'now' ? 'bg-scan' : 'bg-rule'
                      }`}
                    />
                    <span className={state === 'todo' ? 'text-mist' : ''}>
                      {STAGE_LABELS[stage] ?? stage}
                    </span>
                  </li>
                )
              })}
            </ol>
          </>
        )}

        {scan.failed && (
          <p role="alert" className="text-flag">
            This batch failed to process. Check the server logs, then upload it again.
          </p>
        )}

        {scan.finished && !scan.failed && batch && (
          <div className="space-y-3">
            <p className="text-mist">
              {batch.flagged} flagged and {batch.audit} picked for an audit. The audit sample lets us
              measure what the model misses.
            </p>
            <Link
              to={`/batches/${batchId}/review`}
              className="inline-block rounded-md bg-scan px-5 py-2.5 font-medium text-ink"
            >
              Review {batch.flagged + batch.audit} images
            </Link>
          </div>
        )}
      </aside>
    </div>
  )
}

function Legend() {
  const items = [
    ['bg-idle', 'Waiting'],
    ['bg-scan', 'Scanning'],
    ['bg-pass', 'Looks fine'],
    ['bg-flag', 'Flagged'],
  ] as const
  return (
    <ul className="absolute bottom-4 left-4 flex flex-wrap gap-4 text-sm text-mist">
      {items.map(([color, label]) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className={`size-2.5 rounded-full ${color}`} />
          {label}
        </li>
      ))}
    </ul>
  )
}
