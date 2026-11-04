import type { ReactNode } from 'react'

/** One sentence saying what to do, plus the action that does it, in a quiet dashed well. */
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-hairline-strong px-6 py-12 text-center">
      <p className="max-w-[52ch] text-body text-ink-subtle">{message}</p>
      {action}
    </div>
  )
}
