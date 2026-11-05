import { useState } from 'react'
import { api, type Schemas } from '../api/client'
import { useToast } from '../components/ui/use-toast'

const copied = (attempts: number) => `Copied ${attempts} attempt${attempts === 1 ? '' : 's'} for LLM`

/** Puts an export (`copy("problem=4")`) or Up next's plan request (`copyPlanRequest()`) on the clipboard. */
export function useCopyForLlm() {
  const toast = useToast()
  const [copying, setCopying] = useState(false)

  async function copyFrom<T extends { markdown: string }>(exported: Promise<T>, done: (result: T) => string) {
    setCopying(true)
    try {
      // hand the clipboard a promise, so Safari still counts the click while the export loads
      const markdown = exported.then((e) => new Blob([e.markdown], { type: 'text/plain' }))
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': markdown })])
      toast(done(await exported))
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

  // `loaded`: the export already on screen, so the copy is what the preview shows, without a second fetch
  const copy = (query: string, loaded?: Schemas['ExportOut']) =>
    copyFrom(loaded ? Promise.resolve(loaded) : api<Schemas['ExportOut']>(`/export?${query}`), (e) => copied(e.attempts))
  const copyPlanRequest = () =>
    copyFrom(
      api<Schemas['QueuePromptOut']>('/queue/prompt'),
      () => 'Copied. Paste it into any chat, fill in your goal, then paste the reply back here.',
    )

  return { copy, copyPlanRequest, copying }
}
