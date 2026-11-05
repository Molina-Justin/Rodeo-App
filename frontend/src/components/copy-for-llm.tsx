import type { Schemas } from '../api/client'
import { useCopyForLlm } from '../lib/copy-for-llm'
import { Button } from './ui/button'

/** Puts the export for `query` (e.g. "problem=4") on the clipboard. */
export function CopyForLlm({
  query,
  loaded,
  variant,
  disabled,
  className,
}: {
  query: string
  loaded?: Schemas['ExportOut']
  variant?: 'primary' | 'secondary'
  disabled?: boolean
  className?: string
}) {
  const { copy, copying } = useCopyForLlm()
  return (
    <Button variant={variant} onClick={() => copy(query, loaded)} disabled={disabled || copying} className={className}>
      Copy for LLM
    </Button>
  )
}
