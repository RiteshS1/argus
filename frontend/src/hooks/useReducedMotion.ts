import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/**
 * True when the OS asks for less motion (an accessibility setting).
 * useSyncExternalStore subscribes to the media query, so the value updates
 * live if the user flips the setting while the page is open.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(QUERY)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(QUERY).matches,
    () => false, // server render fallback (unused here, required by the API)
  )
}
