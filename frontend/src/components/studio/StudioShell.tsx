import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useMatches } from 'react-router'

import { LangToggle } from '../ui/LangToggle'
import { Wordmark } from '../ui/Wordmark'
import { BackendGate } from './BackendGate'
import { FieldNotes, type NotesKey } from './FieldNotes'

interface RouteHandle {
  notes?: NotesKey
  offline?: boolean
}

/** Routes declare their notes and whether they need the backend (see router.tsx). */
function useRouteHandle(): { notes: NotesKey; offline: boolean } {
  const matches = useMatches()
  const handle = matches.at(-1)?.handle as RouteHandle | undefined
  return { notes: handle?.notes ?? 'upload', offline: handle?.offline ?? false }
}

/**
 * The studio layout: a fixed sidebar on the left (navigation + field notes
 * explaining the current screen) and the main board on the right. On small
 * screens the sidebar collapses into a top bar with a "Notes" drawer.
 */
export function StudioShell() {
  const { t } = useTranslation()
  const { notes, offline } = useRouteHandle()
  const location = useLocation()
  const [drawer, setDrawer] = useState(false)

  return (
    <div className="studio grain min-h-svh lg:grid lg:grid-cols-[19rem_1fr]">
      <aside className="hidden h-svh flex-col gap-8 overflow-y-auto border-r border-rule p-6 lg:sticky lg:top-0 lg:flex">
        <Wordmark />
        <StudioNav />
        <FieldNotes page={notes} />
        <Link to="/" className="mt-auto text-sm text-mist transition-colors hover:text-accent">
          ← {t('common.backToStory')}
        </Link>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-rule bg-ink/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-4 lg:hidden">
            <Wordmark to="/" />
            <button type="button" onClick={() => setDrawer(true)} className="btn-ghost !px-3 !py-1 text-sm">
              {t('studio.notesToggle')}
            </button>
          </div>
          <p className="hidden font-mono text-xs text-mist lg:block">
            studio / <span className="text-paper">{t('studio.crumbs', { returnObjects: true })[notes]}</span>
          </p>
          <LangToggle />
        </header>

        <AnimatePresence mode="wait">
          {/* Keyed by path, so each screen change plays a short wipe-in. */}
          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
          >
            {offline ? (
              <Outlet />
            ) : (
              <BackendGate>
                <Outlet />
              </BackendGate>
            )}
          </motion.main>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {drawer && (
          <motion.div
            className="fixed inset-0 z-50 bg-ink/70 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDrawer(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 38 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-[min(22rem,88vw)] space-y-8 overflow-y-auto border-r border-rule bg-ink p-6"
            >
              <button type="button" onClick={() => setDrawer(false)} className="btn-ghost !px-3 !py-1 text-sm">
                {t('studio.closeNotes')}
              </button>
              <StudioNav onNavigate={() => setDrawer(false)} />
              <FieldNotes page={notes} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function StudioNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  const item = ({ isActive }: { isActive: boolean }) =>
    `block border-l-2 px-3 py-1.5 transition-colors ${
      isActive ? 'border-accent text-paper' : 'border-transparent text-mist hover:border-paper/40 hover:text-paper'
    }`
  return (
    <nav aria-label="Studio">
      <NavLink to="/app" end className={item} onClick={onNavigate}>
        {t('studio.nav.newBatch')}
      </NavLink>
      <NavLink to="/app/pipeline" className={item} onClick={onNavigate}>
        {t('studio.nav.pipeline')}
      </NavLink>
      <NavLink to="/app/metrics/portrait" className={item} onClick={onNavigate}>
        {t('studio.nav.metrics')}
      </NavLink>
      <NavLink to="/app/guide" className={item} onClick={onNavigate}>
        {t('studio.nav.guide')}
      </NavLink>
    </nav>
  )
}
