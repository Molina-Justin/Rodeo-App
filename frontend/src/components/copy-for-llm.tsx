import { useState } from 'react'
import { api, type Schemas } from '../api/client'
import { Button } from './ui/button'
import { useToast } from './ui/use-toast'

const copied = (attempts: number) => `Copied ${attempts} attempt${attempts === 1 ? '' : 's'} for LLM`

/** Fetches the export for `query` (e.g. "problem=4") and puts the markdown on the clipboard. */
export function CopyForLlm({
  query,
  variant,
  disabled,
}: {
  query: string
  variant?: 'primary' | 'secondary'
  disabled?: boolean
}) {
  const toast = useToast()
  const [copying, setCopying] = useState(false)

  async function copy() {
    setCopying(true)
    const exported = api<Schemas['ExportOut']>(`/export?${query}`)
    try {
      // hand the clipboard a promise, so Safari still counts the click while the export loads
      const markdown = exported.then((e) => new Blob([e.markdown], { type: 'text/plain' }))
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': markdown })])
      toast(copied((await exported).attempts))
    } catch {
      const failed = await exported.then(
        () => null,
        (error: Error) => error,
      )
      toast(
        failed
          ? `Couldn't export: ${failed.message}`
          : "Couldn't copy to the clipboard. Allow clipboard access for this site, then try again.",
      )
    } finally {
      setCopying(false)
    }
  }

  return (
    <Button variant={variant} onClick={copy} disabled={disabled || copying}>
      Copy for LLM
    </Button>
  )
}
