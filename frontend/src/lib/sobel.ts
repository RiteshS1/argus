/**
 * Sobel edge detection, the classic first lesson of computer vision, run
 * in the browser on the hero photos. Pure function (pixels in, pixels out),
 * so it is unit-tested without a canvas.
 *
 *   Gx = [-1 0 1; -2 0 2; -1 0 1]   (responds to vertical edges)
 *   Gy = Gxᵀ                        (responds to horizontal edges)
 *   magnitude = √(Gx² + Gy²)
 *
 * Magnitudes are normalised by the strongest edge and gamma-lifted so faint
 * edges stay visible; border pixels (no full 3×3 neighbourhood) stay 0.
 */
const GAMMA = 0.6 // < 1 brightens weak edges

export function sobel(gray: ArrayLike<number>, width: number, height: number): Uint8ClampedArray {
  const mag = new Float32Array(width * height)
  let max = 0
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      // The 8 neighbours: (t)op, (b)ottom, (l)eft, (r)ight.
      const tl = gray[i - width - 1], t = gray[i - width], tr = gray[i - width + 1]
      const l = gray[i - 1], r = gray[i + 1]
      const bl = gray[i + width - 1], b = gray[i + width], br = gray[i + width + 1]
      const gx = tr + 2 * r + br - (tl + 2 * l + bl)
      const gy = bl + 2 * b + br - (tl + 2 * t + tr)
      const m = Math.sqrt(gx * gx + gy * gy)
      mag[i] = m
      if (m > max) max = m
    }
  }
  const out = new Uint8ClampedArray(width * height)
  if (max === 0) return out // a flat image has no edges
  for (let i = 0; i < mag.length; i++) out[i] = 255 * Math.pow(mag[i] / max, GAMMA)
  return out
}

/** RGBA pixels (from canvas getImageData) → one luminance byte per pixel (Rec. 601 weights). */
export function toGray(rgba: ArrayLike<number>): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length / 4)
  for (let i = 0; i < out.length; i++) {
    out[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]
  }
  return out
}
