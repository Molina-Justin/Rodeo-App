import { Dialog as DialogPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const Sheet = DialogPrimitive.Root
export const SheetClose = DialogPrimitive.Close

/** A dialog docked to the right edge, floating like the frame, for work too long for a centred dialog. */
export function SheetContent({ className, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full flex-col overflow-hidden bg-frame shadow-pop outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in sm:max-w-xl sm:border-l sm:border-hairline-strong md:inset-y-2 md:right-2 md:rounded-lg md:border',
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  )
}
