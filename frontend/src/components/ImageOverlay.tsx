import { urls } from '../lib/api'
import type { Box, ImageDetail } from '../lib/types'

const BOX_COLORS: Record<Box['kind'], string> = {
  face: 'var(--color-scan)',
  text: 'var(--color-audit)',
  crack: 'var(--color-flag)',
}

/**
 * The photo with its detections drawn on top.
 *
 * The SVG uses the image's *pixel* size as its viewBox, so boxes can be
 * drawn in original pixel coordinates straight from the API. The browser
 * scales SVG and <img> identically, so they stay aligned at any size.
 */
export function ImageOverlay({ image, showHeatmap }: { image: ImageDetail; showHeatmap: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[min(100%,70svh)] overflow-hidden rounded-lg border border-rule">
      <img src={urls.imageFile(image.id)} alt={image.filename} className="block h-auto w-full" />
      {image.has_heatmap && (
        <img
          src={urls.heatmap(image.id)}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full mix-blend-screen transition-opacity duration-300 ${
            showHeatmap ? 'opacity-80' : 'opacity-0'
          }`}
        />
      )}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${image.width} ${image.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {image.detections.map((b, i) => (
          <g key={i}>
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill="none"
              stroke={BOX_COLORS[b.kind]}
              strokeWidth={Math.max(1.5, image.width / 250)}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>
    </div>
  )
}
