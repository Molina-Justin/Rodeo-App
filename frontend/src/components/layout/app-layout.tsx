import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useCurrentAttempt, useFinishedAt, type Attempt } from '../../api/attempts'
import { cx } from '../../lib/cx'
import { formatClock, useNow } from '../../lib/time'
import { Button } from '../ui/button'
import { DashboardIcon, ExportIcon, ListIcon, MenuIcon } from '../ui/icons'

const nav = [
  { to: '/', label: 'Dashboard', icon: <DashboardIcon /> },
  { to: '/problems', label: 'Problems', icon: <ListIcon /> },
  { to: '/export', label: 'Export', icon: <ExportIcon /> },
]

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-px">
      {nav.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cx(
              'flex h-8 items-center gap-2.5 rounded-md px-2 text-label transition-colors duration-120 ease-out max-md:h-10',
              isActive ? 'bg-surface-2 text-ink' : 'text-ink-subtle hover:bg-surface-1 hover:text-ink',
            )
          }
        >
          {icon}
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

const wordmark = (
  <span className="flex items-center gap-2 text-body font-semibold text-ink">
    <span aria-hidden className="grid size-5 place-items-center rounded-sm bg-ink text-caption font-semibold text-canvas">
      R
    </span>
    Rodeo
  </span>
)

/** Live attempt: pulsing dot + elapsed time; links back to the attempt. */
function AttemptPill({ attempt, compact }: { attempt: Attempt; compact?: boolean }) {
  const finishedAt = useFinishedAt(attempt.id)
  const now = useNow()
  const elapsed = formatClock(((finishedAt ?? now) - Date.parse(attempt.started_at)) / 1000)
  return (
    <Link
      to="/attempt"
      aria-label={`Attempt on ${attempt.problem.title}, ${elapsed}`}
      className={cx(
        'flex items-center gap-2 rounded-md border border-hairline bg-surface-1 shadow-lift transition-colors duration-120 ease-out hover:bg-surface-2',
        compact ? 'h-8 px-2.5' : 'h-10 px-3',
      )}
    >
      <span
        aria-hidden
        className={cx('size-1.5 shrink-0 rounded-full', finishedAt ? 'bg-ink-tertiary' : 'animate-pulse-dot bg-primary')}
      />
      <span className="font-mono text-mono text-ink">{elapsed}</span>
      {!compact && <span className="min-w-0 truncate text-caption text-ink-subtle">{attempt.problem.title}</span>}
    </Link>
  )
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const attempt = useCurrentAttempt().data
  // the frame scrolls on its own, so a new page has to start at its top
  const frame = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    frame.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-55 shrink-0 flex-col px-3 md:flex">
        <div className="mt-2 flex h-16 items-center px-2">{wordmark}</div>
        <NavItems />
        {attempt && (
          <div className="mt-auto pb-3">
            <AttemptPill attempt={attempt} />
          </div>
        )}
      </aside>

      <div className="sticky top-0 z-30 border-b border-hairline bg-canvas md:hidden">
        <div className="flex h-14 items-center justify-between pr-2 pl-4">
          {wordmark}
          <div className="flex items-center gap-1">
            {attempt && <AttemptPill attempt={attempt} compact />}
            <Button
            variant="ghost"
            size="icon"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MenuIcon />
          </Button>
          </div>
        </div>
        {menuOpen && (
          <div id="mobile-nav" className="border-t border-hairline p-2">
            <NavItems onNavigate={() => setMenuOpen(false)} />
          </div>
        )}
      </div>

      {/* the floating frame: inset beside the sidebar, scrolls its own content */}
      <main
        ref={frame}
        className="min-w-0 flex-1 bg-frame md:my-2 md:mr-2 md:h-[calc(100dvh-1rem)] md:overflow-y-auto md:rounded-lg md:border md:border-hairline md:shadow-lift"
      >
        <Outlet />
      </main>
    </div>
  )
}
