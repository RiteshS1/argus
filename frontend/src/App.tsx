import { useEffect, useState } from 'react'

import { api } from './lib/api'

/** Backend connectivity: unknown while loading, then up or down. */
type BackendState = { kind: 'loading' } | { kind: 'up'; version: string } | { kind: 'down' }

/**
 * P0 shell: proves the frontend → proxy → FastAPI round trip works.
 * The real pages (Upload, Scan, Review, Metrics Lab) replace this in P6.
 */
function App() {
  const [backend, setBackend] = useState<BackendState>({ kind: 'loading' })

  useEffect(() => {
    // `ignore` prevents a state update if the component unmounts mid-request
    // (React StrictMode mounts effects twice in dev to surface such bugs).
    let ignore = false
    api
      .health()
      .then((h) => !ignore && setBackend({ kind: 'up', version: h.version }))
      .catch(() => !ignore && setBackend({ kind: 'down' }))
    return () => {
      ignore = true
    }
  }, [])

  return (
    <main className="grid min-h-svh place-items-center px-4">
      <div className="text-center">
        <h1 className="text-5xl font-semibold tracking-tight">
          ARGUS<span className="text-scan">.</span>
        </h1>
        <p className="mt-3 text-dim">Batch vision QA with a human in the loop.</p>
        <p className="mt-8 font-mono text-sm">
          {backend.kind === 'loading' && <span className="text-dim">checking backend…</span>}
          {backend.kind === 'up' && <span className="text-pass">● backend online · v{backend.version}</span>}
          {backend.kind === 'down' && <span className="text-flag">● backend offline</span>}
        </p>
      </div>
    </main>
  )
}

export default App
