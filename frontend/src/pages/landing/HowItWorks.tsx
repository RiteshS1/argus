import { useRef, useState } from 'react'

import { useI18n } from '../../i18n'
import { gsap, ScrollTrigger, useGSAP } from '../../lib/gsap'
import { StepVisual } from './StepVisual'

/**
 * The five-step pipeline. On large screens the section pins to the
 * viewport and scrolling advances the steps (GSAP ScrollTrigger maps
 * scroll progress → step index). On small screens, or with reduced
 * motion, it's a normal list and every step can be selected by tapping.
 */
export function HowItWorks() {
  const { t } = useI18n()
  const steps = t.how.steps
  const root = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        ScrollTrigger.create({
          trigger: root.current,
          start: 'top top',
          end: `+=${steps.length * 70}%`, // ~0.7 screen heights of scrolling per step
          pin: true,
          scrub: true,
          onUpdate: (self) => setStep(Math.min(steps.length - 1, Math.floor(self.progress * steps.length))),
        })
      })
    },
    { scope: root, dependencies: [steps.length] },
  )

  return (
    <section ref={root} id="how" className="relative border-t border-rule bg-ink lg:h-svh">
      <div className="mx-auto grid h-full max-w-[90rem] gap-10 px-4 py-20 sm:px-8 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-16 lg:py-0">
        <div>
          <h2 className="font-display display-wide max-w-2xl text-[clamp(2rem,4.2vw,3.8rem)] leading-[0.95]">{t.how.title}</h2>
          <ol className="mt-10 space-y-1">
            {steps.map((s, i) => (
              <li key={s.name}>
                <button
                  type="button"
                  onClick={() => setStep(i)}
                  aria-current={i === step ? 'step' : undefined}
                  className={`group grid w-full grid-cols-[3rem_1fr] gap-x-3 border-l-2 py-3 pl-4 text-left transition-colors duration-300 ${
                    i === step ? 'border-accent' : 'border-rule hover:border-paper/50'
                  }`}
                >
                  <span className={`font-mono text-sm ${i === step ? 'text-accent' : 'text-mist'}`}>0{i + 1}</span>
                  <span className={`font-display text-xl transition-colors ${i === step ? 'text-paper' : 'text-paper/50 group-hover:text-paper/80'}`}>
                    {s.name}
                  </span>
                  {/* The body expands only for the active step (grid-rows trick animates height). */}
                  <span
                    className={`col-start-2 grid transition-[grid-template-rows] duration-500 ${i === step ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                  >
                    <span className="overflow-hidden text-paper/75">
                      <span className="block pt-2">{s.body}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {/* Scroll progress through the steps. */}
          <div className="mt-6 hidden h-0.5 bg-rule lg:block" aria-hidden="true">
            <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
        </div>
        <StepVisual step={step} />
      </div>
    </section>
  )
}
