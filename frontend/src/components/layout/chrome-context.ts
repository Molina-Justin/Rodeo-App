import { createContext, use } from 'react'
import { DashboardIcon, ListIcon, SettingsIcon } from '../ui/icons'

export const nav = [
  // categories are opened from the dashboard's topic map, so they count as its pages
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, owns: (path: string) => path === '/' || path.startsWith('/categories') },
  { to: '/problems', label: 'Problems', Icon: ListIcon, owns: (path: string) => path.startsWith('/problems') },
  // pinned to the bottom of the sidebar
  { to: '/settings', label: 'Settings', Icon: SettingsIcon, owns: (path: string) => path.startsWith('/settings'), footer: true },
]

/** What every page header needs from the app shell: the sidebar state and the Log attempt dialog. */
export type Chrome = { collapsed: boolean; toggleSidebar: () => void; openLog: () => void }

export const ChromeContext = createContext<Chrome>({ collapsed: false, toggleSidebar: () => {}, openLog: () => {} })

export const useChrome = () => use(ChromeContext)
