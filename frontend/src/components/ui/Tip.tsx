import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'

/**
 * Explanation tooltip. Opens on hover *and* keyboard focus, and the
 * trigger points at the bubble with aria-describedby, so screen readers
 * read the explanation too. Use it on terms (Precision, AUC…) and
 * controls whose meaning is not obvious.
 */
export function Tip({
  label,
  children,
  side = 'top',
  className = '',
  focusable = false,
}: {
  label: ReactNode
  children: ReactNode
  side?: 'top' | 'bottom'
  className?: string
  /** Make the wrapper itself focusable (for plain text terms, not buttons). */
  focusable?: boolean
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const show = () => setOpen(true)
  const hide = () => setOpen(false)

  return (
    <span
      className={`relative inline-flex ${className}`}
      tabIndex={focusable ? 0 : undefined}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
      aria-describedby={id}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            id={id}
            role="tooltip"
            initial={{ opacity: 0, y: side === 'top' ? 6 : -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className={`pointer-events-none absolute left-1/2 z-50 w-64 -translate-x-1/2 border border-paper/80 bg-ink px-3 py-2 text-left text-sm font-normal leading-snug text-paper shadow-[4px_4px_0_var(--color-amber)] ${
              side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
            }`}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

/** A term with a dotted underline that explains itself on hover or focus. */
export function Term({ children, tip, side }: { children: ReactNode; tip: ReactNode; side?: 'top' | 'bottom' }) {
  return (
    // Focusable so keyboard users can reach the term and hear the tip.
    <Tip label={tip} side={side} focusable className="term">
      {children}
    </Tip>
  )
}
