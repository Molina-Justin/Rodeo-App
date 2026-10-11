import { Toast as T } from 'radix-ui'
import { useCallback, useState, type ReactNode } from 'react'
import { ToastContext } from './use-toast'

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([])
  const toast = useCallback(
    (message: string) => setToasts((current) => [...current, { id: nextId++, message }]),
    [],
  )

  return (
    <ToastContext value={toast}>
      <T.Provider duration={4000}>
        {children}
        {toasts.map(({ id, message }) => (
          <T.Root
            key={id}
            onOpenChange={(open) => !open && setToasts((current) => current.filter((t) => t.id !== id))}
            className="rounded-md border border-hairline-strong bg-surface-3 px-3 py-2.5 text-body text-ink shadow-pop data-[state=open]:animate-toast-in"
          >
            <T.Description>{message}</T.Description>
          </T.Root>
        ))}
        <T.Viewport className="fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none" />
      </T.Provider>
    </ToastContext>
  )
}
