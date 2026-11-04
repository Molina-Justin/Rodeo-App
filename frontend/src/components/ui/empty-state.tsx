import type { ReactNode } from 'react'

/** One sentence saying what to do, plus the action that does it. */
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-6">
      <p className="max-w-[68ch] text-body text-ink-muted">{message}</p>
      {action}
    </div>
  )
}
