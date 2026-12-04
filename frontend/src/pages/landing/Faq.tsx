import { AnimatePresence, motion } from 'motion/react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Accordion FAQ. Each answer animates its height open and closed. */
export function Faq() {
  const { t } = useTranslation()
  return (
    <section id="faq" className="scroll-mt-16 border-t border-rule">
      <div className="mx-auto grid max-w-[90rem] gap-10 px-4 py-24 sm:px-8 lg:grid-cols-[1fr_2fr] lg:py-32">
        <h2 className="font-display display-wide text-[clamp(2.2rem,5vw,4.5rem)] leading-[0.95]">{t('faq.title')}</h2>
        <ul className="border-t border-paper/70">
          {t('faq.items', { returnObjects: true }).map((item) => (
            <Item key={item.q} q={item.q} a={item.a} />
          ))}
        </ul>
      </div>
    </section>
  )
}

function Item({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  return (
    <li className="border-b border-rule">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((v) => !v)}
        className="group flex w-full items-center justify-between gap-6 py-6 text-left"
      >
        <span className="font-display text-xl transition-colors group-hover:text-accent sm:text-2xl">{q}</span>
        {/* Plus that turns into a cross. */}
        <span aria-hidden="true" className={`relative size-5 shrink-0 transition-transform duration-300 ${open ? 'rotate-45' : ''}`}>
          <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-accent" />
          <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-accent" />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panel}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="max-w-2xl pb-7 text-lg text-paper/80">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}
