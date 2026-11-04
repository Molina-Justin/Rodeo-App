import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="kbd"
      className={cn('rounded-xs border border-hairline-strong px-1 font-sans text-caption text-ink-subtle', className)}
      {...props}
    />
  )
}
