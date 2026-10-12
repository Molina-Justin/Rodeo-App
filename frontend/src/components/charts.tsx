import { useId } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts'
import type { CategoryStats } from '../api/stats'
import { SCORE_TICKS } from '../lib/rating'

/** One row per week; `week` is the axis label, other keys are series values. */
export type WeekRow = { week: string } & Record<string, string | number | null>
export type Series = { key: string; name: string; color: string }

const HEIGHT = 220
const axis = {
  tick: { fill: 'var(--color-ink-tertiary)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const

function ChartTooltip({
  active,
  payload,
  label,
  format,
  heading = (week) => `Week of ${week}`,
}: Partial<TooltipContentProps> & { format: (value: number) => string; heading?: (label: string) => string }) {
  const rows = payload?.filter((p) => p.value != null) ?? []
  if (!active || !rows.length) return null
  return (
    <div className="rounded-lg border border-hairline-strong bg-surface-2 px-3 py-2 shadow-pop light:bg-surface-3">
      <div className="mb-1 text-caption text-ink-subtle">{heading(String(label))}</div>
      {rows.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center gap-2 text-caption text-ink">
          <span aria-hidden className="size-1.5 rounded-full" style={{ background: p.color }} />
          <span className="text-ink-muted">{p.name}</span>
          <span className="ml-auto pl-4 tabular-nums">{format(Number(p.value))}</span>
        </div>
      ))}
    </div>
  )
}

export function WeeklyChart({
  data,
  series,
  format,
  domain,
  ticks,
}: {
  data: WeekRow[]
  series: Series[]
  format: (value: number) => string
  domain?: [number, number]
  ticks?: number[]
}) {
  // useId's colons would break the url(#…) reference
  const id = useId().replace(/\W/g, '')
  // up to three series are named at their last point instead of in a legend
  const named = series.length > 1
  return (
    <ResponsiveContainer width="100%" height={HEIGHT}>
      <AreaChart data={data} margin={{ top: 8, right: named ? 56 : 8, bottom: 0, left: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              {/* fainter when several areas overlap */}
              <stop offset="0%" stopColor={s.color} stopOpacity={named ? 0.1 : 0.28} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-hairline)" />
        <XAxis dataKey="week" {...axis} minTickGap={24} tickMargin={8} />
        <YAxis {...axis} width={36} allowDecimals={false} domain={domain} ticks={ticks} tickFormatter={format} />
        <Tooltip
          cursor={{ stroke: 'var(--color-hairline-strong)' }}
          isAnimationActive={false}
          content={(props) => <ChartTooltip {...props} format={format} />}
        />
        {series.map((s) => {
          const last = data.findLastIndex((row) => row[s.key] != null)
          // a lone point has no line to draw, so it keeps its dot
          const lone = data.filter((row) => row[s.key] != null).length === 1
          return (
            <Area
              key={s.key}
              dataKey={s.key}
              name={s.name}
              type="monotone"
              stroke={s.color}
              strokeWidth={2}
              strokeLinecap="round"
              fill={`url(#${id}-${s.key})`}
              dot={lone && { r: 2.5, fill: s.color, stroke: 'none' }}
              activeDot={{ r: 3.5, fill: s.color, stroke: 'var(--color-frame)', strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
              label={
                named
                  ? ({ x, y, index }: { x?: string | number; y?: string | number; index?: number }) =>
                      index === last ? (
                        <text x={Number(x) + 8} y={y} dy={4} fill="var(--color-ink-subtle)" fontSize={12}>
                          {s.name}
                        </text>
                      ) : (
                        <g />
                      )
                  : undefined
              }
            />
          )
        })}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Every topic's score on one radar, ringed at the rating thresholds; unstarted topics sit at the centre. */
export function TopicRadar({ categories }: { categories: CategoryStats[] }) {
  const started = categories.some((c) => c.score != null)
  const data = categories.map((c) => ({ name: c.name, score: c.score ?? 0 }))
  return (
    <ResponsiveContainer width="100%" height={520}>
      <RadarChart data={data} outerRadius="76%">
        <PolarGrid stroke="var(--color-hairline)" />
        {/* long names wrap, so labels fit beside the radar on tablets */}
        <PolarAngleAxis dataKey="name" tick={{ ...axis.tick, width: 96 }} />
        <PolarRadiusAxis domain={[0, 100]} ticks={SCORE_TICKS} tick={false} axisLine={false} />
        {/* before any attempt, just the empty web: zeros keep the rings, the shape stays hidden */}
        {started && (
          <Tooltip
            isAnimationActive={false}
            content={(props) => <ChartTooltip {...props} format={String} heading={(name) => name} />}
          />
        )}
        <Radar
          dataKey="score"
          name="Score"
          stroke={started ? 'var(--color-primary)' : 'none'}
          strokeWidth={2}
          fill="var(--color-primary)"
          fillOpacity={started ? 0.18 : 0}
          activeDot={started && { r: 3.5, fill: 'var(--color-primary)', stroke: 'var(--color-frame)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </RadarChart>
    </ResponsiveContainer>
  )
}
