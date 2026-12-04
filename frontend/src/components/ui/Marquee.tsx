/**
 * Endless ticker. The list is rendered twice and the track slides by
 * exactly half its width, so the loop has no visible seam.
 */
export function Marquee({ items }: { items: string[] }) {
  const row = items.flatMap((item) => [item, '✦'])
  return (
    <div className="overflow-hidden border-y-2 border-ink bg-amber py-3 text-ink" aria-label={items.join(', ')}>
      <div className="flex w-max animate-marquee gap-6 font-display display-wide text-lg uppercase" aria-hidden="true">
        {[...row, ...row].map((item, i) => (
          <span key={i}>{item}</span>
        ))}
      </div>
    </div>
  )
}
