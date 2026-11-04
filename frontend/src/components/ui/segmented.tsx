import { RadioGroup } from 'radix-ui'
import { cx } from '../../lib/cx'
import type { Option } from './select'

/** Single choice from a few options; selection is a surface lift, not blue. */
export function Segmented<T extends string>({
  options,
  value,
  onValueChange,
  className,
  ...aria
}: {
  options: Option<T>[]
  value?: T
  onValueChange: (value: T) => void
  className?: string
  id?: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  'aria-label'?: string
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      orientation="horizontal"
      className={cx(
        'flex h-8 gap-0.5 rounded-md border border-hairline bg-surface-1 p-0.5 aria-invalid:border-hard max-md:h-10',
        className,
      )}
      {...aria}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="flex-1 rounded-sm px-3 text-button whitespace-nowrap text-ink-subtle transition-colors duration-120 ease-out hover:text-ink focus-visible:outline-offset-0 data-[state=checked]:bg-surface-3 data-[state=checked]:text-ink"
        >
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
