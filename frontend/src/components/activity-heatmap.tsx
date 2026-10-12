import { useState } from 'react'
import { formatDay, toDay } from '../lib/time'

const CELL = 16
const GAP = 4
const PITCH = CELL + GAP
const LEFT = 30 // room for the day names
const TOP = 20 // room for the month names
// primary's share of a cell with 1, 2, or 3+ attempts
const SHADES = [35, 60, 85]
const shade = (n: number) =>
  n ? `color-mix(in srgb, var(--color-primary) ${SHADES[Math.min(n, 3) - 1]}%, var(--color-hairline))` : 'var(--color-hairline)'

/** Attempts per day, one column per week (Monday on top) ending with this one, then a total and a legend. */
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
    <figure className="inline-grid max-w-full gap-3">
      <svg
        width={LEFT + weeks * PITCH - GAP}
        height={TOP + 7 * PITCH - GAP}
        role="img"
        aria-label={`${total} attempts on ${active} days over the last ${weeks} weeks`}
        className="fill-ink-subtle text-caption"
      >
        {months.map((m) => (
          <text key={m.c} x={LEFT + m.c * PITCH} y={12}>
            {m.name}
          </text>
        ))}
        {['Mon', 'Wed', 'Fri'].map((name, i) => (
          <text key={name} x={0} y={TOP + i * 2 * PITCH + CELL / 2 + 4}>
            {name}
          </text>
        ))}
        {columns.map((column, c) =>
          column.map((day, r) => {
            const key = toDay(day)
            const n = days[key] ?? 0
            return (
              <rect key={key} x={LEFT + c * PITCH} y={TOP + r * PITCH} width={CELL} height={CELL} rx={3} style={{ fill: shade(n) }}>
                <title>{`${formatDay(key)}: ${n} ${n === 1 ? 'attempt' : 'attempts'}`}</title>
              </rect>
            )
          }),
        )}
      </svg>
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
