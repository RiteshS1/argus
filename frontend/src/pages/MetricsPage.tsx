import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { NavLink, useParams } from 'react-router'

import { ConfusionMatrix } from '../components/ConfusionMatrix'
import { PRCurve } from '../components/PRCurve'
import { api } from '../lib/api'
import { PROFILES, pct } from '../lib/labels'
import { bestThreshold, confusionAt, prCurve, rates } from '../lib/metrics'
import type { ModelVersion, Profile } from '../lib/types'

type Source = 'seed' | 'reviewed'

/**
 * Metrics lab: explore the trade-off between false alerts and missed issues.
 * All metrics are computed in the browser from (score, label) pairs, so the
 * sliders respond instantly. "Apply" saves the threshold on the server,
 * which re-flags every unreviewed image.
 */
export function MetricsPage() {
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
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Metrics lab</h1>
          <p className="mt-1 max-w-xl text-mist">
            Every threshold trades false alerts against missed issues. Set how costly a miss is, and
            Argus suggests the threshold with the lowest total cost.
          </p>
        </div>
        <nav className="flex gap-1" aria-label="Profile">
          {(Object.keys(PROFILES) as Profile[]).map((p) => (
            <NavLink
              key={p}
              to={`/metrics/${p}`}
              className={({ isActive }) =>
                `rounded px-3 py-1.5 text-sm ${isActive ? 'bg-panel text-paper' : 'text-mist hover:text-paper'}`
              }
            >
              {PROFILES[p].name}
            </NavLink>
          ))}
        </nav>
      </header>

      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className="mb-2 text-sm text-mist">Evaluate on</legend>
        <Radio checked={source === 'seed'} onChange={() => setSource('seed')}>
          Cross-validation on seed data ({data?.seed.length ?? 0})
        </Radio>
        <Radio checked={source === 'reviewed'} onChange={() => setSource('reviewed')}>
          Your reviews ({data?.reviewed.length ?? 0})
        </Radio>
      </fieldset>

      {points.length === 0 ? (
        <p className="text-mist">No reviewed images yet. Review a batch, then come back here.</p>
      ) : (
        <div className="grid gap-10 lg:grid-cols-2">
          <section className="space-y-6" aria-label="Threshold controls">
            <Slider
              label="Flag images scoring at least"
              value={threshold}
              display={pct(threshold)}
              onChange={setThreshold}
              min={0}
              max={1}
              step={0.01}
            />
            <Slider
              label="A missed issue costs as much as"
              value={missCost}
              display={`${missCost} false alert${missCost === 1 ? '' : 's'}`}
              onChange={setMissCost}
              min={1}
              max={20}
              step={1}
            />
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-rule p-4">
              <p className="mr-auto">
                Lowest-cost threshold: <span className="font-mono text-scan">{pct(recommended)}</span>
              </p>
              <button
                type="button"
                onClick={() => setThreshold(Number(recommended.toFixed(2)))}
                className="rounded-md border border-rule px-3 py-1.5 hover:border-scan"
              >
                Use suggestion
              </button>
              <button
                type="button"
                disabled={apply.isPending || threshold === data?.threshold}
                onClick={() => apply.mutate()}
                className="rounded-md bg-scan px-3 py-1.5 font-medium text-ink disabled:opacity-40"
              >
                {apply.isPending ? 'Applying…' : 'Apply threshold'}
              </button>
            </div>
            {apply.isSuccess && (
              <p className="text-sm text-mist">Applied. Unreviewed images were re-flagged.</p>
            )}

            <dl className="grid grid-cols-3 gap-4">
              <Stat label="Precision" value={pct(r.precision)} />
              <Stat label="Recall" value={pct(r.recall)} />
              <Stat label="F1 score" value={pct(r.f1)} />
            </dl>
            <ConfusionMatrix c={confusion} />
          </section>

          <section aria-label="Precision-recall curve" className="flex items-start justify-center lg:pt-10">
            <PRCurve curve={curve} current={{ precision: r.precision ?? 1, recall: r.recall ?? 0 }} />
          </section>
        </div>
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
  return (
    <section aria-labelledby="versions-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="versions-heading" className="text-xl font-medium">
            Model versions
          </h2>
          <p className="text-sm text-mist">
            Retraining adds your review decisions (weighted 3×) to the seed data. AUC and AP are from
            5-fold cross-validation; higher is better.
          </p>
        </div>
        <button
          type="button"
          onClick={onRetrain}
          disabled={busy}
          className="rounded-md bg-scan px-4 py-2 font-medium text-ink disabled:opacity-40"
        >
          {busy ? 'Retraining…' : 'Retrain with my reviews'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-flag">
          {error.message}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-mist">
            <tr className="border-b border-rule">
              <th className="py-2 pr-4 font-normal">Version</th>
              <th className="py-2 pr-4 font-normal">Training rows</th>
              <th className="py-2 pr-4 font-normal">From reviews</th>
              <th className="py-2 pr-4 font-normal">LightGBM AUC / AP</th>
              <th className="py-2 pr-4 font-normal">Baseline AUC / AP</th>
              <th className="py-2 font-normal">Threshold</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {versions.map((v) => (
              <tr key={v.id} className="border-b border-rule">
                <td className="py-2 pr-4 font-sans">
                  v{v.version} {v.is_active && <span className="text-scan">(active)</span>}
                </td>
                <td className="py-2 pr-4">{v.n_train}</td>
                <td className="py-2 pr-4">{v.n_human}</td>
                <td className="py-2 pr-4">
                  {v.metrics.lightgbm.roc_auc.toFixed(3)} / {v.metrics.lightgbm.avg_precision.toFixed(3)}
                </td>
                <td className="py-2 pr-4 text-mist">
                  {v.metrics.baseline.roc_auc.toFixed(3)} / {v.metrics.baseline.avg_precision.toFixed(3)}
                </td>
                <td className="py-2">{pct(v.threshold)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Slider(props: {
  label: string
  value: number
  display: string
  onChange: (v: number) => void
  min: number
  max: number
  step: number
}) {
  const { label, value, display, onChange, ...range } = props
  return (
    <label className="block">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="font-mono text-scan">{display}</span>
      </span>
      <input
        type="range"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-scan"
        {...range}
      />
    </label>
  )
}

function Radio({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="radio" checked={checked} onChange={onChange} className="accent-scan" />
      {children}
    </label>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="font-mono text-2xl">{value}</dd>
    </div>
  )
}
