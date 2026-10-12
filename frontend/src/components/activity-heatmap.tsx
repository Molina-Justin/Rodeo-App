import { useState } from 'react'
import { formatDay, toDay } from '../lib/time'

// primary's share of a cell with 1, 2, or 3+ attempts
const SHADES = [35, 60, 85]
const shade = (n: number) =>
  n ? `color-mix(in srgb, var(--color-primary) ${SHADES[Math.min(n, 3) - 1]}%, var(--color-hairline))` : 'var(--color-hairline)'

/** Attempts per day, one column per week (Monday on top) ending with this one, then a total and a legend. Squares share the full width. */
export function ActivityHeatmap({ days, weeks }: { days: Record<string, number>; weeks: number }) {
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
    <figure className="grid gap-3">
      <div
        role="img"
        aria-label={`${total} attempts on ${active} days over the last ${weeks} weeks`}
        className="grid gap-1 text-caption text-ink-subtle"
        style={{ gridTemplateColumns: `auto repeat(${weeks}, minmax(0, 1fr))` }}
      >
        {months.map((m) => (
          // names overflow into the next column; they're at least two apart
          <span key={m.c} className="pb-0.5 whitespace-nowrap" style={{ gridColumn: m.c + 2, gridRow: 1 }}>
            {m.name}
          </span>
        ))}
        {['Mon', 'Wed', 'Fri'].map((name, i) => (
          <span key={name} className="self-center pr-1.5" style={{ gridColumn: 1, gridRow: 2 + i * 2 }}>
            {name}
          </span>
        ))}
        {columns.map((column, c) =>
          column.map((day, r) => {
            const key = toDay(day)
            const n = days[key] ?? 0
            return (
              <span
                key={key}
                title={`${formatDay(key)}: ${n} ${n === 1 ? 'attempt' : 'attempts'}`}
                className="aspect-square rounded-[3px]"
                style={{ gridColumn: c + 2, gridRow: r + 2, background: shade(n) }}
              />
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
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className="size-2.5 rounded-[2px]" style={{ background: shade(n) }} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  )
}
