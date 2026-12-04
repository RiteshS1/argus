import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { ImageOverlay } from '../components/ImageOverlay'
import { ShapBars } from '../components/ShapBars'
import { api, urls } from '../lib/api'
import { DECISION_LABELS, pct } from '../lib/labels'
import type { Decision, ImageDetail, ImageSummary } from '../lib/types'

/** The two verdicts that make sense depend on whether the model flagged the image. */
function choicesFor(image: ImageSummary): { decision: Decision; key: string }[] {
  return image.flagged
    ? [
        { decision: 'confirmed', key: 'c' },
        { decision: 'false_alert', key: 'f' },
      ]
    : [
        { decision: 'missed', key: 'm' },
        { decision: 'ok', key: 'o' },
      ]
}

/**
 * Keyboard-first review queue. Reviewers process hundreds of images, so
 * every action has a key: J/K move, C/F or M/O decide, H toggles the heatmap.
 * After a decision the queue jumps to the next unreviewed image.
 */
export function ReviewPage() {
  const batchId = Number(useParams().batchId)
  const queryClient = useQueryClient()
  const [index, setIndex] = useState(0)
  const [showHeatmap, setShowHeatmap] = useState(true)

  const { data: batch } = useQuery({ queryKey: ['batch', batchId], queryFn: () => api.batch(batchId) })
  const { data: queue = [], isLoading } = useQuery({
    queryKey: ['queue', batchId],
    queryFn: () => api.queue(batchId),
  })
  const current = queue[index] as ImageSummary | undefined
  const { data: detail } = useQuery({
    queryKey: ['image', current?.id],
    queryFn: () => api.image(current!.id),
    enabled: current !== undefined,
  })

  const review = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: Decision }) => api.review(id, decision),
    onSuccess: (updated) => {
      // Update the cached queue in place: no refetch, instant UI.
      const next = queue.map((im) => (im.id === updated.id ? updated : im))
      queryClient.setQueryData(['queue', batchId], next)
      queryClient.invalidateQueries({ queryKey: ['image', updated.id] })
      const pending = next.findIndex((im, i) => i > index && !im.decision)
      if (pending !== -1) setIndex(pending)
    },
  })

  const decide = useCallback(
    (decision: Decision) => current && review.mutate({ id: current.id, decision }),
    [current, review],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !current) return
      const key = e.key.toLowerCase()
      if (key === 'j') setIndex((i) => Math.min(i + 1, queue.length - 1))
      else if (key === 'k') setIndex((i) => Math.max(i - 1, 0))
      else if (key === 'h') setShowHeatmap((v) => !v)
      else {
        const choice = choicesFor(current).find((c) => c.key === key)
        if (choice) decide(choice.decision)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, decide, queue.length])

  if (isLoading) return <p className="p-8 text-mist">Loading review queue…</p>
  if (queue.length === 0)
    return (
      <p className="p-8 text-mist">
        Nothing to review in this batch.{' '}
        <Link to="/" className="text-scan underline">
          Back to batches
        </Link>
      </p>
    )

  const reviewed = queue.filter((im) => im.decision).length

  return (
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[9rem_1fr_22rem]">
      <QueueStrip queue={queue} index={index} onSelect={setIndex} />

      <section aria-label="Image under review" className="min-w-0">
        {detail ? (
          <ImageOverlay image={detail} showHeatmap={showHeatmap} />
        ) : (
          <div className="aspect-square animate-pulse rounded-lg bg-panel" />
        )}
        <p className="mt-3 text-center text-sm text-mist">
          <kbd className="font-mono">J</kbd>/<kbd className="font-mono">K</kbd> next/previous
          {detail?.has_heatmap && (
            <>
              , <kbd className="font-mono">H</kbd> heatmap {showHeatmap ? 'on' : 'off'}
            </>
          )}
        </p>
      </section>

      <aside className="space-y-6">
        <p className="text-sm text-mist">
          <span className="font-mono text-paper">{reviewed}</span> of{' '}
          <span className="font-mono">{queue.length}</span> reviewed
        </p>
        {current && detail && <Verdict image={current} detail={detail} onDecide={decide} busy={review.isPending} />}
        {reviewed === queue.length && batch && (
          <div className="rounded-lg border border-pass/40 p-4">
            <p>Queue complete. Your decisions are now training data.</p>
            <Link
              to={`/metrics/${batch.profile}`}
              className="mt-3 inline-block text-scan underline underline-offset-4"
            >
              Retrain and compare in the metrics lab
            </Link>
          </div>
        )}
      </aside>
    </div>
  )
}

