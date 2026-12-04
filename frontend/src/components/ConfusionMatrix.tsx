import type { Confusion } from '../lib/metrics'

/**
 * The 2×2 confusion matrix in plain words. Rows = what the model did,
 * columns = the truth. The two mistakes get their business names.
 */
export function ConfusionMatrix({ c }: { c: Confusion }) {
  const cells = [
    { label: 'Caught issues', value: c.tp, tone: 'text-pass', hint: 'flagged, really bad' },
    { label: 'False alerts', value: c.fp, tone: 'text-audit', hint: 'flagged, actually fine' },
    { label: 'Missed issues', value: c.fn, tone: 'text-flag', hint: 'not flagged, really bad' },
    { label: 'Correctly passed', value: c.tn, tone: 'text-pass', hint: 'not flagged, fine' },
  ]
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule">
      {cells.map((cell) => (
        <div key={cell.label} className="bg-ink p-4">
          <p className={`font-mono text-3xl ${cell.tone}`}>{cell.value}</p>
          <p className="mt-1">{cell.label}</p>
          <p className="text-sm text-mist">{cell.hint}</p>
        </div>
      ))}
    </div>
  )
}
