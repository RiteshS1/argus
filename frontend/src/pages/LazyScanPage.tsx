import { lazy, Suspense } from 'react'

// The Scan page pulls in three.js (~900 kB). Lazy-loading puts that code in
// a separate chunk, downloaded only when someone actually opens a scan.
const ScanPage = lazy(() => import('./ScanPage'))

export function LazyScanPage() {
  return (
    <Suspense fallback={<p className="p-8 text-mist">Loading scanner…</p>}>
      <ScanPage />
    </Suspense>
  )
}
