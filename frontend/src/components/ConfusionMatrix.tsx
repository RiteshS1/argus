import { useI18n } from '../i18n'
import type { Confusion } from '../lib/metrics'

/**
 * The 2×2 confusion matrix in plain words. Rows = what the model did,
 * columns = the truth. The two mistakes get their business names.
 */
export function ConfusionMatrix({ c }: { c: Confusion }) {
  const { t } = useI18n()
  const m = t.metrics.matrix
  const cells = [
    { text: m.tp, value: c.tp, tone: 'text-pass' },
    { text: m.fp, value: c.fp, tone: 'text-audit' },
    { text: m.fn, value: c.fn, tone: 'text-flag' },
    { text: m.tn, value: c.tn, tone: 'text-pass' },
  ]
  return (
    <div className="grid grid-cols-2 gap-px border border-rule bg-rule">
      {cells.map(({ text: [label, hint], value, tone }) => (
        <div key={label} className="bg-ink p-4 transition-colors hover:bg-coal">
          <p className={`font-display display-wide text-4xl ${tone}`}>{value}</p>
          <p className="mt-1">{label}</p>
          <p className="text-sm text-mist">{hint}</p>
        </div>
      ))}
    </div>
  )
}
