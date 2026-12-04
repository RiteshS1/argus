import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import type en from '../i18n/locales/en.json'
import { api } from '../lib/api'

/** A step of the flow; its copy lives under `pipeline.nodes` in the locale files. */
type NodeId = keyof typeof en.pipeline.nodes

/** What kind of actor a step is; sets its colour stripe (see the legend). */
type Kind = 'human' | 'backend' | 'cv' | 'ml' | 'decide'

const KIND_BORDER: Record<Kind, string> = {
  human: 'border-l-human',
  backend: 'border-l-mist',
  cv: 'border-l-cv',
  ml: 'border-l-ml',
  decide: 'border-l-decide',
}
const KIND_SWATCH: Record<Kind, string> = {
  human: 'bg-human',
  backend: 'bg-mist',
  cv: 'bg-cv',
  ml: 'bg-ml',
  decide: 'bg-decide',
}

/** Counts printed on the arrows. Falls back to an example batch of 10. */
interface FlowCounts {
  total: number
  flagged: number
  audit: number
  passed: number
}
const EXAMPLE: FlowCounts = { total: 10, flagged: 4, audit: 1, passed: 5 }

/**
 * "How it flows": the whole system as a flowchart, from an upload to a
 * decision and back into the model. Every step is a button that expands to
 * show its stack, its file in the repo and what it produces. Numbers on the
 * arrows come from the user's latest finished batch, so the chart describes
 * *their* data, not a made-up one.
 */
export function PipelinePage() {
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | null>('upload')
  const { data: batches } = useQuery({ queryKey: ['batches'], queryFn: api.batches })

  const latest = batches?.filter((b) => b.status === 'done').sort((a, b) => b.id - a.id)[0]
  const counts: FlowCounts = latest
    ? { total: latest.total, flagged: latest.flagged, audit: latest.audit, passed: latest.total - latest.flagged - latest.audit }
    : EXAMPLE

  // `slot` keeps the two "Image quality" boxes (one per lane) independent.
  const node = (id: NodeId, kind: Kind, slot: string = id) => (
    <Step id={id} kind={kind} open={open === slot} onToggle={() => setOpen(open === slot ? null : slot)} />
  )

  return (
    <div className="space-y-10">
      <header className="max-w-3xl">
        <h1 className="font-display display-wide text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.95]">{t('pipeline.title')}</h1>
        <p className="mt-3 text-paper/75">{t('pipeline.body')}</p>
        <p className="mt-2 font-mono text-xs text-mist">{latest ? t('pipeline.live', { n: latest.total }) : t('pipeline.example')}</p>
      </header>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-paper/80" aria-label="Legend">
        {(Object.keys(KIND_SWATCH) as Kind[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span className={`size-3 ${KIND_SWATCH[k]}`} aria-hidden="true" />
            {t('pipeline.legend', { returnObjects: true })[k]}
          </li>
        ))}
      </ul>

      <div className="mx-auto flex max-w-3xl flex-col items-stretch">
        {node('upload', 'human')}
        <Edge label={t('pipeline.edges.photos', { n: counts.total })} />
        {node('server', 'backend')}
        <Edge label={t('pipeline.edges.oneByOne')} />
        {node('gate', 'backend')}
        <Edge />

        {/* The profile splits the flow into two lanes of checks. */}
        <div className="grid gap-4 border border-dashed border-rule p-4 sm:grid-cols-2">
          <Lane title={t('pipeline.lanes.portrait')}>
            {node('quality', 'cv')}
            <Edge short />
            {node('faces', 'cv')}
          </Lane>
          <Lane title={t('pipeline.lanes.inspection')}>
            {node('quality', 'cv', 'quality-inspection')}
            <Edge short />
            {node('ocr', 'cv')}
            <Edge short />
            {node('crack', 'cv')}
          </Lane>
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs text-mist">
          <span className="mt-1 size-2 shrink-0 animate-pulse rounded-full bg-accent" aria-hidden="true" />
          {t('pipeline.sse')}
        </p>

        <Edge label={t('pipeline.edges.features')} />
        {node('features', 'backend')}
        <Edge label={t('pipeline.edges.score')} />
        {node('meta', 'ml')}
        <Edge />
        <Decision counts={counts} />
        <Edge label={t('pipeline.edges.toReview', { n: counts.flagged + counts.audit })} />
        {node('review', 'human')}
        <Edge label={t('pipeline.edges.labels')} />
        {node('retrain', 'ml')}

        {/* The loop back to the model: the human-in-the-loop part. */}
        <div className="mt-4 flex items-center gap-3 border border-dashed border-ml/60 px-4 py-3 text-sm text-paper/85">
          <span aria-hidden="true" className="font-mono text-lg text-ml">↺</span>
          {t('pipeline.loop')}
        </div>
      </div>

      <LabelsTable />
    </div>
  )
}

