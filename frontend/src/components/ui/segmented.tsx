import type { Option } from './select'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'

/** One required choice from a few options, built on ToggleGroup; clicking the chosen one keeps it. */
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
    <ToggleGroup
      type="single"
      value={value ?? ''}
      onValueChange={(next) => next && onValueChange(next as T)}
      className={className}
      {...aria}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
