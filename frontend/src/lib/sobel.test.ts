import { describe, expect, it } from 'vitest'

import { sobel, toGray } from './sobel'

describe('sobel', () => {
  it('finds no edges in a flat image', () => {
    expect(Math.max(...sobel(new Array(25).fill(128), 5, 5))).toBe(0)
  })

  it('lights up a vertical step edge and nothing far from it', () => {
    // 6×4 image: left half black, right half white.
    const w = 6
    const h = 4
    const img = Array.from({ length: w * h }, (_, i) => (i % w < 3 ? 0 : 255))
    const out = sobel(img, w, h)
    const at = (x: number, y: number) => out[y * w + x]
    expect(at(2, 1)).toBe(255) // the step: strongest edge, normalised to 255
    expect(at(3, 1)).toBe(255)
    expect(at(1, 1)).toBe(0) // flat black region
    expect(at(4, 2)).toBe(0) // flat white region
  })
})

describe('toGray', () => {
  it('uses luminance weights', () => {
    expect([...toGray([255, 255, 255, 255, 255, 0, 0, 255])]).toEqual([255, 76])
  })
})
