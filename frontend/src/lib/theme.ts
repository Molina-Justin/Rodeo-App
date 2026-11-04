import { useState } from 'react'
import { writeStorage } from './storage'

// index.html reads this key before first paint
const THEME_KEY = 'rodeo.theme'

type Theme = 'light' | 'dark'

/** The current theme and a switch to the other one, remembered for next time. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'))
  const next: Theme = theme === 'light' ? 'dark' : 'light'
  function toggle() {
    document.documentElement.dataset.theme = next
    writeStorage(THEME_KEY, next)
    setTheme(next)
  }
  return { theme, next, toggle }
}
