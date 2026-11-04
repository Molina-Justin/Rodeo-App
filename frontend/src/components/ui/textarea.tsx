import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { control } from './styles'

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn(control, 'min-h-24 resize-y px-2.5 py-2', className)} {...props} />
}
