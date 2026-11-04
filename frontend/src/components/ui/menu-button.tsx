import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuItemIndicator,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu'
import { CheckIcon, ChevronDownIcon } from './icons'
import type { Option } from './select'
import { control } from './styles'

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
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(control, 'flex h-8 min-w-0 items-center gap-2 px-2.5 whitespace-nowrap max-md:h-10 max-md:justify-center', className)}
      >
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
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        {sections.map((section, i) => {
          const items = section.options.map((option) => {
            const content = (
              <>
                <span className="flex items-center gap-2">
                  {option.icon && <span className="flex text-ink-subtle">{option.icon}</span>}
                  {option.label}
                </span>
                <DropdownMenuItemIndicator className="text-ink-subtle">
                  <CheckIcon />
                </DropdownMenuItemIndicator>
              </>
            )
            return section.multiple ? (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={section.selected.includes(option.value)}
                onCheckedChange={() => section.onSelect(option.value)}
                onSelect={keepOpen}
              >
                {content}
              </DropdownMenuCheckboxItem>
            ) : (
              <DropdownMenuRadioItem key={option.value} value={option.value} onSelect={keepOpen}>
                {content}
              </DropdownMenuRadioItem>
            )
          })
          return (
            <DropdownMenuGroup key={i}>
              {i > 0 && <DropdownMenuSeparator />}
              {section.label && <DropdownMenuLabel>{section.label}</DropdownMenuLabel>}
              {section.multiple ? (
                items
              ) : (
                <DropdownMenuRadioGroup value={section.selected[0]} onValueChange={section.onSelect}>
                  {items}
                </DropdownMenuRadioGroup>
              )}
            </DropdownMenuGroup>
          )
        })}
        {onClear && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onClear}>Clear all</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
