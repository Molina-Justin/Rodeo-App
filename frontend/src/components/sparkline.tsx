import { useId } from 'react'
import { cn } from '@/lib/utils'

/** A small trend line in `primary`, ending on a dot; gaps (null) are skipped. Empty with fewer than two points. */
export function Sparkline({
  values,
  domain,
  width,
  height,
  area = false,
  className,
}: {
  values: (number | null)[]
  domain?: [number, number]
  width: number
  height: number
  area?: boolean
  className?: string
}) {
  const gradient = `spark${useId().replace(/\W/g, '')}`
  const points = values.flatMap((v, i) => (v == null ? [] : [[i, v] as const]))
  const svg = { width, height, viewBox: `0 0 ${width} ${height}`, 'aria-hidden': true, className: cn('shrink-0 text-primary', className) }
  if (points.length < 2) return <svg {...svg} />

  const [lo, hi] = domain ?? [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))]
  const x = (i: number) => 2 + (i / (values.length - 1)) * (width - 4)
  const y = (v: number) => height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6)
  const line = points.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const [lastI, lastV] = points[points.length - 1]
  return (
    <svg {...svg}>
      {area && (
        <>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity={0.28} />
              <stop offset="1" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={`${line}L${x(lastI).toFixed(1)} ${height}L${x(points[0][0]).toFixed(1)} ${height}Z`} fill={`url(#${gradient})`} />
        </>
      )}
      <path d={line} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(lastI)} cy={y(lastV)} r={2.5} fill="currentColor" />
    </svg>
  )
}
