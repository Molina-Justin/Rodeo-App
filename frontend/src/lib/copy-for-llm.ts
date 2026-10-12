import { useState } from 'react'
import { api, type Schemas } from '../api/client'
import { useToast } from '../components/ui/use-toast'

const copied = (attempts: number) => `Copied ${attempts} attempt${attempts === 1 ? '' : 's'} for LLM`

/** Fetches the export for a query (e.g. "problem=4") and puts the markdown on the clipboard. */
export function useCopyForLlm() {
  const toast = useToast()
  const [copying, setCopying] = useState(false)

  async function copy(query: string) {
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

  return { copy, copying }
}
