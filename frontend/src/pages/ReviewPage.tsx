import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { ImageOverlay } from '../components/ImageOverlay'
import { ShapBars } from '../components/ShapBars'
import { Term } from '../components/ui/Tip'
import { Viewfinder } from '../components/ui/Viewfinder'
import { api, urls } from '../lib/api'
import { pct, reasonLabel } from '../lib/labels'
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
  const { t } = useTranslation()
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

  if (isLoading) return <p className="font-mono text-sm text-mist">{t('review.loading')}</p>
  if (queue.length === 0)
    return (
      <p className="text-mist">
        {t('review.empty')}{' '}
        <Link to="/app" className="text-accent underline">
          {t('review.back')}
        </Link>
      </p>
    )

  const reviewed = queue.filter((im) => im.decision).length

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-label={t('review.queue')} className="min-w-0 space-y-6">
        <div className="flex items-center justify-between gap-4 font-mono text-xs text-mist">
          <span>{t('review.progress', { done: reviewed, total: queue.length })}</span>
          <span>
            {t('review.keys')}
            {detail?.has_heatmap && <> / {t(showHeatmap ? 'review.heatmapOn' : 'review.heatmapOff')}</>}
          </span>
        </div>
        <div className="h-1 bg-rule" aria-hidden="true">
          <motion.div className="h-full bg-accent" animate={{ width: `${(reviewed / queue.length) * 100}%` }} />
        </div>
        <Viewfinder tone={current?.flagged ? 'flag' : 'paper'} className="mx-auto w-full max-w-[min(100%,62svh)]">
          {detail ? (
            <ImageOverlay image={detail} showHeatmap={showHeatmap} />
          ) : (
            <div className="aspect-square animate-pulse bg-coal" />
          )}
        </Viewfinder>
        <QueueStrip queue={queue} index={index} onSelect={setIndex} />
      </section>

      <aside className="space-y-7">
        {current && detail && <Verdict image={current} detail={detail} onDecide={decide} busy={review.isPending} />}
        {reviewed === queue.length && batch && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="border border-pass p-5"
          >
            <p>{t('review.complete')}</p>
            <Link to={`/app/metrics/${batch.profile}`} className="btn-primary mt-4">
              {t('review.toMetrics')}
            </Link>
          </motion.div>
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
  const { t } = useTranslation()
  return (
    <nav aria-label={t('review.queue')} className="flex gap-2 overflow-x-auto pb-2">
      {queue.map((im, i) => (
        <button
          key={im.id}
          type="button"
          onClick={() => onSelect(i)}
          aria-current={i === index}
          className={`relative w-16 shrink-0 border-2 transition-[transform,border-color] duration-200 hover:-translate-y-1 ${
            i === index ? 'border-accent' : im.flagged ? 'border-flag/50' : 'border-rule'
          }`}
        >
          <img
            src={urls.imageFile(im.id)}
            alt={`#${im.position + 1}`}
            className={`aspect-square w-full object-cover ${im.decision ? 'opacity-40' : ''}`}
          />
          <span
            aria-hidden="true"
            className={`absolute right-0.5 top-0.5 size-2 ${im.decision ? 'bg-paper' : im.flagged ? 'bg-flag' : 'bg-audit'}`}
          />
          {im.decision && <span className="sr-only">{t('review.reviewed')}</span>}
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
  const { t } = useTranslation()
  const score = image.meta_score ?? 0
  return (
    <>
      <div>
        <p className={`inline-block px-2 py-0.5 font-mono text-xs text-ink ${image.flagged ? 'bg-flag' : 'bg-audit'}`}>
          #{image.position + 1}
        </p>
        <h1 className="mt-3 font-display display-wide text-2xl">{image.flagged ? t('review.flaggedTitle') : t('review.auditTitle')}</h1>
        <p className="mt-1 text-sm text-paper/75">{image.flagged ? t('review.flaggedBody') : t('review.auditBody')}</p>
      </div>

      <ScoreBar score={score} threshold={detail.threshold} />

      {image.reasons.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {image.reasons.map((r) => (
            <li key={r} className="border border-flag px-2 py-0.5 text-sm text-flag">
              {reasonLabel(t, r)}
            </li>
          ))}
        </ul>
      )}

      <div>
        <h2 className="mb-3 text-base">
          <Term tip={t('review.driversTip')}>{t('review.drivers')}</Term>
        </h2>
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
              className={`border-2 px-3 py-3 text-left transition-colors duration-150 disabled:opacity-50 ${
                chosen
                  ? positive
                    ? 'border-flag bg-flag text-ink'
                    : 'border-pass bg-pass text-ink'
                  : positive
                    ? 'border-paper/60 hover:border-flag'
                    : 'border-paper/60 hover:border-pass'
              }`}
            >
              <span className="block">{t('decisions', { returnObjects: true })[decision]}</span>
              <kbd className={`font-mono text-sm ${chosen ? 'text-ink/70' : 'text-mist'}`}>{key.toUpperCase()}</kbd>
            </button>
          )
        })}
      </div>
    </>
  )
}

/** Score on a 0–1 track with a tick at the flagging threshold. */
function ScoreBar({ score, threshold }: { score: number; threshold: number }) {
  const { t } = useTranslation()
  const over = score >= threshold
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-xs text-mist">{t('review.score')}</span>
        <span className={`font-display display-wide text-4xl ${over ? 'text-flag' : 'text-pass'}`}>{pct(score)}</span>
      </div>
      <div
        className="relative mt-2 h-3 border border-paper/50"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={score}
        aria-label={t('review.score')}
      >
        <motion.div
          className={`h-full ${over ? 'bg-flag' : 'bg-pass'}`}
          initial={{ width: 0 }}
          animate={{ width: pct(score, 1) }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
        <div className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-paper" style={{ left: pct(threshold, 1) }} />
      </div>
      <p className="mt-1 text-right font-mono text-xs text-mist">{t('review.threshold', { value: pct(threshold) })}</p>
    </div>
  )
}
