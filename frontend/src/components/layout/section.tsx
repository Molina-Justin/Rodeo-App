import type { ReactNode } from 'react'

/** A titled block on a page: heading behind a port dot like a node's label, optional action on the right, then content.
 *  Pages space sections 48px apart. */
export function Section({
  title,
  action,
  className,
  children,
}: {
  title: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={className}>
      <div className="mb-4 flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="flex items-center gap-2.5 text-section text-ink">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ink" />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
