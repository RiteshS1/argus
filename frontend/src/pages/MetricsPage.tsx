import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, useParams } from 'react-router'

import { CostCurve, PlainSummary, ScoreHistogram, UnitChart } from '../components/charts/MetricsCharts'
import { ConfusionMatrix } from '../components/ConfusionMatrix'
import { PRCurve } from '../components/PRCurve'
import { Term } from '../components/ui/Tip'
import { api } from '../lib/api'
import { pct } from '../lib/labels'
import { bestThreshold, confusionAt, prCurve, rates } from '../lib/metrics'
import type { ModelVersion, Profile } from '../lib/types'

type Source = 'seed' | 'reviewed'
const PROFILE_KEYS: Profile[] = ['portrait', 'inspection']

/**
 * Metrics lab: explore the trade-off between false alerts and missed issues.
 * All metrics are computed in the browser from (score, label) pairs, so the
 * sliders respond instantly. "Apply" saves the threshold on the server,
 * which re-flags every unreviewed image.
 */
export function MetricsPage() {
  const { t } = useTranslation()
  const profile = (useParams().profile ?? 'portrait') as Profile
  const queryClient = useQueryClient()
  const { data } = useQuery({ queryKey: ['metrics', profile], queryFn: () => api.metrics(profile) })
  const { data: versions = [] } = useQuery({
    queryKey: ['versions', profile],
    queryFn: () => api.versions(profile),
  })

  const [source, setSource] = useState<Source>('seed')
  const [missCost, setMissCost] = useState(5)
  // `draft` is the slider position the user is exploring; until they move
  // it, the slider shows the threshold saved on the server (derived, not copied).
  const [draft, setDraft] = useState<number | null>(null)
  const threshold = draft ?? data?.threshold ?? 0.5
  const setThreshold = setDraft

  // Memoised so the array identity is stable and the useMemos below don't recompute every render.
  const points = useMemo(() => data?.[source] ?? [], [data, source])
  const confusion = useMemo(() => confusionAt(points, threshold), [points, threshold])
  const r = rates(confusion)
  const curve = useMemo(() => prCurve(points), [points])
  const recommended = useMemo(() => bestThreshold(points, missCost), [points, missCost])

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['metrics', profile] })
    queryClient.invalidateQueries({ queryKey: ['versions', profile] })
  }
  const apply = useMutation({
    mutationFn: () => api.setThreshold(profile, threshold),
    onSuccess: () => {
      setDraft(null) // the server value is now the source of truth again
      refresh()
    },
  })
  const retrain = useMutation({ mutationFn: () => api.retrain(profile), onSuccess: refresh })
  return (
    <div className="space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display display-wide text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.95]">{t('metrics.title')}</h1>
          <p className="mt-3 max-w-xl text-paper/75">{t('metrics.body')}</p>
        </div>
        <nav className="flex border border-paper/60" aria-label="Profile">
          {PROFILE_KEYS.map((p) => (
            <NavLink
              key={p}
              to={`/app/metrics/${p}`}
              className={({ isActive }) =>
                `px-4 py-1.5 text-sm transition-colors ${isActive ? 'bg-accent text-ink' : 'text-paper hover:text-accent'}`
              }
            >
              {t('profiles', { returnObjects: true })[p].name}
            </NavLink>
          ))}
        </nav>
      </header>

      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="mb-2 font-mono text-xs text-mist">{t('metrics.evaluateOn')}</legend>
        <Radio checked={source === 'seed'} onChange={() => setSource('seed')}>
          {t('metrics.seed', { n: data?.seed.length ?? 0 })}
        </Radio>
        <Radio checked={source === 'reviewed'} onChange={() => setSource('reviewed')}>
          {t('metrics.reviewed', { n: data?.reviewed.length ?? 0 })}
        </Radio>
      </fieldset>

      {points.length === 0 ? (
        <p className="text-mist">{t('metrics.empty')}</p>
      ) : (
        <>
          <PlainSummary c={confusion} threshold={threshold} />

          <div className="grid gap-12 2xl:grid-cols-[3fr_2fr]">
            <section className="space-y-7" aria-label="Threshold controls">
            <Slider
              label={<Term tip={t('metrics.tips.threshold')}>{t('metrics.thresholdLabel')}</Term>}
              name={t('metrics.thresholdLabel')}
              value={threshold}
              display={pct(threshold)}
              onChange={setThreshold}
              min={0}
              max={1}
              step={0.01}
            />
            <Slider
              label={<Term tip={t('metrics.tips.cost')}>{t('metrics.costLabel')}</Term>}
              name={t('metrics.costLabel')}
              value={missCost}
              display={t('metrics.costValue', { count: missCost })}
              onChange={setMissCost}
              min={1}
              max={20}
              step={1}
            />
            <div className="flex flex-wrap items-center gap-3 border border-paper/60 p-4">
              <p className="mr-auto">
                {t('metrics.suggestion')} <span className="font-mono text-accent">{pct(recommended)}</span>
              </p>
              <button type="button" onClick={() => setThreshold(Number(recommended.toFixed(2)))} className="btn-ghost !px-3 !py-1.5 text-sm">
                {t('metrics.useSuggestion')}
              </button>
              <button
                type="button"
                disabled={apply.isPending || threshold === data?.threshold}
                onClick={() => apply.mutate()}
                className="btn-primary !px-3 !py-1.5 text-sm"
              >
                {apply.isPending ? t('metrics.applying') : t('metrics.apply')}
              </button>
            </div>
            {apply.isSuccess && <p className="text-sm text-mist">{t('metrics.applied')}</p>}

            <dl className="grid grid-cols-3 border-y border-rule">
              <Stat label={<Term tip={t('metrics.tips.precision')}>{t('metrics.precision')}</Term>} value={pct(r.precision)} />
              <Stat label={<Term tip={t('metrics.tips.recall')}>{t('metrics.recall')}</Term>} value={pct(r.recall)} />
              <Stat label={<Term tip={t('metrics.tips.f1')}>{t('metrics.f1')}</Term>} value={pct(r.f1)} />
            </dl>
            </section>
            <UnitChart c={confusion} />
          </div>

          <div className="grid gap-12 xl:grid-cols-2">
            <ScoreHistogram points={points} threshold={threshold} />
            <CostCurve points={points} missCost={missCost} threshold={threshold} />
          </div>

          <div className="grid gap-12 xl:grid-cols-2">
            <ConfusionMatrix c={confusion} />
            <section aria-label={t('metrics.curve')} className="space-y-3">
              <h2 className="font-display text-lg">
                <Term tip={t('metrics.tips.curve')} side="bottom">
                  {t('metrics.curve')}
                </Term>
              </h2>
              <PRCurve curve={curve} current={{ precision: r.precision ?? 1, recall: r.recall ?? 0 }} />
            </section>
          </div>
        </>
      )}

      <Versions versions={versions} onRetrain={() => retrain.mutate()} busy={retrain.isPending} error={retrain.error} />
    </div>
  )
}

