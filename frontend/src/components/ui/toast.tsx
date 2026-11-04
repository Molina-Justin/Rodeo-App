import { Toast as T } from 'radix-ui'
import { useCallback, useState, type ReactNode } from 'react'
import { Button } from './button'
import { ToastContext, type ToastAction } from './use-toast'

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string; action?: ToastAction }[]>([])
  const toast = useCallback(
    (message: string, action?: ToastAction) => setToasts((current) => [...current, { id: nextId++, message, action }]),
    [],
  )

  return (
    <ToastContext value={toast}>
      <T.Provider duration={4000}>
        {children}
        {toasts.map(({ id, message, action }) => (
          <T.Root
            key={id}
            onOpenChange={(open) => !open && setToasts((current) => current.filter((t) => t.id !== id))}
            className="flex items-center gap-3 rounded-md border border-hairline-strong bg-surface-3 px-3 py-2.5 text-body text-ink shadow-pop data-[state=open]:animate-toast-in"
          >
            <T.Description className="flex-1">{message}</T.Description>
            {action && (
              <T.Action altText={action.label} asChild>
                <Button variant="ghost" onClick={action.onClick} className="-my-1.5 -mr-1.5 text-ink">
                  {action.label}
                </Button>
              </T.Action>
            )}
          </T.Root>
        ))}
        <T.Viewport className="fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none" />
      </T.Provider>
    </ToastContext>
  )
}
