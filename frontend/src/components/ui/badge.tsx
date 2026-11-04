import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A small rounded label for facts about a thing: its difficulty, its topics. Links get a hover lift. */
export function Badge({ asChild = false, className, ...props }: ComponentProps<'span'> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : 'span'
  return (
    <Component
      data-slot="badge"
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full bg-surface-2 px-2.5 text-caption whitespace-nowrap text-ink-muted transition-colors duration-120 ease-out [a]:hover:bg-surface-3 [a]:hover:text-ink',
        className,
      )}
      {...props}
    />
  )
}
