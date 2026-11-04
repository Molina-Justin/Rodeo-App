import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { control } from './styles'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" className={cn(control, 'h-8 px-2.5 max-md:h-10', className)} {...props} />
}
