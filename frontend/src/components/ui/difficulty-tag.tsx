import type { Schemas } from '../../api/client'
import { cn } from '@/lib/utils'
import { DIFFICULTY_LABEL } from '../../lib/difficulty'

const fill = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }
const level = { easy: 1, medium: 2, hard: 3 }
const heights = ['h-1', 'h-1.75', 'h-2.5']

/** Signal bars: one for easy, two for medium, three for hard. */
export function DifficultyBars({ difficulty }: { difficulty: Schemas['Difficulty'] }) {
  return (
    <span aria-hidden className="inline-flex h-2.5 shrink-0 items-end gap-0.5">
      {heights.map((height, i) => (
        <span
          key={height}
          className={cn('w-0.75 rounded-[1px]', height, i < level[difficulty] ? fill[difficulty] : 'bg-hairline-strong')}
        />
      ))}
    </span>
  )
}

export function DifficultyTag({ difficulty }: { difficulty: Schemas['Difficulty'] }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
      <DifficultyBars difficulty={difficulty} />
      {DIFFICULTY_LABEL[difficulty]}
    </span>
  )
}
