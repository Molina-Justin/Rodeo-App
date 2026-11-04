import type { ReactNode } from 'react'
import { ArrowDownIcon, ArrowUpIcon } from './ui/icons'
import { Node } from './ui/node'
import { cn } from '@/lib/utils'

export function Delta({ value }: { value: number }) {
  return (
    <span className={cn('tabular-nums', value > 0 ? 'text-easy' : value < 0 ? 'text-hard' : 'text-ink-subtle')}>
      {value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0'}
    </span>
  )
}

/** A change as a small chip: arrow in a tinted disc, then the signed number and what it's over. */
export function Trend({ value, over }: { value: number; over: string }) {
  const Arrow = value < 0 ? ArrowDownIcon : ArrowUpIcon
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-ink-subtle">
      {value !== 0 && (
        <span
          aria-hidden
          className={cn(
            'grid size-4 place-items-center rounded-full [&_svg]:size-2.5 [&_svg]:stroke-[2.5]',
            value > 0 ? 'bg-easy/15 text-easy' : 'bg-hard/15 text-hard',
          )}
        >
          <Arrow />
        </span>
      )}
      <span>
        <Delta value={value} /> {over}
      </span>
    </span>
  )
}

/** A headline number: label, the number large and light with its unit, a note, then whatever fills the card's foot. */
export function Metric({
  label,
  value,
  unit,
  note,
  port,
  order,
  children,
  className,
}: {
  label: string
  value: ReactNode
  unit?: string
  note?: ReactNode
  port?: string
  order: number
  children: ReactNode
  className?: string
}) {
  return (
    <Node title={label} port={port} order={order} className={className} bodyClassName="min-h-52 overflow-hidden">
      <div className="grid gap-3 px-5 pt-4">
        <p className="font-display text-display text-ink tabular-nums">
          {value}
          {unit && <span className="ml-1 font-sans text-body tracking-normal text-ink-subtle">{unit}</span>}
        </p>
        {note && <div className="flex min-h-6 flex-wrap items-center gap-x-2.5 gap-y-1">{note}</div>}
      </div>
      {children}
    </Node>
  )
}
