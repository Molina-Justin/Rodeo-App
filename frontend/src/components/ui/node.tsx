import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A node: its label row (port dot, title, a caption or control on the right) above an inset body.
 *  `port` colours the dot by state (a CSS colour: clean, slow, tripped); `live` marks the one thing to do now, in blue;
 *  `order` staggers its rise on page load. */
export function Node({
  title,
  aside,
  live,
  port,
  order = 0,
  className,
  bodyClassName,
  children,
}: {
  title: ReactNode
  aside?: ReactNode
  live?: boolean
  port?: string
  order?: number
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <section className={cn('node', live && 'node-live', className)} style={{ '--i': order } as CSSProperties}>
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 pr-2 pl-3">
        <h2 className="flex items-center gap-2.5 text-body text-ink">
          <span
            aria-hidden
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              live ? 'bg-primary shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_25%,transparent)]' : 'bg-ink',
            )}
            style={live || !port ? undefined : { background: port }}
          />
          {title}
        </h2>
        {typeof aside === 'string' ? <span className="text-caption text-ink-subtle">{aside}</span> : aside}
      </div>
      <div className={cn('node-body flex flex-1 flex-col', bodyClassName)}>{children}</div>
    </section>
  )
}
