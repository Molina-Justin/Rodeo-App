import { cn } from '@/lib/utils'
import { OUTCOMES, labelOf, type Outcome } from '../../lib/answers'

// how much of the solve was your own, Linear-style: a checked disc, then a shrinking pie, then an empty ring
const PIE: Record<Exclude<Outcome, 'alone'>, number> = { hint: 0.75, solution: 0.5, unfinished: 0 }

function pie(fraction: number) {
  const r = 3.5
  const angle = fraction * 2 * Math.PI
  const x = 8 + r * Math.sin(angle)
  const y = 8 - r * Math.cos(angle)
  return `M8 8V${8 - r}A${r} ${r} 0 ${fraction > 0.5 ? 1 : 0} 1 ${x} ${y}Z`
}

/** A problem's best result so far. */
export function SolveStatus({ outcome }: { outcome: Outcome }) {
  const label = labelOf(OUTCOMES, outcome)
  return (
    <svg
      viewBox="0 0 16 16"
      role="img"
      aria-label={label}
      className={cn('block size-4 shrink-0', outcome === 'alone' ? 'text-primary' : 'text-ink-muted')}
    >
      <title>{label}</title>
      {outcome === 'alone' ? (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path
            d="M5.25 8.25 7.1 10.1 10.75 6.25"
            fill="none"
            stroke="var(--color-frame)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          {PIE[outcome] > 0 && <path d={pie(PIE[outcome])} fill="currentColor" />}
        </>
      )}
    </svg>
  )
}
