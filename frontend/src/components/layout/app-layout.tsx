import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { finishAttempt, useCurrentAttempt } from '../../api/attempts'
import { useConfig } from '../../api/config'
import { useRecorder } from '../../lib/recorder'
import { cn } from '../../lib/utils'
import { useShortcut } from '../../lib/shortcut'
import { readStorage, writeStorage } from '../../lib/storage'
import { AttemptSheet } from '../attempt-sheet'
import { LogAttemptDialog } from '../log-attempt-dialog'
import { ProblemSheet } from '../problem-sheet'
import { Tip, TooltipProvider } from '../ui/tooltip'
import { useToast } from '../ui/use-toast'
import { ChromeContext, nav } from './chrome-context'

const COLLAPSED_KEY = 'rodeo.sidebarCollapsed'

function NavItems({ collapsed, items }: { collapsed: boolean; items: typeof nav }) {
  const { pathname } = useLocation()
  return (
    <div className="flex flex-col gap-1">
      {items.map(({ to, label, Icon, owns }) => {
        const link = (
          <Link
            key={to}
            to={to}
            aria-current={owns(pathname) ? 'page' : undefined}
            aria-label={collapsed ? label : undefined}
            // collapsed: a 32px square; margin and padding trade off so the 18px icon stays put, centred under the logo
            className={cn(
              'flex h-8 items-center gap-2.5 overflow-hidden rounded-md text-label whitespace-nowrap text-ink-subtle transition-colors duration-120 ease-out hover:bg-surface-2/50 hover:text-ink aria-[current=page]:bg-node aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_1px_0_#ffffff0a,0_0_0_1px_var(--color-hairline)] [&[aria-current=page]_svg]:text-primary',
              collapsed ? 'mx-1 px-1.75' : 'px-2.75',
            )}
          >
            <span className="shrink-0">
              <Icon className="size-4.5" />
            </span>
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
    </div>
  )
}

function DemoBanner() {
  const config = useConfig().data
  if (!config?.demo) return null
  return (
    <div
      role="note"
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-hairline bg-primary-tint px-4 py-2 text-center text-caption text-ink-muted"
    >
      <span>
        You're looking at a demo with made-up practice data. Your changes are private to you and are cleared an hour
        after you leave.
      </span>
      {config.repo_url && (
        <a
          href={config.repo_url}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary transition-colors duration-120 ease-out hover:text-primary-hover"
        >
          Run your own copy
        </a>
      )}
    </div>
  )
}

export function AppLayout() {
  const [logOpen, setLogOpen] = useState(false)
  const [attemptOpen, setAttemptOpen] = useState(false)
  // without a saved choice, start collapsed where the content needs the room
  const [collapsed, setCollapsed] = useState(() => (readStorage(COLLAPSED_KEY) ?? (innerWidth < 1024 ? 'yes' : 'no')) === 'yes')

  function toggleSidebar() {
    writeStorage(COLLAPSED_KEY, collapsed ? 'no' : 'yes')
    setCollapsed(!collapsed)
  }
  const openLog = () => setLogOpen(true)
  const current = useCurrentAttempt().data
  // the microphone fails out of sight (blocked, unplugged), so say so wherever you are
  const recorder = useRecorder()
  const toast = useToast()
  useEffect(() => {
    if (recorder.status === 'error') toast(recorder.message)
  }, [recorder, toast])
  // opening the sheet is finishing: the clock stops and the log form shows
  const openAttempt = () => {
    if (!current) return
    finishAttempt(current.id)
    setAttemptOpen(true)
  }
  useShortcut('[', toggleSidebar)
  useShortcut('l', openLog)
  useShortcut('f', !!current && openAttempt)

  // the frame scrolls on its own, so a new page has to start at its top
  const frame = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    frame.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <ChromeContext value={{ collapsed, toggleSidebar, openLog, openAttempt }}>
      <TooltipProvider>
        <div className="min-h-dvh md:flex">
          <aside
            className={cn(
              // clip: the faded-out labels still take up room and would cover the frame's header
              'sticky top-0 hidden h-dvh shrink-0 flex-col gap-2 overflow-hidden px-2 transition-[width] duration-180 ease-out md:flex',
              collapsed ? 'w-14' : 'w-55',
            )}
          >
            {/* level with the page title row in the frame */}
            <div className="mt-2 flex h-16 items-center pl-1.5">
              <Link to="/" aria-label="Rodeo, dashboard" className="flex items-center gap-1 text-body font-semibold text-ink">
                {/* the logo as a mask, so it takes the ink color of whichever theme is on */}
                <span
                  aria-hidden
                  className="size-7 shrink-0 bg-ink mask-[url(/rodeo-logo.svg)] mask-contain mask-center mask-no-repeat"
                />
                <span
                  className={cn(
                    'ml-1.5 font-display text-[19px] leading-tight font-semibold tracking-[-0.2px] transition-opacity duration-180 ease-out',
                    collapsed && 'opacity-0',
                  )}
                >
                  Rodeo
                </span>
              </Link>
            </div>
            <nav aria-label="Main" className="flex flex-1 flex-col">
              <NavItems collapsed={collapsed} items={nav.filter((item) => !item.footer)} />
              <div className="mt-auto pb-3">
                <NavItems collapsed={collapsed} items={nav.filter((item) => item.footer)} />
              </div>
            </nav>
          </aside>

          {/* the floating frame: inset beside the sidebar, scrolls its own content */}
          <main
            ref={frame}
            className="frame-grid min-w-0 flex-1 overflow-x-clip md:my-2 md:mr-2 md:h-[calc(100dvh-1rem)] md:overflow-y-auto md:rounded-card md:border md:border-hairline md:shadow-lift"
          >
            <DemoBanner />
            <Outlet />
          </main>
        </div>
        <LogAttemptDialog open={logOpen} onOpenChange={setLogOpen} />
        <ProblemSheet />
        <AttemptSheet open={attemptOpen} onOpenChange={setAttemptOpen} />
      </TooltipProvider>
    </ChromeContext>
  )
}