/** One step of the flow. Click to expand its stack, code path and output. */
function Step({ id, kind, open, onToggle }: { id: NodeId; kind: Kind; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  const n = t('pipeline.nodes', { returnObjects: true })[id]
  return (
    <div
      className={`border border-l-4 bg-coal transition-colors duration-200 ${KIND_BORDER[kind]} ${
        open ? 'border-paper/40' : 'border-rule hover:border-paper/30'
      }`}
    >
      <button type="button" onClick={onToggle} aria-expanded={open} className="group flex w-full items-start justify-between gap-4 p-4 text-left">
        <span>
          <span className="block font-display text-lg">{n.title}</span>
          <span className="mt-1 block text-sm text-paper/70">{n.body}</span>
        </span>
        <span aria-hidden="true" className={`mt-1 font-mono text-mist transition-transform duration-300 group-hover:text-paper ${open ? 'rotate-90' : ''}`}>
          ›
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.dl
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="grid gap-x-4 gap-y-2 overflow-hidden px-4 text-sm sm:grid-cols-[7rem_1fr]"
          >
            <dt className="text-mist">{t('pipeline.stack')}</dt>
            <dd className="flex flex-wrap gap-1.5">
              {n.tech.map((tech) => (
                <span key={tech} className="border border-rule bg-smoke px-2 py-0.5 text-xs">
                  {tech}
                </span>
              ))}
            </dd>
            <dt className="text-mist">{t('pipeline.code')}</dt>
            <dd className="break-all font-mono text-xs text-accent">{n.code}</dd>
            <dt className="pb-4 text-mist">{t('pipeline.output')}</dt>
            <dd className="pb-4 font-mono text-xs">{n.output}</dd>
          </motion.dl>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * A connector: a vertical line whose dashes flow downward (CSS animation of
 * the background position, so it costs no JavaScript), with an optional
 * label saying what travels along it.
 */
function Edge({ label, short = false }: { label?: string; short?: boolean }) {
  return (
    <div className={`relative flex items-center ${short ? 'h-6' : 'h-14'} pl-8`} aria-hidden={label ? undefined : true}>
      <span className="flow-line absolute inset-y-0 left-8 w-0.5" />
      {label && <span className="ml-5 font-mono text-xs text-mist">{label}</span>}
    </div>
  )
}

function Lane({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-mono text-xs text-mist">{title}</p>
      <div className="flex flex-col">{children}</div>
    </div>
  )
}

/**
 * The decision for one photo, drawn as two diamonds:
 *   score ≥ threshold → Flagged
 *   otherwise, won the 10% audit draw → Audit sample
 *   otherwise → Passed
 */
function Decision({ counts }: { counts: FlowCounts }) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-[8.5rem_1fr] items-center gap-x-4 gap-y-3 sm:grid-cols-[11rem_1fr]">
      <Diamond text={t('pipeline.decision.question')} />
      <Outcome arrow={t('pipeline.decision.yes')} title={t('pipeline.decision.flagged')} body={t('pipeline.decision.flaggedBody')} count={counts.flagged} tone="flag" />
      <p className="justify-self-center font-mono text-xs text-mist">↓ {t('pipeline.decision.no')}</p>
      <span />
      <Diamond text={t('pipeline.decision.random')} />
      <Outcome arrow={t('pipeline.decision.yes')} title={t('pipeline.decision.audit')} body={t('pipeline.decision.auditBody')} count={counts.audit} tone="audit" />
      <p className="justify-self-center font-mono text-xs text-mist">↓ {t('pipeline.decision.no')}</p>
      <span />
      <span />
      <Outcome title={t('pipeline.decision.passed')} body={t('pipeline.decision.passedBody')} count={counts.passed} tone="tn" />
    </div>
  )
}

function Diamond({ text }: { text: string }) {
  return (
    <div className="relative mx-auto flex aspect-square w-full max-w-[9.5rem] items-center justify-center">
      <span className="absolute inset-[14%] rotate-45 border-2 border-decide bg-coal" aria-hidden="true" />
      <span className="relative px-6 text-center text-xs leading-tight">{text}</span>
    </div>
  )
}

type Tone = 'flag' | 'audit' | 'tn'
const TONE_BORDER: Record<Tone, string> = { flag: 'border-flag', audit: 'border-audit', tn: 'border-tn' }
const TONE_TEXT: Record<Tone, string> = { flag: 'text-flag', audit: 'text-audit', tn: 'text-tn' }

function Outcome(props: { arrow?: string; title: string; body: string; count: number; tone: Tone }) {
  return (
    <div className="flex items-center gap-3">
      {props.arrow && <span className="hidden shrink-0 font-mono text-xs text-mist sm:inline">{props.arrow} →</span>}
      <div className={`flex flex-1 items-center justify-between gap-4 border-l-4 bg-coal p-3 ${TONE_BORDER[props.tone]}`}>
        <div>
          <p className="font-display">{props.title}</p>
          <p className="text-xs text-paper/70">{props.body}</p>
        </div>
        <p className={`font-display display-wide text-3xl ${TONE_TEXT[props.tone]}`}>{props.count}</p>
      </div>
    </div>
  )
}

/** How every review outcome turns into a training label (or doesn't). */
function LabelsTable() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="labels-heading" className="mx-auto max-w-3xl">
      <h2 id="labels-heading" className="font-display display-wide text-2xl">
        {t('pipeline.labelsTitle')}
      </h2>
      <div className="mt-4 overflow-x-auto border-t border-paper/40">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-mist">
            <tr className="border-b border-rule">
              {t('pipeline.labelsCols', { returnObjects: true }).map((c) => (
                <th key={c} className="py-2 pr-4 font-normal">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t('pipeline.labels', { returnObjects: true }).map(([model, you, label, meaning]) => (
              <tr key={model + you} className="border-b border-rule transition-colors hover:bg-coal">
                <td className="py-2.5 pr-4">{model}</td>
                <td className="py-2.5 pr-4">{you}</td>
                <td className={`py-2.5 pr-4 font-mono ${label === '1' ? 'text-flag' : label === '0' ? 'text-pass' : 'text-mist'}`}>{label}</td>
                <td className="py-2.5 text-paper/75">{meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
