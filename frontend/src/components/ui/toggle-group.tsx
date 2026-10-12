import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function ToggleGroup({ className, ...props }: ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      className={cn(
        'flex h-8 gap-0.5 rounded-md border border-hairline bg-surface-1 p-0.5 aria-invalid:border-hard max-md:h-10',
        className,
      )}
      {...props}
    />
  )
}

// selection is a surface lift, not blue
export function ToggleGroupItem({ className, ...props }: ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(
        'flex-1 rounded-sm px-3 text-button whitespace-nowrap text-ink-subtle transition-colors duration-120 ease-out hover:text-ink focus-visible:outline-offset-0 data-[state=on]:bg-surface-3 data-[state=on]:text-ink',
        className,
      )}
      {...props}
    />
  )
}
