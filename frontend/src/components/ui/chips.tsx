import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import type { Option } from './select'

/** Any number of choices from a few, as pills; picked ones turn blue, like a segment. */
export function Chips<T extends string>({
  options,
  value,
  onValueChange,
  ...aria
}: {
  options: Option<T>[]
  value: T[]
  onValueChange: (value: T[]) => void
  id?: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="multiple"
      value={value}
      onValueChange={(next) => onValueChange(next as T[])}
      className="flex flex-wrap gap-1.5"
      {...aria}
    >
      {options.map((option) => (
        <ToggleGroupPrimitive.Item
          key={option.value}
          value={option.value}
          className="h-8 rounded-full border border-hairline px-3 text-button whitespace-nowrap text-ink-subtle transition-colors duration-120 ease-out hover:text-ink data-[state=on]:border-primary/40 data-[state=on]:bg-primary-tint data-[state=on]:text-primary max-md:h-10"
        >
          {option.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  )
}
