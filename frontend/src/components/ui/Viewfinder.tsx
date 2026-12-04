import type { ReactNode } from 'react'

/**
 * Camera-viewfinder corner brackets around any content: the visual motif
 * for "a machine is looking at this". Purely decorative (aria-hidden).
 */
export function Viewfinder({ children, className = '', tone = 'paper' }: { children: ReactNode; className?: string; tone?: 'paper' | 'accent' | 'flag' }) {
  const color = { paper: 'border-paper/70', accent: 'border-accent', flag: 'border-flag' }[tone]
  const corner = `pointer-events-none absolute size-4 ${color}`
  return (
    <div className={`relative ${className}`}>
      {children}
      <span aria-hidden="true" className={`${corner} -left-2 -top-2 border-l-2 border-t-2`} />
      <span aria-hidden="true" className={`${corner} -right-2 -top-2 border-r-2 border-t-2`} />
      <span aria-hidden="true" className={`${corner} -bottom-2 -left-2 border-b-2 border-l-2`} />
      <span aria-hidden="true" className={`${corner} -bottom-2 -right-2 border-b-2 border-r-2`} />
    </div>
  )
}
