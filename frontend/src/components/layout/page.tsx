import type { ReactNode } from 'react'
import { GlobalActions, NavToggle } from './chrome'

/** Every screen: one title row (navigation, title, this page's actions, then the app's), then full-width content. */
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
      {/* the hairline is an inset shadow: a border would leave an odd inner height and put the controls on half pixels */}
      <header className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 shadow-[inset_0_-1px_0_var(--color-hairline)] md:px-6">
        <div className="flex min-w-0 items-center gap-2 max-md:flex-1">
          <NavToggle />
          <h1 className="line-clamp-2 font-display text-page-title text-ink">{title}</h1>
        </div>
        {/* desktop: page actions, a hairline, then the app's; phones: app's beside the title, page actions below */}
        {actions && (
          <>
            <div className="flex flex-wrap items-center gap-2 max-md:order-last max-md:w-full md:ml-auto md:justify-end">
              {actions}
            </div>
            <span aria-hidden className="h-5 w-px bg-hairline max-md:hidden" />
          </>
        )}
        <div className={actions ? undefined : 'ml-auto'}>
          <GlobalActions />
        </div>
      </header>
      <div className="px-4 py-6 md:px-8 md:py-8">{children}</div>
    </>
  )
}
