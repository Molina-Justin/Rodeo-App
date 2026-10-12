import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useCurrentAttempt, useFinishedAt, type Attempt } from '../../api/attempts'
import { cn } from '../../lib/utils'
import { useShortcut } from '../../lib/shortcut'
import { readStorage, writeStorage } from '../../lib/storage'
import { formatClock, useNow } from '../../lib/time'
import { LogAttemptDialog } from '../log-attempt-dialog'
import { Button } from '../ui/button'
import { DashboardIcon, ExportIcon, ListIcon, MenuIcon, SidebarIcon } from '../ui/icons'
import { Kbd } from '../ui/kbd'
import { Tip, TooltipProvider } from '../ui/tooltip'
import { ThemeToggle } from './theme-toggle'

const nav = [
  // categories are opened from the dashboard's topic map, so they count as its pages
  { to: '/', label: 'Dashboard', icon: <DashboardIcon />, owns: (path: string) => path === '/' || path.startsWith('/categories') },
  { to: '/problems', label: 'Problems', icon: <ListIcon />, owns: (path: string) => path.startsWith('/problems') },
]
const COLLAPSED_KEY = 'rodeo.sidebarCollapsed'

function NavItems({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Main" className="flex flex-col gap-px">
      {nav.map(({ to, label, icon, owns }) => {
        const link = (
          <Link
            key={to}
            to={to}
            aria-current={owns(pathname) ? 'page' : undefined}
            aria-label={collapsed ? label : undefined}
            onClick={onNavigate}
            // a plain string: the tooltip trigger merges classes as strings
            className="flex h-8 items-center gap-2.5 overflow-hidden rounded-md px-3 text-label whitespace-nowrap text-ink-subtle transition-colors duration-120 ease-out hover:bg-surface-2/50 hover:text-ink aria-[current=page]:bg-surface-2 aria-[current=page]:text-ink max-md:h-10"
          >
            <span className="shrink-0">{icon}</span>
            <span className={cn('transition-opacity duration-180 ease-out', collapsed && 'opacity-0')}>{label}</span>
          </Link>
        )
        return collapsed ? (
          <Tip key={to} label={label} side="right">
            {link}
          </Tip>
        ) : (
          link
        )
      })}
    </nav>
  )
}

function Wordmark({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link to="/" aria-label="Rodeo, dashboard" className="flex items-center gap-2 text-body font-semibold text-ink">
      <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-sm bg-ink text-caption font-semibold text-canvas">
        R
      </span>
      <span className={cn('transition-opacity duration-180 ease-out', collapsed && 'opacity-0')}>Rodeo</span>
    </Link>
  )
}

/** Live attempt: pulsing dot + elapsed time; takes you back to finish and log it. */
function AttemptPill({ attempt }: { attempt: Attempt }) {
  const finishedAt = useFinishedAt(attempt.id)
  const now = useNow()
  const elapsed = formatClock(((finishedAt ?? now) - Date.parse(attempt.started_at)) / 1000)
  return (
    <Link
      to="/attempt"
      aria-label={`Attempt on ${attempt.problem.title}, ${elapsed}`}
      className="flex h-8 max-w-64 items-center gap-2 rounded-md border border-hairline bg-surface-1 px-2.5 shadow-lift transition-colors duration-120 ease-out hover:bg-surface-2 max-md:h-10"
    >
      <span
        aria-hidden
        className={cn('size-1.5 shrink-0 rounded-full', finishedAt ? 'bg-ink-tertiary' : 'animate-pulse-dot bg-primary')}
      />
      <span className="font-mono text-mono text-ink">{elapsed}</span>
      <span className="min-w-0 truncate text-caption text-ink-subtle max-md:hidden">{attempt.problem.title}</span>
    </Link>
  )
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  // without a saved choice, start collapsed where the content needs the room
  const [collapsed, setCollapsed] = useState(() => (readStorage(COLLAPSED_KEY) ?? (innerWidth < 1024 ? 'yes' : 'no')) === 'yes')
  const attempt = useCurrentAttempt().data
  const navigate = useNavigate()

  function toggleSidebar() {
    writeStorage(COLLAPSED_KEY, collapsed ? 'no' : 'yes')
    setCollapsed(!collapsed)
  }
  const logAttempt = () => (attempt ? navigate('/attempt') : setLogOpen(true))
  useShortcut('[', toggleSidebar)
  useShortcut('l', logAttempt)

  // the frame scrolls on its own, so a new page has to start at its top
  const frame = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    frame.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <TooltipProvider delayDuration={400}>
      <div className="min-h-dvh md:flex">
        <aside
          className={cn(
            'sticky top-0 hidden h-dvh shrink-0 flex-col gap-2 px-2 transition-[width] duration-180 ease-out md:flex',
            collapsed ? 'w-14' : 'w-55',
          )}
        >
          <div className="flex h-12 items-center pl-2.5">
            <Wordmark collapsed={collapsed} />
          </div>
          <NavItems collapsed={collapsed} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col md:h-dvh">
          {/* one bar for every width: the top bar on phones, the strip above the frame from md up */}
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1 border-b border-hairline bg-canvas pr-2 pl-4 md:static md:h-12 md:border-0 md:pl-0">
            <span className="md:hidden">
              <Wordmark />
            </span>
            <Tip
              label={
                <>
                  {collapsed ? 'Expand sidebar' : 'Collapse sidebar'} <Kbd>[</Kbd>
                </>
              }
            >
              <Button
                variant="ghost"
                size="icon"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-keyshortcuts="["
                onClick={toggleSidebar}
                className="max-md:hidden"
              >
                <SidebarIcon />
              </Button>
            </Tip>

            <div className="ml-auto flex items-center gap-1">
              <Button asChild variant="ghost" className="max-md:size-10 max-md:px-0">
                <NavLink to="/export" aria-label="Export" className="aria-[current=page]:bg-surface-2 aria-[current=page]:text-ink">
                  <ExportIcon />
                  <span className="max-md:hidden">Export</span>
                </NavLink>
              </Button>
              <ThemeToggle />
              {attempt ? (
                <AttemptPill attempt={attempt} />
              ) : (
                <Tip
                  label={
                    <>
                      Pick a problem and start the timer <Kbd>L</Kbd>
                    </>
                  }
                >
                  <Button aria-keyshortcuts="L" onClick={logAttempt} className="ml-1">
                    Log attempt
                  </Button>
                </Tip>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Menu"
                aria-expanded={menuOpen}
                aria-controls="mobile-nav"
                onClick={() => setMenuOpen((open) => !open)}
                className="md:hidden"
              >
                <MenuIcon />
              </Button>
            </div>
          </header>

          {menuOpen && (
            <div id="mobile-nav" className="sticky top-14 z-20 border-b border-hairline bg-canvas p-2 md:hidden">
              <NavItems onNavigate={() => setMenuOpen(false)} />
            </div>
          )}

          {/* the floating frame: inset beside the sidebar, scrolls its own content */}
          <main
            ref={frame}
            className="min-w-0 flex-1 bg-frame md:mr-2 md:mb-2 md:overflow-y-auto md:rounded-lg md:border md:border-hairline md:shadow-lift"
          >
            <Outlet />
          </main>
        </div>
      </div>
      <LogAttemptDialog open={logOpen} onOpenChange={setLogOpen} />
    </TooltipProvider>
  )
}
