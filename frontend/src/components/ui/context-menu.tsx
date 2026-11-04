import { ContextMenu as MenuPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { menu, menuItem } from './styles'

// shadcn's ContextMenu, styled like DropdownMenu: a right-click (or long-press) opens it at the pointer

export function ContextMenu(props: ComponentProps<typeof MenuPrimitive.Root>) {
  return <MenuPrimitive.Root data-slot="context-menu" {...props} />
}

export function ContextMenuTrigger(props: ComponentProps<typeof MenuPrimitive.Trigger>) {
  return <MenuPrimitive.Trigger data-slot="context-menu-trigger" {...props} />
}

export function ContextMenuContent({ className, ...props }: ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        data-slot="context-menu-content"
        collisionPadding={8}
        className={cn(menu, 'max-h-(--radix-context-menu-content-available-height) overflow-y-auto', className)}
        {...props}
      />
    </MenuPrimitive.Portal>
  )
}

export function ContextMenuItem({ className, ...props }: ComponentProps<typeof MenuPrimitive.Item>) {
  // opened by a right-click or a long-press, so touch decides the taller rows, not the window's width
  return (
    <MenuPrimitive.Item
      data-slot="context-menu-item"
      className={cn(menuItem, 'max-md:h-7 pointer-coarse:h-10', className)}
      {...props}
    />
  )
}

export function ContextMenuSeparator({ className, ...props }: ComponentProps<typeof MenuPrimitive.Separator>) {
  return (
    <MenuPrimitive.Separator
      data-slot="context-menu-separator"
      className={cn('-mx-1 my-1 h-px bg-hairline', className)}
      {...props}
    />
  )
}
