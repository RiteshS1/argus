import { useTranslation } from 'react-i18next'

import { featureLabel } from '../lib/labels'
import type { ShapItem } from '../lib/types'

/**
 * "Why this score": SHAP contributions as diverging bars.
 * Bars to the right pushed the score toward *issue*; bars to the left
 * pushed it toward *fine*. Lengths are relative to the largest impact.
 */
export function ShapBars({ items }: { items: ShapItem[] }) {
  const { t } = useTranslation()
  const max = Math.max(...items.map((i) => Math.abs(i.contribution)), 1e-9)
  return (
    <>
      <p className="mb-2 flex justify-between font-mono text-[11px] text-mist" aria-hidden="true">
        <span className="text-pass">{t('review.axisFine')}</span>
        <span className="text-flag">{t('review.axisIssue')}</span>
      </p>
      <ul className="space-y-2">
        {items.map((item) => {
          const width = `${(Math.abs(item.contribution) / max) * 50}%`
          const towardIssue = item.contribution > 0
          return (
            <li key={item.feature}>
              <div className="flex justify-between text-sm">
                <span>{featureLabel(t, item.feature)}</span>
                <span className="font-mono text-mist">
                  {item.value === null ? 'n/a' : formatValue(item.value)}
                </span>
              </div>
              <div className="relative mt-1 h-2 bg-rule" aria-hidden="true">
                <div className="absolute inset-y-0 left-1/2 w-px bg-mist" />
                <div
                  className={`absolute inset-y-0 ${towardIssue ? 'left-1/2 bg-flag' : 'right-1/2 bg-pass'}`}
                  style={{ width }}
                />
              </div>
              <span className="sr-only">
                {towardIssue ? t('review.towardIssue') : t('review.towardFine')}: {Math.abs(item.contribution).toFixed(2)}
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

const formatValue = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2))
