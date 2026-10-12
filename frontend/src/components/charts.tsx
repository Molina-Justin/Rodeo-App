import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts'

/** One row per week; `week` is the axis label, other keys are series values. */
export type WeekRow = { week: string } & Record<string, string | number | null>
export type Series = { key: string; name: string; color: string }

const HEIGHT = 200
const axis = {
  tick: { fill: 'var(--color-ink-tertiary)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const
const grid = <CartesianGrid vertical={false} stroke="var(--color-hairline)" />
const xAxis = <XAxis dataKey="week" {...axis} minTickGap={24} tickMargin={8} />

function ChartTooltip({
  active,
  payload,
  label,
  format,
}: Partial<TooltipContentProps> & { format: (value: number) => string }) {
  const rows = payload?.filter((p) => p.value != null) ?? []
  if (!active || !rows.length) return null
  return (
    <div className="rounded-lg border border-hairline-strong bg-surface-2 px-3 py-2 shadow-pop light:bg-surface-3">
      <div className="mb-1 text-caption text-ink-subtle">Week of {label}</div>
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

export function WeeklyBars({ data, series, format }: { data: WeekRow[]; series: Series; format: (value: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={HEIGHT}>
      <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
        {grid}
        {xAxis}
        <YAxis {...axis} width={28} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: 'var(--color-surface-1)' }}
          isAnimationActive={false}
          content={(props) => <ChartTooltip {...props} format={format} />}
        />
        <Bar
          dataKey={series.key}
          name={series.name}
          fill={series.color}
          radius={[2, 2, 0, 0]}
          maxBarSize={12}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function WeeklyLines({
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
  // up to three series are named at their last point instead of in a legend
  const named = series.length > 1
  return (
    <ResponsiveContainer width="100%" height={HEIGHT}>
      <LineChart data={data} margin={{ top: 8, right: named ? 56 : 8, bottom: 0, left: 0 }}>
        {grid}
        {xAxis}
        <YAxis {...axis} width={36} domain={domain} ticks={ticks} tickFormatter={format} />
        <Tooltip
          cursor={{ stroke: 'var(--color-hairline-strong)' }}
          isAnimationActive={false}
          content={(props) => <ChartTooltip {...props} format={format} />}
        />
        {series.map((s) => {
          const last = data.findLastIndex((row) => row[s.key] != null)
          return (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={1.5}
              dot={{ r: 2, fill: s.color, stroke: 'none' }}
              activeDot={{ r: 3, fill: s.color, stroke: 'none' }}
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
      </LineChart>
    </ResponsiveContainer>
  )
}
