/**
 * Endless ticker of the stack, set like the edge print on a film strip.
 * The list is rendered twice and the track slides by exactly half its
 * width, so the loop has no visible seam.
 */
export function Marquee({ items }: { items: string[] }) {
  const row = items.flatMap((item) => [item, '/'])
  return (
    <div className="overflow-hidden border-y border-rule py-3 text-mist" aria-label={items.join(', ')}>
      <div className="flex w-max animate-marquee gap-5 font-mono text-xs uppercase tracking-[0.2em]" aria-hidden="true">
        {[...row, ...row].map((item, i) => (
          <span key={i} className={item === '/' ? 'text-rule' : ''}>
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}