function Versions({
  versions,
  onRetrain,
  busy,
  error,
}: {
  versions: ModelVersion[]
  onRetrain: () => void
  busy: boolean
  error: Error | null
}) {
  const { t } = useTranslation()
  const [version, rows, human, lgbm, base, thr] = t('metrics.cols', { returnObjects: true })
  return (
    <section aria-labelledby="versions-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="versions-heading" className="font-display display-wide text-2xl">
            {t('metrics.versions')}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/70">{t('metrics.versionsBody')}</p>
        </div>
        <button type="button" onClick={onRetrain} disabled={busy} className="btn-primary">
          {busy ? t('metrics.retraining') : t('metrics.retrain')}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-flag">
          {error.message}
        </p>
      )}
      <div className="overflow-x-auto border-t border-paper/70">
        <table className="w-full text-left text-sm">
          <thead className="font-mono text-xs text-mist">
            <tr className="border-b border-rule">
              <th className="py-3 pr-4 font-normal">{version}</th>
              <th className="py-3 pr-4 font-normal">{rows}</th>
              <th className="py-3 pr-4 font-normal">{human}</th>
              <th className="py-3 pr-4 font-normal">
                <Term tip={<>{t('metrics.tips.auc')} {t('metrics.tips.ap')}</>}>{lgbm}</Term>
              </th>
              <th className="py-3 pr-4 font-normal">{base}</th>
              <th className="py-3 pr-4 font-normal">{t('metrics.vsBaseline')}</th>
              <th className="py-3 font-normal">{thr}</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {versions.map((v) => (
              <tr key={v.id} className={`border-b border-rule transition-colors hover:bg-coal ${v.is_active ? 'text-paper' : 'text-paper/70'}`}>
                <td className="py-3 pr-4">
                  v{v.version} {v.is_active && <span className="ml-1 bg-accent px-1.5 text-xs text-ink">{t('metrics.active')}</span>}
                </td>
                <td className="py-3 pr-4">{v.n_train}</td>
                <td className="py-3 pr-4">{v.n_human}</td>
                <td className="py-3 pr-4">
                  {v.metrics.lightgbm.roc_auc.toFixed(3)} / {v.metrics.lightgbm.avg_precision.toFixed(3)}
                </td>
                <td className="py-3 pr-4 text-mist">
                  {v.metrics.baseline.roc_auc.toFixed(3)} / {v.metrics.baseline.avg_precision.toFixed(3)}
                </td>
                <BaselineDelta lgbm={v.metrics.lightgbm.roc_auc} base={v.metrics.baseline.roc_auc} />
                <td className="py-3">{pct(v.threshold)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** LightGBM AUC minus baseline AUC: green when the complex model earns its place. */
function BaselineDelta({ lgbm, base }: { lgbm: number; base: number }) {
  const d = lgbm - base
  return <td className={`py-3 pr-4 ${d >= 0 ? 'text-pass' : 'text-flag'}`}>{(d >= 0 ? '+' : '') + d.toFixed(3)}</td>
}

function Slider(props: {
  label: ReactNode
  /** Plain-text name for screen readers (the visible label holds a tooltip). */
  name: string
  value: number
  display: string
  onChange: (v: number) => void
  min: number
  max: number
  step: number
}) {
  const { label, name, value, display, onChange, ...range } = props
  return (
    <div>
      <div className="flex justify-between gap-4">
        <span>{label}</span>
        <span className="font-mono text-accent">{display}</span>
      </div>
      <input
        type="range"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={name}
        aria-valuetext={display}
        className="mt-3 w-full accent-accent"
        {...range}
      />
    </div>
  )
}

function Radio({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 transition-colors hover:text-accent">
      <input type="radio" checked={checked} onChange={onChange} className="accent-accent" />
      {children}
    </label>
  )
}

function Stat({ label, value }: { label: ReactNode; value: string }) {
  return (
    <div className="border-r border-rule py-4 pl-4 first:pl-0 last:border-r-0">
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="mt-1 font-display display-wide text-3xl">{value}</dd>
    </div>
  )
}
