import { motion } from 'motion/react'

import { Eye } from '../../components/ui/Eye'
import { useI18n } from '../../i18n'
import { ScrubText } from './ScrubText'

/**
 * "What is Argus": the myth, what it gives the software, and where it's
 * useful. The peacock-feather eye (Hera's tribute) anchors the section.
 */
export function Myth() {
  const { t } = useI18n()
  return (
    <section id="myth" className="scroll-mt-16 border-t border-rule">
      <div className="mx-auto grid max-w-[90rem] gap-14 px-4 py-24 sm:px-8 lg:grid-cols-[1fr_22rem] lg:py-32">
        <div>
          <h2 className="font-display display-wide max-w-4xl text-[clamp(2.2rem,5vw,4.5rem)] leading-[0.95]">{t.myth.title}</h2>
          <div className="mt-12 max-w-3xl space-y-6 text-[clamp(1.15rem,1.8vw,1.5rem)] leading-relaxed">
            {t.myth.story.map((p) => (
              <ScrubText key={p} text={p} />
            ))}
          </div>
        </div>
        <Ocellus />
      </div>

      <div className="mx-auto max-w-[90rem] px-4 sm:px-8">
        <h3 className="text-sm font-normal text-mist">{t.myth.mapTitle}</h3>
        <ul className="mt-4 border-t border-paper/70">
          {t.myth.map.map((row) => (
            <li
              key={row.myth}
              className="group grid gap-2 border-b border-rule px-2 py-7 transition-colors duration-300 hover:bg-coal sm:grid-cols-[minmax(0,22rem)_1fr] sm:gap-10"
            >
              <span className="font-display display-wide text-2xl text-amber transition-transform duration-300 group-hover:translate-x-2 sm:text-3xl">
                {row.myth}
              </span>
              <span className="max-w-2xl text-lg text-paper/85">{row.product}</span>
            </li>
          ))}
        </ul>
        <p className="mt-14 max-w-4xl font-display text-[clamp(1.4rem,2.6vw,2.2rem)] leading-snug">{t.myth.moral}</p>
      </div>

      <div className="mx-auto max-w-[90rem] px-4 py-24 sm:px-8">
        <h3 className="font-display display-wide text-3xl">{t.myth.usesTitle}</h3>
        <ul className="mt-8 grid gap-px border border-rule bg-rule sm:grid-cols-2">
          {t.myth.uses.map((use) => (
            <UseCase key={use.name} name={use.name} body={use.body} />
          ))}
        </ul>
      </div>
    </section>
  )
}

/** One application. On hover its eye opens: the card "starts watching". */
function UseCase({ name, body }: { name: string; body: string }) {
  return (
    <motion.li initial="rest" whileHover="hover" animate="rest" className="group bg-ink p-7 sm:p-9">
      <div className="flex items-start justify-between gap-4">
        <h4 className="font-display text-xl">{name}</h4>
        <span className="shrink-0">
          <Eye state="closed" size={30} className="group-hover:hidden" />
          <Eye state="looking" size={30} className="hidden group-hover:block" />
        </span>
      </div>
      <p className="mt-3 max-w-md text-paper/75">{body}</p>
      <motion.span
        variants={{ rest: { scaleX: 0 }, hover: { scaleX: 1 } }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="mt-6 block h-0.5 origin-left bg-amber"
      />
    </motion.li>
  )
}

/** A peacock-feather "eye" (ocellus): where Hera placed Argus's eyes. */
function Ocellus() {
  return (
    <figure aria-hidden="true" className="relative hidden self-center lg:block">
      <svg viewBox="0 0 200 300" className="w-full">
        {/* Barbs radiating from the eye. */}
        {Array.from({ length: 48 }, (_, i) => {
          const a = (i / 48) * Math.PI * 2
          return (
            <line
              key={i}
              x1={100 + Math.cos(a) * 62}
              y1={150 + Math.sin(a) * 92}
              x2={100 + Math.cos(a) * 98}
              y2={150 + Math.sin(a) * 146}
              stroke="var(--color-rule)"
              strokeWidth="1"
            />
          )
        })}
        <ellipse cx="100" cy="150" rx="62" ry="92" fill="none" stroke="var(--color-paper)" strokeWidth="1.2" />
        <ellipse cx="100" cy="158" rx="46" ry="66" fill="var(--color-amber)" />
        <ellipse cx="100" cy="166" rx="32" ry="42" fill="var(--color-flag)" />
        <ellipse cx="100" cy="172" rx="20" ry="24" fill="var(--color-ink)" />
        <circle cx="93" cy="164" r="4" fill="var(--color-paper)" />
      </svg>
    </figure>
  )
}
