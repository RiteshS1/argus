import { Link } from 'react-router'

import { Eye } from './Eye'

/** Logo: the eye plus the name in expanded display type. */
export function Wordmark({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="group flex items-center gap-2" aria-label="Argus home">
      <Eye size={28} className="transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-110" />
      <span className="font-display display-wide text-xl tracking-tight">ARGUS</span>
    </Link>
  )
}
