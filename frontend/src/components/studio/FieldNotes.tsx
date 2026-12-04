import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type en from '../../i18n/locales/en.json'

export type NotesKey = keyof typeof en.notes

/**
 * Concept explainer for the current screen: formulas and the reasoning
 * behind what the user is looking at. One note open at a time keeps the
 * sidebar short.
 */
export function FieldNotes({ page }: { page: NotesKey }) {
  const { t } = useTranslation()
  // Remember the open note per page; a new page starts with its first note open.
  const [open, setOpen] = useState<Record<string, number>>({})
  const current = open[page] ?? 0

  return (
    <section aria-labelledby="t('notes', { returnObjects: true })[page]-heading">
      <h2 id="t('notes', { returnObjects: true })[page]-heading" className="flex items-center gap-2 font-mono text-xs font-normal text-mist">
        <span className="size-1.5 bg-accent" aria-hidden="true" />
        {t('studio.notesTitle')}
      </h2>
      <ul className="mt-3 border-t border-rule">
        {t('notes', { returnObjects: true })[page].map((note, i) => {
          const expanded = i === current
          return (
            <li key={note.name} className="border-b border-rule">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen({ ...open, [page]: expanded ? -1 : i })}
                className="group flex w-full items-center justify-between gap-3 py-3 text-left"
              >
                <span className={`font-display transition-colors ${expanded ? 'text-accent' : 'group-hover:text-accent'}`}>{note.name}</span>
                <span aria-hidden="true" className={`font-mono text-mist transition-transform duration-300 ${expanded ? 'rotate-90' : ''}`}>
                  ›
                </span>
              </button>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <pre className="whitespace-pre-wrap border-l-2 border-accent bg-coal px-3 py-2 font-mono text-[0.8rem] leading-relaxed text-accent">
                      {note.formula}
                    </pre>
                    <p className="pb-4 pt-2 text-sm leading-relaxed text-paper/75">{note.body}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
