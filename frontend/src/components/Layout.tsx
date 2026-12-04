import { NavLink, Outlet } from 'react-router'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded px-3 py-1.5 text-sm transition-colors ${
    isActive ? 'bg-panel text-paper' : 'text-mist hover:text-paper'
  }`

/** App chrome: wordmark + navigation, with the current page below. */
export function Layout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center justify-between border-b border-rule px-4 py-3 sm:px-8">
        <NavLink to="/" className="flex items-center gap-2.5">
          <ArgusMark />
          <span className="font-display text-xl font-semibold tracking-wide">Argus</span>
        </NavLink>
        <nav className="flex gap-1" aria-label="Main">
          <NavLink to="/" end className={navClass}>
            Batches
          </NavLink>
          <NavLink to="/metrics/portrait" className={navClass}>
            Metrics lab
          </NavLink>
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}

/** A watchful eye: an iris inside a scanning ring (Argus, the hundred-eyed watchman). */
function ArgusMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="11.5" fill="none" stroke="var(--color-scan)" strokeWidth="1.5" strokeDasharray="3 2.2" />
      <path d="M4 13c3-5 15-5 18 0-3 5-15 5-18 0Z" fill="none" stroke="var(--color-paper)" strokeWidth="1.5" />
      <circle cx="13" cy="13" r="2.6" fill="var(--color-scan)" />
    </svg>
  )
}
