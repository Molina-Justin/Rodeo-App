import { type PointerEvent, useId, useState } from 'react'
import { cn } from '@/lib/utils'

const W = 300
const H = 100

/** A metric's history as a blue-to-violet line glowing over a fading fill, meant to bleed off its card's edges.
 *  At rest a ringed dot marks the latest point; pointing at it scrubs the dot along the line with the week and value. */
export function GlowChart({
  values,
  labels,
  domain,
  reference,
  format = String,
  label,
  className,
}: {
  values: (number | null)[]
  labels: string[]
  domain: [number, number]
  reference?: { value: number; label: string }
  format?: (value: number) => string
  label: string
  className?: string
}) {
  const id = useId().replace(/\W/g, '')
  const [hover, setHover] = useState<number | null>(null)
  const points = values.flatMap((v, i) => (v == null ? [] : [[i, v] as const]))
  if (points.length < 2) return <div className={className} />

  const [lo, hi] = domain
  // stops short of the right edge so the latest point's dot isn't cut by the card
  const x = (i: number) => (i / (values.length - 1)) * (W - 12)
  const y = (v: number) => H - 6 - ((v - lo) / (hi - lo || 1)) * (H - 18)
  // horizontal tangents at each point: smooth, and never overshoots the data
  const line = points
    .map(([i, v], k) => {
      if (!k) return `M${x(i)} ${y(v)}`
      const [pi, pv] = points[k - 1]
      const mid = (x(pi) + x(i)) / 2
      return `C${mid} ${y(pv)} ${mid} ${y(v)} ${x(i)} ${y(v)}`
    })
    .join('')
  // the line holds its latest value out to the edge, so the chart bleeds off the card
  const held = `${line}L${W} ${y(points.at(-1)![1])}`
  const area = `${held}L${W} ${H}L${x(points[0][0])} ${H}Z`

  const [at, value] = hover == null ? points.at(-1)! : points.reduce((a, b) => (Math.abs(b[0] - hover) < Math.abs(a[0] - hover) ? b : a))
  const left = (x(at) / W) * 100
  const top = (y(value) / H) * 100

  function scrub(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    setHover(Math.round(((event.clientX - box.left) / box.width) * (values.length - 1)))
  }

  return (
    <div
      role="img"
      aria-label={label}
      onPointerMove={scrub}
      onPointerLeave={() => setHover(null)}
      className={cn('relative touch-pan-y', className)}
    >
      <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={`${id}fill`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={H}>
            <stop offset="0" stopColor="var(--color-violet)" stopOpacity={0.32} />
            <stop offset="1" stopColor="var(--color-primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${id}fill)`} />
        {reference && (
          <line
            x1="0"
            x2={W}
            y1={y(reference.value)}
            y2={y(reference.value)}
            stroke="var(--color-ink-tertiary)"
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {hover != null && (
          <line x1={x(at)} x2={x(at)} y1={y(value)} y2={H} stroke="var(--color-hairline-strong)" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {/* the line in its own layer, so the glow is a plain CSS filter */}
      <svg
        aria-hidden
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full drop-shadow-[0_4px_14px_color-mix(in_srgb,var(--color-violet)_85%,transparent)]"
      >
        <defs>
          <linearGradient id={`${id}line`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
            <stop offset="0" stopColor="var(--color-primary)" />
            <stop offset="1" stopColor="var(--color-violet)" />
          </linearGradient>
        </defs>
        <path d={held} fill="none" stroke={`url(#${id}line)`} strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* steps aside while the cursor tag is out */}
      {reference && hover == null && (
        <span
          aria-hidden
          className="absolute left-5 -translate-y-1/2 rounded-full border border-hairline bg-surface-1 px-2 text-caption text-ink-subtle"
          style={{ top: `${(y(reference.value) / H) * 100}%` }}
        >
          {reference.label}
        </span>
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full bg-ink shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-violet)_35%,transparent)]"
        style={{ left: `${left}%`, top: `${top}%` }}
      />
      {/* the scrub label as a collaborator's cursor: a blue pointer at the dot, its tag beside it */}
      {hover != null && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute flex -translate-y-[calc(100%+6px)] items-end gap-0.5',
            left > 50 ? '-translate-x-full flex-row-reverse' : '',
          )}
          style={{ left: `${left}%`, top: `${top}%` }}
        >
          <svg viewBox="0 0 12 12" className={cn('size-3 shrink-0 fill-primary', left > 50 ? '' : '-scale-x-100')}>
            <path d="M12 12 0 7.5 4.5 6 6 1.5z" />
          </svg>
          <span className="mb-2.5 rounded-md bg-primary px-2 py-0.5 text-caption font-medium whitespace-nowrap text-on-primary shadow-[0_6px_16px_-6px_#000] tabular-nums">
            {labels[at]} · {format(value)}
          </span>
        </span>
      )}
    </div>
  )
}
