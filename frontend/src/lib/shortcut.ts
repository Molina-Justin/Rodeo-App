import { useEffect } from 'react'

/** Runs `run` when `key` is pressed on its own; ignored while typing, in a dialog or menu, or when `run` is false. */
export function useShortcut(key: string, run: (() => void) | false) {
  useEffect(() => {
    if (!run) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      const target = event.target as HTMLElement
      if (target.isContentEditable || target.closest('input, textarea, select, [role=dialog], [role=menu]')) return
      event.preventDefault()
      run()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key, run])
}
