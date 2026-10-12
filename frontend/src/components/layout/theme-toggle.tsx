import { useState } from 'react'
import { writeStorage } from '../../lib/storage'
import { Button } from '../ui/button'
import { MoonIcon, SunIcon } from '../ui/icons'
import { Tip } from '../ui/tooltip'

// index.html reads this key before first paint
const THEME_KEY = 'rodeo.theme'

export function ThemeToggle() {
  const [theme, setTheme] = useState(() => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'))
  const next = theme === 'light' ? 'dark' : 'light'
  const label = `Switch to ${next} theme`
  return (
    <Tip label={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        onClick={() => {
          document.documentElement.dataset.theme = next
          writeStorage(THEME_KEY, next)
          setTheme(next)
        }}
      >
        {theme === 'light' ? <MoonIcon /> : <SunIcon />}
      </Button>
    </Tip>
  )
}
