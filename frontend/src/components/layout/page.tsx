import type { ReactNode } from 'react'

/** Every screen: 56px header with title + actions, then left-aligned content. */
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
      <header className="flex min-h-14 items-center justify-between gap-4 border-b border-hairline px-4 py-2 md:px-8">
        <h1 className="text-page-title text-ink max-md:line-clamp-2 md:truncate">{title}</h1>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      <div className="max-w-300 px-4 py-6 md:px-8 md:py-8">{children}</div>
    </>
  )
}
