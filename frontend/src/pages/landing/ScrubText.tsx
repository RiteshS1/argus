import { useRef } from 'react'

import { useI18n } from '../../i18n'
import { gsap, useGSAP } from '../../lib/gsap'
import { splitForReveal } from '../../lib/text'

/**
 * A paragraph that "develops" as you scroll, like a print in a darkroom
 * tray: each word goes from faint to full as it passes through the view.
 * Scrubbed (tied to scroll position), so scrolling back reverses it.
 */
export function ScrubText({ text, className = '' }: { text: string; className?: string }) {
  const { locale } = useI18n()
  const root = useRef<HTMLParagraphElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          root.current!.querySelectorAll('span'),
          { opacity: 0.18 },
          {
            opacity: 1,
            stagger: 0.05,
            ease: 'none',
            scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'bottom 55%', scrub: true },
          },
        )
      })
    },
    { scope: root, dependencies: [text], revertOnUpdate: true },
  )

  return (
    <p ref={root} className={className}>
      {splitForReveal(text, locale, 'fine').map((piece, i) => (
        <span key={i}>{piece}</span>
      ))}
    </p>
  )
}
