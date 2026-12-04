import { urls } from '../lib/api'

/**
 * The image currently being analysed, with a scan line sweeping over it.
 * The sweep uses `motion-safe:` so it only animates when the user hasn't
 * asked for reduced motion.
 */
export function ScanBeam({ imageId, label }: { imageId: number; label: string }) {
  return (
    <figure className="relative aspect-square w-full overflow-hidden rounded-lg border border-rule bg-panel">
      <img src={urls.imageFile(imageId)} alt={label} className="h-full w-full object-cover" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 motion-safe:[animation:sweep_1.4s_linear_infinite]"
      >
        <div className="h-1/3 bg-gradient-to-b from-transparent via-scan/25 to-transparent" />
        <div className="h-px bg-scan shadow-[0_0_12px_var(--color-scan)]" />
      </div>
      <figcaption className="absolute bottom-0 w-full bg-ink/80 px-3 py-1.5 text-sm">{label}</figcaption>
    </figure>
  )
}
