import type { Schemas } from '../api/client'

/** Score axis ticks at the rating thresholds. */
export const SCORE_TICKS = [0, 40, 65, 85, 100]

/** The rating a 0–100 score falls in: learning, practicing, solid or interview-ready between the ticks. */
export const ratingOf = (score: number) =>
  (['learning', 'practicing', 'solid', 'interview_ready'] as const)[SCORE_TICKS.slice(1, -1).filter((t) => score >= t).length]

/** Ratings in the port colours (tripped, slow, clean, then blue for ready); unstarted stays neutral. */
export const RATINGS: Record<Schemas['Rating'], { label: string; color: string }> = {
  unstarted: { label: 'Unstarted', color: 'var(--color-hairline-strong)' },
  learning: { label: 'Learning', color: 'var(--color-hard)' },
  practicing: { label: 'Practicing', color: 'var(--color-medium)' },
  solid: { label: 'Solid', color: 'var(--color-easy)' },
  interview_ready: { label: 'Interview-ready', color: 'var(--color-primary)' },
}
