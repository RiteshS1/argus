import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { prewarm } from '../../lib/api'

/**
 * Every "Open the studio" link on the landing page. Hovering or focusing it
 * starts waking the free Cloud Run backend, so by the time the click lands
 * the models are already loading (see BackendGate).
 */
export function StudioLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Link to="/app" className={className} onPointerEnter={prewarm} onFocus={prewarm}>
      {children}
    </Link>
  )
}
