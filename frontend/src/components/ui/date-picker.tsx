import { useState } from 'react'
import { cn } from '@/lib/utils'
import { fromDay, toDay } from '../../lib/time'
import { Calendar } from './calendar'
import { CalendarIcon } from './icons'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { control } from './styles'

/** A day as "YYYY-MM-DD", picked from the Calendar in a popover. Picking the selected day again clears it unless required. */
export function DatePicker({
  value,
  onChange,
  required,
  placeholder = 'Pick a day',
  className,
  ...aria
}: {
  value: string
  onChange: (value: string) => void
  required?: boolean
  placeholder?: string
  className?: string
  id?: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  'aria-label'?: string
}) {
  const [open, setOpen] = useState(false)
  const date = value ? fromDay(value) : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(control, 'flex h-8 items-center gap-2 px-2.5 text-left max-md:h-10', className)}
          {...aria}
        >
          <CalendarIcon className="text-ink-subtle" />
          <span className={cn('flex-1 truncate', !date && 'text-ink-tertiary')}>
            {date ? date.toLocaleDateString([], { dateStyle: 'medium' }) : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-0">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          autoFocus
          onSelect={(next) => {
            if (next || !required) onChange(next ? toDay(next) : '')
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