function QueueStrip({
  queue,
  index,
  onSelect,
}: {
  queue: ImageSummary[]
  index: number
  onSelect: (i: number) => void
}) {
  return (
    <nav aria-label="Review queue" className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-y-auto lg:max-h-[calc(100svh-8rem)]">
      {queue.map((im, i) => (
        <button
          key={im.id}
          type="button"
          onClick={() => onSelect(i)}
          aria-current={i === index}
          className={`relative w-20 shrink-0 overflow-hidden rounded border-2 lg:w-full ${
            i === index ? 'border-scan' : 'border-transparent'
          }`}
        >
          <img src={urls.imageFile(im.id)} alt={`Image ${im.position + 1}`} className="aspect-square w-full object-cover" />
          <span
            aria-hidden="true"
            className={`absolute right-1 top-1 size-2.5 rounded-full ${
              im.decision ? 'bg-paper' : im.flagged ? 'bg-flag' : 'bg-audit'
            }`}
          />
          {im.decision && <span className="sr-only">Reviewed</span>}
        </button>
      ))}
    </nav>
  )
}

function Verdict({
  image,
  detail,
  onDecide,
  busy,
}: {
  image: ImageSummary
  detail: ImageDetail
  onDecide: (d: Decision) => void
  busy: boolean
}) {
  const score = image.meta_score ?? 0
  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">
          {image.flagged ? 'Flagged for review' : 'Audit sample'}
        </h1>
        <p className="mt-1 text-sm text-mist">
          {image.flagged
            ? 'The model thinks this image has a problem. Is it right?'
            : 'Not flagged, but picked at random to check what the model misses.'}
        </p>
      </div>

      <ScoreBar score={score} threshold={detail.threshold} />

      {image.reasons.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {image.reasons.map((r) => (
            <li key={r} className="rounded border border-flag/50 px-2 py-0.5 text-sm text-flag">
              {r}
            </li>
          ))}
        </ul>
      )}

      <div>
        <h2 className="mb-3 text-base font-medium">What drove the score</h2>
        <ShapBars items={detail.explanation} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {choicesFor(image).map(({ decision, key }) => {
          const chosen = image.decision === decision
          const positive = decision === 'confirmed' || decision === 'missed'
          return (
            <button
              key={decision}
              type="button"
              disabled={busy}
              onClick={() => onDecide(decision)}
              aria-pressed={chosen}
              className={`rounded-md border px-3 py-2.5 text-left transition-colors disabled:opacity-50 ${
                chosen
                  ? positive
                    ? 'border-flag bg-flag/15'
                    : 'border-pass bg-pass/15'
                  : 'border-rule hover:border-mist'
              }`}
            >
              <span className="block">{DECISION_LABELS[decision]}</span>
              <kbd className="font-mono text-sm text-mist">{key.toUpperCase()}</kbd>
            </button>
          )
        })}
      </div>
    </>
  )
}

/** Score on a 0–1 track with a tick at the flagging threshold. */
function ScoreBar({ score, threshold }: { score: number; threshold: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-mist">Issue score</span>
        <span className={`font-mono text-2xl ${score >= threshold ? 'text-flag' : 'text-pass'}`}>
          {pct(score)}
        </span>
      </div>
      <div
        className="relative mt-2 h-2 rounded bg-rule"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={score}
        aria-label="Issue score"
      >
        <div
          className={`h-full rounded ${score >= threshold ? 'bg-flag' : 'bg-pass'}`}
          style={{ width: pct(score, 1) }}
        />
        <div className="absolute -top-1 h-4 w-0.5 bg-paper" style={{ left: pct(threshold, 1) }} />
      </div>
      <p className="mt-1 text-right text-sm text-mist">threshold {pct(threshold)}</p>
    </div>
  )
}
