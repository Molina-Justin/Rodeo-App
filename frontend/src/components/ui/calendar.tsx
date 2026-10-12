import type { ComponentProps } from 'react'
import { DayPicker } from 'react-day-picker'
import { cn } from '@/lib/utils'
import { BackIcon, ChevronRightIcon } from './icons'

const cell = 'size-8 max-md:size-10'
const navButton =
  'inline-flex size-8 items-center justify-center rounded-md text-ink-subtle transition-colors duration-120 ease-out hover:bg-surface-4 hover:text-ink disabled:opacity-40 max-md:size-10'

function Chevron({ orientation }: { orientation?: 'up' | 'down' | 'left' | 'right' }) {
  return orientation === 'left' ? <BackIcon /> : <ChevronRightIcon />
}

/** shadcn's Calendar on react-day-picker, restyled to our tokens. */
export function Calendar({ className, classNames, ...props }: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      showOutsideDays
      className={cn('p-2', className)}
      classNames={{
        months: 'relative',
        month: 'grid gap-1',
        month_caption: 'flex h-8 items-center px-2 max-md:h-10',
        caption_label: 'text-label text-ink',
        nav: 'absolute top-0 right-0 flex',
        button_previous: navButton,
        button_next: navButton,
        weekdays: 'flex',
        weekday: cn(cell, 'text-caption font-normal text-ink-subtle'),
        week: 'flex',
        day: cn(cell, 'p-0 text-center'),
        day_button: cn(
          cell,
          'rounded-md text-body text-ink-muted tabular-nums transition-colors duration-120 ease-out hover:bg-surface-4 hover:text-ink',
        ),
        today: '[&>button]:font-semibold [&>button]:text-primary',
        // important: today's blue text would otherwise vanish on the selected fill
        selected: '[&>button]:bg-primary [&>button]:text-on-primary! [&>button]:hover:bg-primary-hover',
        outside: '[&>button]:text-ink-tertiary',
        disabled: 'opacity-40',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{ Chevron }}
      {...props}
    />
  )
}
