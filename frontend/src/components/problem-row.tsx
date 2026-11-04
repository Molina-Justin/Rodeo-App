import type { ReactNode } from 'react'
import type { Schemas } from '../api/client'
import { ProblemLink } from './problem-sheet'
import { SolveStatus } from './ui/solve-status'

/** A problem in a short list: its last result, number and title (the whole row opens it), a line under, then one action. */
export function ProblemRow({
  problemId,
  leetcodeId,
  title,
  outcome,
  meta,
  action,
}: {
  problemId: number
  leetcodeId: number | null
  title: string
  outcome: Schemas['Outcome'] | null
  meta: ReactNode
  action: ReactNode
}) {
  return (
    <li className="relative grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 py-3 transition-colors duration-120 ease-out">
      <span>{outcome && <SolveStatus outcome={outcome} />}</span>
      <span className="grid min-w-0">
        <ProblemLink problemId={problemId} className="truncate text-body text-ink after:absolute after:inset-0">
          {leetcodeId != null && <span className="mr-1.5 text-ink-subtle tabular-nums">{leetcodeId}</span>}
          {title}
        </ProblemLink>
        <span className="text-caption text-ink-subtle tabular-nums">{meta}</span>
      </span>
      {action}
    </li>
  )
}
