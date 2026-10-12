import type { ReactNode } from 'react'

/** Every screen: 64px header with title + actions, then left-aligned content. */
export function Page({
  title,
  actions,
  children,
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-hairline px-4 py-3 md:px-8">
        <h1 className="text-page-title text-ink line-clamp-2">{title}</h1>
        {/* actions wrap under a title that needs the whole row */}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      <div className="max-w-300 px-4 py-6 md:px-8 md:py-8">{children}</div>
    </>
  )
}
