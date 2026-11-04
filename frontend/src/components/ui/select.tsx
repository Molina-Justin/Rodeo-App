import { Select as S } from 'radix-ui'
import { cx } from '../../lib/cx'
import { CheckIcon, ChevronDownIcon } from './icons'
import { control, menu, menuItem } from './styles'

export type Option<T extends string = string> = { value: T; label: string }

export function Select<T extends string>({
  options,
  value,
  onValueChange,
  placeholder,
  disabled,
  className,
  ...aria
}: {
  options: Option<T>[]
  value?: T
  onValueChange: (value: T) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  'aria-label'?: string
}) {
  return (
    <S.Root value={value} onValueChange={(v) => onValueChange(v as T)} disabled={disabled}>
      <S.Trigger
        className={cx(
          control,
          'flex h-8 items-center justify-between gap-2 px-2.5 text-left whitespace-nowrap data-placeholder:text-ink-tertiary max-md:h-10',
          className,
        )}
        {...aria}
      >
        <span className="min-w-0 truncate">
          <S.Value placeholder={placeholder} />
        </span>
        <S.Icon className="text-ink-subtle">
          <ChevronDownIcon />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={4}
          className={cx(menu, 'max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden')}
        >
          <S.Viewport>
            {options.map((option) => (
              <S.Item
                key={option.value}
                value={option.value}
                className={menuItem}
              >
                <S.ItemText>{option.label}</S.ItemText>
                <S.ItemIndicator className="text-ink-subtle">
                  <CheckIcon />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  )
}
