import { useState } from 'react'
import { DAY_NAMES, GAP } from '../lib/heatmap'
import { fromDay, toDay } from '../lib/time'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

// 1, 2, 3–4 and 5+ attempts: deepening blue; the busiest days are lit
const SHADES = [
  'color-mix(in srgb, var(--color-primary) 25%, var(--color-hairline))',
  'color-mix(in srgb, var(--color-primary) 50%, var(--color-hairline))',
  'color-mix(in srgb, var(--color-primary) 75%, var(--color-hairline))',
  'var(--color-primary)',
]
const LEGEND = [0, 1, 2, 3, 5]
const shade = (n: number) => (n ? SHADES[n >= 5 ? 3 : n >= 3 ? 2 : n - 1] : 'var(--color-hairline)')
const glow = (n: number) => (n >= 5 ? '0 2px 8px -2px color-mix(in srgb, var(--color-primary) 80%, transparent)' : undefined)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Attempts per day, one column per week (Monday on top) ending with this one, then a total and a legend. Squares are `cell` px, so every gap is the same. */
export function ActivityHeatmap({
  days,
  solved,
  weeks,
  cell,
}: {
  days: Record<string, number>
  solved: Record<string, number>
  weeks: number
  cell: number
}) {
  const [today] = useState(() => new Date())
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - (weeks - 1) * 7)
  const columns = Array.from({ length: weeks }, (_, c) =>
    Array.from({ length: 7 }, (_, r) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + c * 7 + r)).filter(
      (day) => day <= today,
    ),
  )
  const months = columns
    .map((column, c) => ({ c, month: column[0].getMonth(), name: column[0].toLocaleDateString([], { month: 'short' }) }))
    .filter((m, i, all) => i === 0 || m.month !== all[i - 1].month)
    // a month's name needs two columns, so a sliver of one at the start goes unnamed
    .filter((m, i, named) => !named[i + 1] || named[i + 1].c - m.c >= 2)
  const counts = columns.flat().map((day) => days[toDay(day)] ?? 0)
  const total = counts.reduce((sum, n) => sum + n, 0)
  const active = counts.filter(Boolean).length

  return (
    <figure className="grid h-full content-between gap-3">
      <div
        role="img"
        aria-label={`${total} attempts on ${active} days over the last ${weeks} weeks`}
        className="grid text-caption text-ink-subtle"
        style={{
          gridTemplateColumns: `${DAY_NAMES}px repeat(${weeks}, ${cell}px)`,
          // fixed, so the rows with day names aren't taller than the rest
          gridTemplateRows: `auto repeat(7, ${cell}px)`,
          gap: GAP,
        }}
      >
        {months.map((m) => (
          // names overflow into the next column; they're at least two apart
          <span key={m.c} className="pb-0.5 whitespace-nowrap" style={{ gridColumn: m.c + 2, gridRow: 1 }}>
            {m.name}
          </span>
        ))}
        {['Mon', 'Wed', 'Fri'].map((name, i) => (
          <span key={name} className="self-center leading-none" style={{ gridColumn: 1, gridRow: 2 + i * 2 }}>
            {name}
          </span>
        ))}
        {columns.map((column, c) =>
          column.map((day, r) => {
            const key = toDay(day)
            const n = days[key] ?? 0
            return (
              // not hoverable, or it would cover the day above
              <Tooltip key={key} disableHoverableContent>
                <TooltipTrigger asChild>
                  <span
                    className="rounded-[3px]"
                    style={{ gridColumn: c + 2, gridRow: r + 2, background: shade(n), boxShadow: glow(n) }}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="pointer-events-none">
                  <span>{fromDay(key).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                  <span className="text-ink-subtle">
                    {n ? `${plural(n, 'attempt')} · ${solved[key] ?? 0} solved` : 'No attempts'}
                  </span>
                </TooltipContent>
              </Tooltip>
            )
          }),
        )}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-caption text-ink-subtle">
        <span>
          {total} {total === 1 ? 'attempt' : 'attempts'} on {active} {active === 1 ? 'day' : 'days'}
        </span>
        <span aria-hidden className="flex items-center gap-1">
          Less
          {LEGEND.map((n) => (
            <span key={n} className="size-2.5 rounded-[2px]" style={{ background: shade(n) }} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  )
}
