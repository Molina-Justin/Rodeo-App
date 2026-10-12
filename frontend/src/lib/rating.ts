import type { Schemas } from '../api/client'

const ramp = (percent: number) => `color-mix(in srgb, var(--color-primary) ${percent}%, transparent)`

/** Score axis ticks at the rating thresholds. */
export const SCORE_TICKS = [0, 40, 65, 85, 100]

/** The rating a 0–100 score falls in: learning, practicing, solid or interview-ready between the ticks. */
export const ratingOf = (score: number) =>
  (['learning', 'practicing', 'solid', 'interview_ready'] as const)[SCORE_TICKS.slice(1, -1).filter((t) => score >= t).length]

/** DESIGN.md mastery ramp; unstarted stays neutral. */
export const RATINGS: Record<Schemas['Rating'], { label: string; color: string }> = {
  unstarted: { label: 'Unstarted', color: 'var(--color-hairline-strong)' },
  learning: { label: 'Learning', color: ramp(30) },
  practicing: { label: 'Practicing', color: ramp(50) },
  solid: { label: 'Solid', color: ramp(75) },
  interview_ready: { label: 'Interview-ready', color: ramp(100) },
}
