import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// shadcn's Button with our variant names; secondary is the default, primary is the one action per view
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-button whitespace-nowrap transition-colors duration-120 ease-out disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // the ink itself: white on the dark ground, near-black on the light one
        primary:
          'bg-ink text-frame shadow-[inset_0_-1px_0_#00000026,0_6px_16px_-8px_#000000] transition-[filter] hover:brightness-90 active:brightness-80',
        secondary:
          'border border-hairline bg-surface-1 text-ink hover:bg-surface-2 light:bg-surface-3 light:hover:bg-surface-2',
        ghost: 'text-ink-subtle hover:bg-surface-2 hover:text-ink',
        // the control family's look (Filter, Sort), for the title row's own tools
        outline:
          'border border-hairline bg-surface-1 text-ink hover:border-hairline-strong [&_svg]:text-ink-subtle hover:[&_svg]:text-ink',
        danger: 'border border-hairline bg-surface-2 text-hard hover:bg-surface-3',
      },
      size: {
        md: 'h-8 px-3 max-md:h-10',
        icon: 'size-8 max-md:size-10',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : 'button'
  return (
    <Component
      data-slot="button"
      type={asChild ? undefined : 'button'}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
