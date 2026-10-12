import { DropdownMenu as M } from 'radix-ui'
import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { CheckIcon, ChevronDownIcon } from './icons'
import type { Option } from './select'
import { control, menu, menuItem } from './styles'

export type MenuOption = Option & { icon?: ReactNode }

export type MenuSection = {
  label?: string
  options: MenuOption[]
  selected: string[]
  onSelect: (value: string) => void
  /** checkboxes instead of a single choice */
  multiple?: boolean
}

// toggling an option keeps the menu open so several can be set in one go
const keepOpen = (event: Event) => event.preventDefault()

/** Toolbar button opening a menu of single- or multi-select sections. */
export function MenuButton({
  icon,
  label,
  count,
  badge,
  sections,
  onClear,
  align = 'end',
  className,
}: {
  icon: ReactNode
  label: string
  /** active selections, boxed in the accent */
  count?: number
  badge?: ReactNode
  sections: MenuSection[]
  onClear?: () => void
  /** menu edge that lines up with the button */
  align?: 'start' | 'end'
  className?: string
}) {
  const separator = <M.Separator className="-mx-1 my-1 h-px bg-hairline" />
  return (
    <M.Root>
      <M.Trigger className={cx(control, 'flex h-8 min-w-0 items-center gap-2 px-2.5 whitespace-nowrap max-md:h-10 max-md:justify-center', className)}>
        <span className="text-ink-subtle">{icon}</span>
        {label}
        {!!count && (
          <span className="shrink-0 rounded-sm bg-primary/25 px-1.5 text-caption text-primary-hover tabular-nums">{count}</span>
        )}
        {badge && <span className="min-w-0 truncate text-ink-subtle">{badge}</span>}
        {/* no room for the chevron on phones, where three buttons share a row */}
        <span className="ml-auto text-ink-subtle max-md:hidden">
          <ChevronDownIcon />
        </span>
      </M.Trigger>
      <M.Portal>
        <M.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          className={cx(menu, 'max-h-(--radix-dropdown-menu-content-available-height) w-60 overflow-y-auto')}
        >
          {sections.map((section, i) => {
            const items = section.options.map((option) => {
              const content = (
                <>
                  <span className="flex items-center gap-2">
                    {option.icon && <span className="flex text-ink-subtle">{option.icon}</span>}
                    {option.label}
                  </span>
                  <M.ItemIndicator className="text-ink-subtle">
                    <CheckIcon />
                  </M.ItemIndicator>
                </>
              )
              return section.multiple ? (
                <M.CheckboxItem
                  key={option.value}
                  checked={section.selected.includes(option.value)}
                  onCheckedChange={() => section.onSelect(option.value)}
                  onSelect={keepOpen}
                  className={menuItem}
                >
                  {content}
                </M.CheckboxItem>
              ) : (
                <M.RadioItem key={option.value} value={option.value} onSelect={keepOpen} className={menuItem}>
                  {content}
                </M.RadioItem>
              )
            })
            return (
              <M.Group key={i}>
                {i > 0 && separator}
                {section.label && <M.Label className="px-2 py-1 text-caption text-ink-subtle">{section.label}</M.Label>}
                {section.multiple ? (
                  items
                ) : (
                  <M.RadioGroup value={section.selected[0]} onValueChange={section.onSelect}>
                    {items}
                  </M.RadioGroup>
                )}
              </M.Group>
            )
          })}
          {onClear && (
            <>
              {separator}
              <M.Item onSelect={onClear} className={menuItem}>
                Clear all
              </M.Item>
            </>
          )}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}
