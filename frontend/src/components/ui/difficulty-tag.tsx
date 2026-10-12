import type { Schemas } from '../../api/client'
import { cx } from '../../lib/cx'
import { DIFFICULTY_LABEL } from '../../lib/difficulty'

const dot = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }

export function DifficultyDot({ difficulty }: { difficulty: Schemas['Difficulty'] }) {
  return <span aria-hidden className={cx('size-1.5 rounded-full', dot[difficulty])} />
}

export function DifficultyTag({ difficulty }: { difficulty: Schemas['Difficulty'] }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
      <DifficultyDot difficulty={difficulty} />
      {DIFFICULTY_LABEL[difficulty]}
    </span>
  )
}
