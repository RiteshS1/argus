import { useTranslation } from 'react-i18next'

import type { Confusion } from '../lib/metrics'

/**
 * The 2×2 confusion matrix in plain words. Rows = what the model did,
 * columns = the truth. The two mistakes get their business names.
 */
export function ConfusionMatrix({ c }: { c: Confusion }) {
  const { t } = useTranslation()
  const cells = [
    { text: t('metrics.matrix.tp', { returnObjects: true }), value: c.tp, tone: 'text-pass' },
    { text: t('metrics.matrix.fp', { returnObjects: true }), value: c.fp, tone: 'text-audit' },
    { text: t('metrics.matrix.fn', { returnObjects: true }), value: c.fn, tone: 'text-flag' },
    { text: t('metrics.matrix.tn', { returnObjects: true }), value: c.tn, tone: 'text-tn' },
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
