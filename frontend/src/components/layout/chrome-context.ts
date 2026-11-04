import { createContext, use } from 'react'
import { DashboardIcon, ListIcon, QueueIcon, SettingsIcon } from '../ui/icons'

export const nav = [
  // categories are opened from the dashboard's topic map, so they count as its pages
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, owns: (path: string) => path === '/' || path.startsWith('/categories') },
  { to: '/queue', label: 'Up next', Icon: QueueIcon, owns: (path: string) => path.startsWith('/queue') },
  { to: '/problems', label: 'Problems', Icon: ListIcon, owns: (path: string) => path.startsWith('/problems') },
  // pinned to the bottom of the sidebar
  { to: '/settings', label: 'Settings', Icon: SettingsIcon, owns: (path: string) => path.startsWith('/settings'), footer: true },
]

/** What every page header needs from the app shell: the sidebar state, the Log attempt dialog and the attempt sheet. */
export type Chrome = { collapsed: boolean; toggleSidebar: () => void; openLog: () => void; openAttempt: () => void }

export const ChromeContext = createContext<Chrome>({
  collapsed: false,
  toggleSidebar: () => {},
  openLog: () => {},
  openAttempt: () => {},
})

export const useChrome = () => use(ChromeContext)
