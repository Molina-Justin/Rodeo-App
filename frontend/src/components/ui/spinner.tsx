import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { SpinnerIcon } from './icons'

export function Spinner({ className, ...props }: ComponentProps<'svg'>) {
  return <SpinnerIcon role="status" aria-label="Loading" className={cn('size-4 animate-spin', className)} {...props} />
}
