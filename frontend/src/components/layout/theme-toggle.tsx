import { useTheme } from '../../lib/theme'
import { Button } from '../ui/button'
import { MoonIcon, SunIcon } from '../ui/icons'
import { Tip } from '../ui/tooltip'

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, next, toggle } = useTheme()
  const label = `Switch to ${next} theme`
  return (
    <Tip label={label}>
      <Button variant="outline" size="icon" aria-label={label} onClick={toggle} className={className}>
        {theme === 'light' ? <MoonIcon /> : <SunIcon />}
      </Button>
    </Tip>
  )
}
