import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { Lens } from '../components/scan/Lens'
import { Eye, type EyeState } from '../components/ui/Eye'
import { Tip } from '../components/ui/Tip'
import { Viewfinder } from '../components/ui/Viewfinder'
import { useBatchEvents } from '../hooks/useBatchEvents'
import { api, urls } from '../lib/api'
import { reasonLabel, stageLabel } from '../lib/labels'
import { scanFromBatch, type Slot } from '../lib/scan'

const eyeState = (s: Slot): EyeState => (s.finished ? (s.flagged ? 'flag' : 'pass') : s.stage ? 'looking' : 'closed')
const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Live scan of a batch. The lens wanders over the photo being checked,
 * the stage rail shows which check is running, and the contact sheet shows
 * every photo's eye opening, then turning green (fine) or red (flagged).
 * Everything is driven by the server-sent events in useBatchEvents.
 */
export function ScanPage() {
  const { t } = useTranslation()
  const batchId = Number(useParams().batchId)
  const live = useBatchEvents(batchId)
  const { data: batch } = useQuery({
    queryKey: ['batch', batchId],
    queryFn: () => api.batch(batchId),
    // Poll until the *server* says the batch is finished. The server marks it
    // done only after the audit sample is committed, so the final counts are
    // authoritative (the SSE stream can finish a moment earlier).
    refetchInterval: (query) => (['done', 'failed'].includes(query.state.data?.status ?? '') ? false : 2000),
  })

  // After a server restart there's no event history: rebuild from stored results.
  const scan = live.needsSnapshot && batch ? scanFromBatch(batch, live.stages) : live
  const done = scan.slots.filter((s) => s.finished).length
  const flagged = scan.slots.filter((s) => s.flagged).length
  const total = scan.slots.length || batch?.total || 0
  const active = scan.slots.find((s) => s.stage !== null)
  // What the lens shows: the photo being checked; once finished, the first flagged one.
  const focus = active ?? scan.slots.find((s) => s.flagged) ?? scan.slots.findLast((s) => s.finished)

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display display-wide text-[clamp(1.8rem,3vw,2.8rem)] leading-none">{batch?.name ?? '…'}</h1>
          {batch && <p className="mt-2 font-mono text-xs text-mist">{t('profiles', { returnObjects: true })[batch.profile].name}</p>}
        </div>
        {/* aria-live: screen readers announce progress as it changes. */}
        <p aria-live="polite" className="font-mono text-sm">
          <span className="text-4xl text-paper">{pad(done)}</span>
          <span className="text-mist">/{pad(total)} </span>
          <span className="sr-only">{t('scan.progress', { done, total })}</span>
          {flagged > 0 && <span className="ml-3 bg-flag px-2 py-0.5 text-ink">{t('scan.flagged', { n: flagged })}</span>}
        </p>
      </header>

      {/* Progress bar along the full width, like a film counter. */}
      <div className="h-1 bg-rule" aria-hidden="true">
        <motion.div className="h-full bg-accent" animate={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
      </div>

      <div className="grid gap-10 xl:grid-cols-[minmax(0,34rem)_1fr]">
        <section aria-label={t('scan.looking')}>
          <Viewfinder tone={focus?.flagged ? 'flag' : 'accent'}>
            <div className="relative aspect-square border border-rule bg-coal">
              <AnimatePresence mode="popLayout">
                {focus ? (
                  <motion.div
                    key={focus.imageId}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <Lens
                      src={urls.imageFile(focus.imageId)}
                      alt={t('scan.photo', { n: focus.position + 1 })}
                      moving={!scan.finished}
                      tone={focus.finished ? (focus.flagged ? 'flag' : 'pass') : 'accent'}
                    >
                      <Readout slot={focus} />
                    </Lens>
                  </motion.div>
                ) : (
                  <motion.div key="waiting" className="absolute inset-0 flex flex-col items-center justify-center gap-4" exit={{ opacity: 0 }}>
                    <Eye state="closed" size={72} />
                    <p className="font-mono text-sm text-mist">{t('scan.waiting')}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Viewfinder>
          <StageRail stages={scan.stages} current={active?.stage ?? null} finished={scan.finished} />
        </section>

        <section aria-labelledby="sheet-heading" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="sheet-heading" className="font-mono text-xs font-normal text-mist">
              {t('scan.sheet')}
            </h2>
            <Legend />
          </div>
          <ContactSheet slots={scan.slots} />

          {scan.failed && (
            <p role="alert" className="border border-flag p-4 text-flag">
              {t('scan.failed')}
            </p>
          )}
          {scan.finished && !scan.failed && batch?.status === 'done' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="border border-paper/70 p-6"
            >
              <p className="font-display display-wide text-2xl">{t('scan.doneTitle')}</p>
              <p className="mt-2 max-w-lg text-paper/75">{t('scan.doneBody', { flagged: batch.flagged, audit: batch.audit })}</p>
              <Link to={`/app/batches/${batchId}/review`} className="btn-primary mt-5">
                {t('scan.review', { count: batch.flagged + batch.audit })}
              </Link>
            </motion.div>
          )}
        </section>
      </div>
    </div>
  )
}

/** Instrument readout pinned to the lens frame. */
function Readout({ slot }: { slot: Slot }) {
  const { t } = useTranslation()
  return (
    <div className="pointer-events-none absolute inset-0 flex items-start justify-between gap-2 p-3 font-mono text-xs">
      <span className="bg-ink/85 px-2 py-1">
        {t('scan.photo', { n: slot.position + 1 })}
        {slot.stage && <span className="text-accent"> / {stageLabel(t, slot.stage)}</span>}
      </span>
      {slot.score !== null && (
        <span className={`px-2 py-1 text-ink ${slot.flagged ? 'bg-flag' : 'bg-pass'}`}>P {slot.score.toFixed(2)}</span>
      )}
      {slot.reasons.length > 0 && (
        <ul className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
          {slot.reasons.map((r) => (
            <li key={r} className="border border-flag bg-ink/85 px-2 py-0.5 text-flag">
              {reasonLabel(t, r)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** One eye per pipeline stage: open = running, accent-filled = done. */
function StageRail({ stages, current, finished }: { stages: string[]; current: string | null; finished: boolean }) {
  const { t } = useTranslation()
  const at = current ? stages.indexOf(current) : finished ? stages.length : -1
  return (
    <Tip label={t('scan.stageTip')} side="bottom" className="mt-6 w-full">
      <ol className="flex w-full flex-wrap gap-x-5 gap-y-2">
        {stages.map((stage, i) => {
          const state: EyeState = i < at ? 'pass' : i === at ? 'looking' : 'closed'
          return (
            <li key={stage} className={`flex items-center gap-2 text-sm transition-colors ${state === 'closed' ? 'text-mist' : 'text-paper'}`}>
              <Eye state={state} size={20} />
              {stageLabel(t, stage)}
            </li>
          )
        })}
      </ol>
    </Tip>
  )
}

function ContactSheet({ slots }: { slots: Slot[] }) {
  const { t } = useTranslation()
  return (
    <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {slots.map((s) => {
        const state = eyeState(s)
        return (
          <li
            key={s.imageId}
            className={`relative aspect-square overflow-hidden border transition-colors duration-300 ${
              state === 'flag' ? 'border-flag' : state === 'looking' ? 'border-accent' : 'border-rule'
            }`}
          >
            {s.finished || s.stage ? (
              <img
                src={urls.imageFile(s.imageId)}
                alt={t('scan.photo', { n: s.position + 1 })}
                loading="lazy"
                className={`size-full object-cover transition-[filter] duration-500 ${s.finished ? '' : 'brightness-50 grayscale'}`}
              />
            ) : (
              <span className="flex size-full items-center justify-center bg-coal font-mono text-xs text-mist">{pad(s.position + 1)}</span>
            )}
            <span className="absolute right-1 top-1 bg-ink/80 p-0.5">
              <Eye state={state} size={16} />
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Legend() {
  const { t } = useTranslation()
  const items: [EyeState, string][] = [
    ['closed', t('scan.legend.waiting')],
    ['looking', t('scan.legend.scanning')],
    ['pass', t('scan.legend.fine')],
    ['flag', t('scan.legend.flagged')],
  ]
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-mist">
      {items.map(([state, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <Eye state={state} size={16} />
          {label}
        </li>
      ))}
    </ul>
  )
}
