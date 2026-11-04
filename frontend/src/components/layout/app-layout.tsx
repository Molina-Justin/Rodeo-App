import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { cx } from '../../lib/cx'
import { Button } from '../ui/button'
import { MenuIcon } from '../ui/icons'

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/problems', label: 'Problems' },
  { to: '/export', label: 'Export' },
]

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-px">
      {nav.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cx(
              'flex h-7 items-center rounded-sm px-2 text-label transition-colors duration-120 ease-out max-md:h-10',
              isActive ? 'bg-surface-2 text-ink' : 'text-ink-subtle hover:bg-surface-1 hover:text-ink',
            )
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

const wordmark = <span className="text-body font-semibold text-ink">Rodeo</span>

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-55 shrink-0 flex-col border-r border-hairline md:flex">
        <div className="flex h-14 items-center px-4">{wordmark}</div>
        <div className="px-2 pt-1">
          <NavItems />
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-hairline bg-canvas md:hidden">
        <div className="flex h-14 items-center justify-between pr-2 pl-4">
          {wordmark}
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
        {menuOpen && (
          <div id="mobile-nav" className="border-t border-hairline p-2">
            <NavItems onNavigate={() => setMenuOpen(false)} />
          </div>
        )}
      </div>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
