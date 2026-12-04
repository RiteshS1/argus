import Lenis from 'lenis'
import { useEffect } from 'react'

import { gsap, ScrollTrigger } from '../lib/gsap'

/**
 * Lenis smooth scrolling, driven by GSAP's ticker so Lenis and
 * ScrollTrigger share one animation clock (otherwise pinned sections
 * jitter by a frame). `anchors: true` makes #links glide too.
 * Disabled for reduced motion: native scrolling is the accessible default.
 */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const lenis = new Lenis({ lerp: 0.1, anchors: true })
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (seconds: number) => lenis.raf(seconds * 1000) // GSAP gives seconds, Lenis wants ms
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0) // no catch-up jumps after a slow frame
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
    }
  }, [enabled])
}
