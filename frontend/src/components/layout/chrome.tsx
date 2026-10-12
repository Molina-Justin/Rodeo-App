import { Link, NavLink, useLocation } from 'react-router'
import { useCurrentAttempt, useFinishedAt, type Attempt } from '../../api/attempts'
import { useRecorder } from '../../lib/recorder'
import { cn } from '../../lib/utils'
import { formatClock, useNow } from '../../lib/time'
import { Button } from '../ui/button'
import { useTheme } from '../../lib/theme'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { ExportIcon, MenuIcon, MoonIcon, PlusIcon, SidebarIcon, SunIcon } from '../ui/icons'
import { Kbd } from '../ui/kbd'
import { Tip } from '../ui/tooltip'
import { nav, useChrome } from './chrome-context'
import { ThemeToggle } from './theme-toggle'

/** Left of every page title: the sidebar toggle, or on phones the menu that stands in for the sidebar. */
export function NavToggle() {
  const { collapsed, toggleSidebar } = useChrome()
  const { pathname } = useLocation()
  const theme = useTheme()
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <>
      <Tip
        label={
          <>
            {label} <Kbd>[</Kbd>
          </>
        }
      >
        <Button variant="ghost" size="icon" aria-label={label} aria-keyshortcuts="[" onClick={toggleSidebar} className="-ml-2 max-md:hidden">
          <SidebarIcon />
        </Button>
      </Tip>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Menu" className="-ml-2 md:hidden">
            <MenuIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {nav.map(({ to, label, Icon, owns }) => (
            <DropdownMenuItem key={to} asChild className={cn('justify-start', owns(pathname) && 'text-ink')}>
              <Link to={to} aria-current={owns(pathname) ? 'page' : undefined}>
                <Icon />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
          {/* no room for these in a phone's title row */}
          <DropdownMenuItem asChild className="justify-start">
            <Link to="/export">
              <ExportIcon />
              Export
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={theme.toggle} className="justify-start">
            {theme.theme === 'light' ? <MoonIcon /> : <SunIcon />}
            Switch to {theme.next} theme
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}

/** Live attempt: pulsing dot + elapsed time; opens the attempt sheet to finish and log it. */
function AttemptPill({ attempt }: { attempt: Attempt }) {
  const { openAttempt } = useChrome()
  const finishedAt = useFinishedAt(attempt.id)
  const recorder = useRecorder()
  const recording = recorder.status === 'recording' && recorder.attemptId === attempt.id
  const now = useNow()
  const elapsed = formatClock(((finishedAt ?? now) - Date.parse(attempt.started_at)) / 1000)
  return (
    <Tip
      label={
        <>
          Finish and log it <Kbd>F</Kbd>
        </>
      }
    >
      <button
        type="button"
        onClick={openAttempt}
        aria-label={`Attempt on ${attempt.problem.title}, ${elapsed}${recording ? ', recording' : ''}`}
        aria-keyshortcuts="F"
        className="flex h-8 max-w-64 items-center gap-2 rounded-md border border-hairline bg-surface-1 px-2.5 shadow-lift transition-colors duration-120 ease-out hover:bg-surface-2 max-md:h-10"
      >
        <span
          aria-hidden
          className={cn('size-1.5 shrink-0 rounded-full', finishedAt ? 'bg-ink-tertiary' : 'animate-pulse-dot bg-primary')}
        />
        <span className="font-mono text-mono text-ink">{elapsed}</span>
        {/* red is the recording signal */}
        {recording && <span aria-hidden className="size-1.5 shrink-0 animate-pulse-dot rounded-full bg-hard" />}
        <span className="min-w-0 truncate text-caption text-ink-subtle max-md:hidden">{attempt.problem.title}</span>
      </button>
    </Tip>
  )
}

/** Right end of every page title row: theme and Export, a hairline, then the running attempt and Log attempt, always. */
export function GlobalActions() {
  const { openLog } = useChrome()
  const attempt = useCurrentAttempt().data
  return (
    <div className="flex items-center gap-1">
      <ThemeToggle className="max-md:hidden" />
      <Button asChild variant="ghost" className="max-md:hidden">
        <NavLink to="/export" aria-label="Export" className="aria-[current=page]:bg-surface-2 aria-[current=page]:text-ink">
          <ExportIcon />
          Export
        </NavLink>
      </Button>
      <span aria-hidden className="mx-3 h-5 w-px bg-hairline max-md:hidden" />
      {attempt && <AttemptPill attempt={attempt} />}
      <Tip
        label={
          <>
            Pick a problem and start the timer <Kbd>L</Kbd>
          </>
        }
      >
        <Button aria-label="Log attempt" aria-keyshortcuts="L" onClick={openLog} className="ml-1 max-md:size-10 max-md:px-0">
          <PlusIcon />
          <span className="max-md:hidden">Log attempt</span>
        </Button>
      </Tip>
    </div>
  )
}
