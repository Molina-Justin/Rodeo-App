import { Tooltip as T } from 'radix-ui'
import type { ReactNode } from 'react'

export const TooltipProvider = T.Provider

/** Short label on hover or focus, for icon-only controls. Needs a TooltipProvider above it. */
export function Tip({
  label,
  side = 'bottom',
  children,
}: {
  label: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  children: ReactNode
}) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className="z-50 flex items-center gap-2 rounded-md border border-hairline-strong bg-surface-3 px-2 py-1 text-caption text-ink shadow-pop data-[state=delayed-open]:animate-fade-in"
        >
          {label}
        </T.Content>
      </T.Portal>
    </T.Root>
  )
}

/** A key hint inside a tooltip, e.g. <Key>L</Key>. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-xs border border-hairline-strong px-1 font-sans text-caption text-ink-subtle">{children}</kbd>
}
