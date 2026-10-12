import { useState } from 'react'
import { Link } from 'react-router'
import type { CategoryStats } from '../api/stats'
import { DIFFICULTIES } from '../lib/difficulty'
import { RATINGS } from '../lib/rating'

// Roadmap position as [column, row]. Presentation only: edges come from each category's parents.
const PLACES: Record<string, [number, number]> = {
  'arrays-hashing': [2, 0],
  'two-pointers': [1, 1],
  stack: [3, 1],
  'sliding-window': [0, 2],
  'binary-search': [1, 2],
  'linked-list': [2, 2],
  trees: [1.5, 3],
  tries: [0.5, 4],
  heap: [1.5, 4],
  backtracking: [2.5, 4],
  intervals: [0, 5],
  greedy: [1, 5],
  graphs: [2, 5],
  '1d-dp': [3, 5],
  'advanced-graphs': [1.5, 6],
  '2d-dp': [2.5, 6],
  'bit-manipulation': [3.5, 6],
  'math-geometry': [3, 7],
}
const COLUMNS = 4.5
const NODE = 76
const CHANNEL = 28
const PITCH = NODE + CHANNEL
const GAP = 12

const centre = (column: number) => `${((column + 0.5) / COLUMNS) * 100}%`

/** The category and everything above it, so hovering lights its path to the root. */
function lineage(slug: string, bySlug: Map<string, CategoryStats>, found = new Set<string>()) {
  found.add(slug)
  for (const parent of bySlug.get(slug)?.parents ?? []) lineage(parent, bySlug, found)
  return found
}

const label = (c: CategoryStats) =>
  `${c.name}, ${RATINGS[c.rating].label}${c.score == null ? '' : `, score ${c.score}`}`

export function TopicMap({ categories }: { categories: CategoryStats[] }) {
  const [active, setActive] = useState<string | null>(null)
  const placed = categories.filter((c) => PLACES[c.slug])
  const lit = active ? lineage(active, new Map(categories.map((c) => [c.slug, c]))) : new Set()
  const edges = placed
    .flatMap((c) => c.parents.filter((p) => PLACES[p]).map((p) => ({ from: p, to: c.slug, lit: lit.has(p) && lit.has(c.slug) })))
    // lit edges last, so they draw over unlit ones sharing a channel
    .sort((a, b) => Number(a.lit) - Number(b.lit))
  const rows = Math.max(0, ...placed.map((c) => PLACES[c.slug][1])) + 1

  return (
    // capped, so edges stay short on wide screens
    <div className="relative mx-auto max-w-6xl" style={{ height: rows * PITCH - CHANNEL }}>
      <svg aria-hidden className="absolute inset-0 size-full overflow-visible" shapeRendering="crispEdges">
        {edges.map(({ from, to, lit }) => {
          const [fromColumn, fromRow] = PLACES[from]
          const [toColumn, toRow] = PLACES[to]
          const turn = toRow * PITCH - CHANNEL / 2
          return (
            <g
              key={`${from}-${to}`}
              className="transition-[stroke] duration-120 ease-out"
              style={{ stroke: lit ? 'var(--color-ink-subtle)' : 'var(--color-hairline-strong)' }}
            >
              <line x1={centre(fromColumn)} x2={centre(fromColumn)} y1={fromRow * PITCH + NODE} y2={turn} />
              <line x1={centre(fromColumn)} x2={centre(toColumn)} y1={turn} y2={turn} />
              <line x1={centre(toColumn)} x2={centre(toColumn)} y1={turn} y2={toRow * PITCH} />
            </g>
          )
        })}
      </svg>
      {placed.map((c) => {
        const [column, row] = PLACES[c.slug]
        const ramp = RATINGS[c.rating].color
        return (
          <Link
            key={c.slug}
            to={`/categories/${c.slug}`}
            aria-label={label(c)}
            onMouseEnter={() => setActive(c.slug)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(c.slug)}
            onBlur={() => setActive(null)}
            className="absolute flex flex-col justify-center gap-1.5 overflow-hidden rounded-lg border bg-surface-1 py-3 pr-3 pl-4 shadow-lift transition-colors duration-120 ease-out hover:bg-surface-2 focus-visible:bg-surface-2"
            style={{
              left: `calc(${(column / COLUMNS) * 100}% + ${GAP / 2}px)`,
              width: `calc(${100 / COLUMNS}% - ${GAP}px)`,
              top: row * PITCH,
              height: NODE,
              // half strength, so the left edge leads and a ready node doesn't read as selected
              borderColor: `color-mix(in srgb, ${ramp} 50%, var(--color-hairline))`,
            }}
          >
            <span aria-hidden className="absolute inset-y-0 left-0 w-0.75" style={{ background: ramp }} />
            <span className="truncate text-label text-ink">{c.name}</span>
            <Progress category={c} />
          </Link>
        )
      })}
    </div>
  )
}

/** Every topic in roadmap order, two columns from tablets up. */
export function TopicGrid({ categories }: { categories: CategoryStats[] }) {
  return (
    <ul className="grid md:grid-cols-2 md:gap-x-8">
      {categories.map((c) => (
        <li key={c.slug} className="border-b border-hairline first:border-t md:nth-2:border-t">
          <Link
            to={`/categories/${c.slug}`}
            aria-label={label(c)}
            className="relative flex min-h-16 flex-col justify-center gap-1.5 py-3 pr-1 pl-4 transition-colors duration-120 ease-out hover:bg-surface-1 focus-visible:bg-surface-1"
          >
            <span aria-hidden className="absolute inset-y-3 left-0 w-0.75 rounded-full" style={{ background: RATINGS[c.rating].color }} />
            <span className="flex items-baseline justify-between gap-4">
              <span className="text-label text-ink">{c.name}</span>
              <span className="text-caption text-ink-subtle">{RATINGS[c.rating].label}</span>
            </span>
            <Progress category={c} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The topic's score as a bar in its rating color, then how many of its problems are solved and the score. */
function Progress({ category }: { category: CategoryStats }) {
  const solved = DIFFICULTIES.reduce((n, d) => n + category.counts[d].solved, 0)
  return (
    <>
      <span aria-hidden className="h-0.75 overflow-hidden rounded-full bg-hairline-strong">
        <span
          className="block h-full rounded-full"
          style={{ width: `${category.score ?? 0}%`, background: RATINGS[category.rating].color }}
        />
      </span>
      <span className="flex items-baseline justify-between gap-2 text-caption text-ink-subtle">
        {category.score == null ? 'Not started' : `${solved} solved`}
        {category.score != null && <span className="text-label text-ink tabular-nums">{category.score}</span>}
      </span>
    </>
  )
}

export function RatingLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {Object.values(RATINGS).map((r) => (
        <li key={r.label} className="flex items-center gap-1.5 text-caption text-ink-subtle">
          <span aria-hidden className="size-2 rounded-[2px]" style={{ background: r.color }} />
          {r.label}
        </li>
      ))}
    </ul>
  )
}
