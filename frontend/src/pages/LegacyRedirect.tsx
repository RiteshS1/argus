import { Navigate, useParams } from 'react-router'

/** Old links (from before the studio moved under /app) keep working. */
export function LegacyRedirect({ to }: { to: (p: Record<string, string | undefined>) => string }) {
  return <Navigate to={to(useParams())} replace />
}
