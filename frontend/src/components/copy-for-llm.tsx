import { useCopyForLlm } from '../lib/copy-for-llm'
import { Button } from './ui/button'

/** Puts the export for `query` (e.g. "problem=4") on the clipboard. */
export function CopyForLlm({
  query,
  variant,
  disabled,
  className,
}: {
  query: string
  variant?: 'primary' | 'secondary'
  disabled?: boolean
  className?: string
}) {
  const { copy, copying } = useCopyForLlm()
  return (
    <Button variant={variant} onClick={() => copy(query)} disabled={disabled || copying} className={className}>
      Copy for LLM
    </Button>
  )
}
