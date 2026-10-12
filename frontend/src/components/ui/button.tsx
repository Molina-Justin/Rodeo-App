import { Slot } from 'radix-ui'
import type { ButtonHTMLAttributes } from 'react'
import { cx } from '../../lib/cx'

const variants = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed',
  secondary: 'border border-hairline bg-surface-2 text-ink hover:bg-surface-3 light:bg-surface-3 light:hover:bg-surface-4',
  ghost: 'text-ink-subtle hover:bg-surface-2 hover:text-ink',
  danger: 'border border-hairline bg-surface-2 text-hard hover:bg-surface-3',
}

const sizes = {
  md: 'h-8 px-3 max-md:h-10',
  icon: 'size-8 max-md:size-10',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  /** Render the child (e.g. a router Link) with button styling. */
  asChild?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  asChild,
  className,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button'
  return (
    <Component
      type={asChild ? undefined : 'button'}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-button whitespace-nowrap transition-colors duration-120 ease-out disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
}
