import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// shadcn's Table without its scroll wrapper, which would stop the header sticking to the frame.
// -mx-3 lets row hover extend past the text while text stays on the page's left edge.
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return <table data-slot="table" className={cn('-mx-3 w-[calc(100%+1.5rem)] border-collapse', className)} {...props} />
}

export function TableHeader(props: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" {...props} />
}

export function TableBody(props: ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" {...props} />
}

/** `interactive` rows highlight on hover; pair with a stretched link (`after:absolute after:inset-0`) in a cell. */
export function TableRow({ className, interactive, ...props }: ComponentProps<'tr'> & { interactive?: boolean }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'transition-colors duration-120 ease-out',
        (interactive || props.onClick) && 'relative cursor-pointer hover:bg-surface-1',
        className,
      )}
      {...props}
    />
  )
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'sticky top-0 z-10 h-11 border-b border-hairline bg-frame px-3 text-left text-label text-ink-subtle max-md:top-14',
        className,
      )}
      {...props}
    />
  )
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td data-slot="table-cell" className={cn('h-11 border-b border-hairline px-3', className)} {...props} />
}
