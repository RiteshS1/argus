import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useId, type PointerEvent } from 'react'

import { useReducedMotion } from '../../hooks/useReducedMotion'
import type { Scene } from './UseCaseScenes'

/** Maximum tilt in degrees when the pointer is at a card's edge. */
const TILT = 12
const SPRING = { stiffness: 180, damping: 18 }
/** Scene canvas width (see UseCaseScenes) and the tag's character width. */
const CANVAS_W = 320
const CHAR_W = 6.6
/** Offset between cards' scan lines so they don't sweep in unison. */
const SCAN_STAGGER_S = 0.7

/**
 * One real-life application as a card that tilts toward the pointer in 3D.
 * Its layers sit at different depths (translateZ inside preserve-3d), so the
 * drawing, the scan line and Argus's detection box separate as it tilts.
 * Hover or focus reveals the box; touch screens show it always.
 */
export function UseCaseCard(props: { name: string; body: string; tag: string; scene: Scene; index: number }) {
  const { name, body, tag, scene, index } = props
  const id = useId().replace(/:/g, '') // SVG ids can't contain ':'
  const still = useReducedMotion()
  const px = useMotionValue(0) // pointer position across the card, −0.5…0.5
  const py = useMotionValue(0)
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-TILT, TILT]), SPRING)
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [TILT, -TILT]), SPRING)

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (still || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width - 0.5)
    py.set((e.clientY - r.top) / r.height - 0.5)
  }
  const reset = () => {
    px.set(0)
    py.set(0)
  }
  const { x, y, w, h } = scene.box
  // The tag sits above the box; near the right edge it aligns right instead.
  const tagW = Math.max(w, tag.length * CHAR_W + 10)
  const tagX = x + tagW > CANVAS_W ? x + w - tagW : x

  return (
    <li className="[perspective:1000px]">
      <motion.article
        tabIndex={0}
        onPointerMove={onMove}
        onPointerLeave={reset}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="usecase group relative h-full border border-rule bg-coal p-5 outline-none transition-colors duration-300 hover:border-paper/40 focus-visible:border-accent"
      >
        <div className="relative overflow-hidden border border-rule bg-ink" style={{ transform: 'translateZ(24px)' }}>
          <svg viewBox="0 0 320 200" className="block w-full" aria-hidden="true">
            {scene.art(id)}
          </svg>
          <span
            aria-hidden="true"
            style={{ animationDelay: `${index * SCAN_STAGGER_S}s` }}
            className="usecase-scan pointer-events-none absolute inset-y-0 left-0 w-px bg-accent shadow-[0_0_12px_2px_rgba(255,255,255,0.6)]" />
        </div>

        {/* Argus's finding, lifted further off the card than the drawing. */}
        <svg
          viewBox="0 0 320 200"
          aria-hidden="true"
          className="usecase-box pointer-events-none absolute inset-x-5 top-5 w-[calc(100%-2.5rem)]"
          style={{ transform: 'translateZ(60px)' }}
        >
          <rect x={x} y={y} width={w} height={h} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeDasharray="6 4" />
          <rect x={tagX} y={y - 18} width={tagW} height={16} fill="var(--color-accent)" />
          <text x={tagX + 5} y={y - 6} fontSize={11} fontFamily="IBM Plex Mono, monospace" fill="var(--color-ink)">
            {tag}
          </text>
        </svg>

        <div style={{ transform: 'translateZ(36px)' }}>
          <h4 className="mt-5 font-display text-xl">{name}</h4>
          <p className="mt-2 text-sm leading-relaxed text-paper/75">{body}</p>
        </div>
      </motion.article>
    </li>
  )
}
