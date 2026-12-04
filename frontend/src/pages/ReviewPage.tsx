import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { ImageOverlay } from '../components/ImageOverlay'
import { ShapBars } from '../components/ShapBars'
import { Term } from '../components/ui/Tip'
import { Viewfinder } from '../components/ui/Viewfinder'
import { api, urls } from '../lib/api'
import { pct, reasonLabel } from '../lib/labels'
import type { Decision, ImageDetail, ImageSummary } from '../lib/types'

const SAVED_NOTE_MS = 4000

/** A positive verdict (there IS a problem) is stored as label 1, otherwise 0. */
const LABEL: Record<Decision, 0 | 1> = { confirmed: 1, missed: 1, false_alert: 0, ok: 0 }

/** What the last keypress or click saved, shown briefly so the jump to another photo makes sense. */
interface SavedNote {
  pos: number
  decision: Decision
  nextPos: number | null // null = nothing left to review
}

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
  const [saved, setSaved] = useState<SavedNote | null>(null)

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
      // Jump to the next photo still waiting for a verdict (after this one first, then from the start).
      const after = next.findIndex((im, i) => i > index && !im.decision)
      const pending = after !== -1 ? after : next.findIndex((im) => !im.decision)
      if (pending !== -1) setIndex(pending)
      setSaved({
        pos: updated.position + 1,
        decision: updated.decision!,
        nextPos: pending === -1 ? null : next[pending].position + 1,
      })
    },
  })

  const decide = useCallback(
    (decision: Decision) => current && review.mutate({ id: current.id, decision }),
    [current, review],
  )

  // Hide the "saved" confirmation a few seconds after each decision.
  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(() => setSaved(null), SAVED_NOTE_MS)
    return () => clearTimeout(timer) // a newer decision restarts the clock
  }, [saved])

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
  const decisions: Record<Decision, string> = t('decisions', { returnObjects: true })

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-label={t('review.queue')} className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-xs text-mist">
          {current && <span className="text-paper">{t('review.position', { pos: current.position + 1, index: index + 1, total: queue.length })}</span>}
          <span>{t('review.progress', { done: reviewed, total: queue.length })}</span>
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
        {detail && <PhotoLegend image={detail} heatmapOn={showHeatmap} />}
        <QueueStrip queue={queue} index={index} onSelect={setIndex} />
        <KeyboardGuide flagged={current?.flagged ?? true} />
      </section>

      <aside className="space-y-7">
        {/* Confirms what was saved and why the photo changed. */}
        <AnimatePresence>
          {saved && (
            <motion.p
              key={`${saved.pos}-${saved.decision}`}
              role="status"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`border-l-4 bg-coal px-3 py-2 text-sm ${LABEL[saved.decision] ? 'border-flag' : 'border-pass'}`}
            >
              {t('review.saved', { pos: saved.pos, decision: decisions[saved.decision], label: LABEL[saved.decision] })}{' '}
              <span className="text-mist">
                {saved.nextPos === null ? t('review.savedDone') : t('review.savedNext', { pos: saved.nextPos })}
              </span>
            </motion.p>
          )}
        </AnimatePresence>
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
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-mist">
        <span>{t('review.stripTitle')}</span>
        <span className="flex flex-wrap gap-3">
          <Swatch className="bg-flag">{t('review.stripLegend.flagged')}</Swatch>
          <Swatch className="bg-audit">{t('review.stripLegend.audit')}</Swatch>
          <Swatch className="bg-paper opacity-60">{t('review.stripLegend.reviewed')}</Swatch>
        </span>
      </div>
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
    </div>
  )
}

function Swatch({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className={`size-2 ${className}`} />
      {children}
    </span>
  )
}

/** Explains the marks drawn on the photo; only lists what this photo actually has. */
function PhotoLegend({ image, heatmapOn }: { image: ImageDetail; heatmapOn: boolean }) {
  const { t } = useTranslation()
  const kinds = [...new Set(image.detections.map((d) => d.kind))]
  if (!image.has_heatmap && kinds.length === 0) return null
  const boxColor = { face: 'border-accent', text: 'border-audit', crack: 'border-flag' } as const
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-paper/80">
      <span className="text-mist">{t('review.legendTitle')}</span>
      {kinds.map((k) => (
        <span key={k} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`size-3 border-2 ${boxColor[k]}`} />
          {t(`review.legend.${k}`)}
        </span>
      ))}
      {image.has_heatmap && (
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-6 bg-gradient-to-r from-[#420a68] via-[#dd513a] to-[#fcffa4]" />
          {t('review.legend.heatmap')}
          <kbd className="border border-rule px-1 font-mono">H</kbd>
          <span className="text-mist">({t(heatmapOn ? 'review.heatmapOn' : 'review.heatmapOff')})</span>
        </span>
      )}
    </div>
  )
}

/**
 * The shortcut legend. Keys that don't apply to the current photo (C/F on an
 * audit sample, M/O on a flagged photo) are dimmed, not hidden, so the full
 * vocabulary stays learnable.
 */
function KeyboardGuide({ flagged }: { flagged: boolean }) {
  const { t } = useTranslation()
  const group = (title: string, keys: ('j' | 'k' | 'h' | 'c' | 'f' | 'm' | 'o')[], active: boolean) => (
    <div className={`transition-opacity ${active ? '' : 'opacity-40'}`}>
      <p className="mb-1.5 text-xs text-mist">{title}</p>
      <ul className="space-y-1.5">
        {keys.map((k) => (
          <li key={k} className="flex items-start gap-2 text-sm">
            <kbd className="min-w-6 border border-paper/40 bg-smoke px-1.5 text-center font-mono text-xs leading-5">{k.toUpperCase()}</kbd>
            <span className="text-paper/85">{t(`review.keyHelp.${k}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
  return (
    <section aria-labelledby="keys-heading" className="border border-rule bg-coal p-4">
      <h2 id="keys-heading" className="font-display text-base">
        {t('review.keyboardTitle')}
      </h2>
      <p className="mt-1 text-xs text-mist">{t('review.keyboardIntro')}</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-3">
        {group(t('review.keysNavigate'), ['j', 'k', 'h'], true)}
        {group(t('review.keysFlagged'), ['c', 'f'], flagged)}
        {group(t('review.keysAudit'), ['m', 'o'], !flagged)}
      </div>
      <p className="mt-4 border-t border-rule pt-3 text-xs text-paper/70">{t('review.afterDecision')}</p>
    </section>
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
              <span className="flex items-center justify-between gap-2">
                <span>{t('decisions', { returnObjects: true })[decision]}</span>
                <kbd className={`border px-1.5 font-mono text-xs ${chosen ? 'border-ink/40 text-ink/80' : 'border-paper/40 text-mist'}`}>
                  {key.toUpperCase()}
                </kbd>
              </span>
              <span className={`mt-1 block text-xs leading-snug ${chosen ? 'text-ink/80' : 'text-paper/65'}`}>{t(`review.hints.${decision}`)}</span>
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
