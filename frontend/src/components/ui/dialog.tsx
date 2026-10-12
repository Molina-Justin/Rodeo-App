import { Dialog as D } from 'radix-ui'
import type { ReactNode } from 'react'
import { Button } from './button'
import { CloseIcon } from './icons'

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <D.Content
          {...(!description && { 'aria-describedby': undefined })}
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-1/2 rounded-lg border border-hairline-strong bg-surface-2 p-5 light:bg-surface-3 shadow-pop data-[state=closed]:animate-dialog-out data-[state=open]:animate-dialog-in"
        >
          <div className="flex items-start justify-between gap-4">
            <D.Title className="text-section text-ink">{title}</D.Title>
            <D.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close" className="-mt-1 -mr-2">
                <CloseIcon />
              </Button>
            </D.Close>
          </div>
          {description && (
            <D.Description className="mt-1 text-body text-ink-subtle">{description}</D.Description>
          )}
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
