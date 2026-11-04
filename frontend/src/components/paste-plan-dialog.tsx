import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api/client'
import { useSetQueue, type PlanPreview, type QueueProblem } from '../api/queue'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { DifficultyBars } from './ui/difficulty-tag'
import { Textarea } from './ui/textarea'
import { CopyIcon } from './ui/icons'
import { useToast } from './ui/use-toast'
import { useCopyForLlm } from '../lib/copy-for-llm'

// what Copy for LLM asks the chat for; shown so a reply can be checked by eye
const SAMPLE = `{
  "rodeo_plan": 1,
  "summary": "Graphs first: weakest.",
  "items": [
    {"slug": "number-of-islands",
     "id": 200, "why": "BFS basics"},
    {"slug": "course-schedule",
     "id": 207}
  ]
}`

const name = (p: QueueProblem) => (p.leetcode_id ? `${p.leetcode_id}. ${p.title}` : p.title)

/** What applying `after` does to `before`: places moved up (+) or down (−) among the problems in both. */
function changes(before: QueueProblem[], after: QueueProblem[]) {
  const was = new Set(before.map((p) => p.id))
  const stays = new Set(after.map((p) => p.id))
  const oldOrder = before.filter((p) => stays.has(p.id)).map((p) => p.id)
  const newOrder = after.filter((p) => was.has(p.id)).map((p) => p.id)
  const moved = new Map(newOrder.map((id, i) => [id, oldOrder.indexOf(id) - i]))
  return { was, moved, added: after.length - newOrder.length, removed: before.filter((p) => !stays.has(p.id)) }
}

/** Reads an LLM's reply, shows what it would change, and saves only the rows you keep. */
export function PastePlanDialog({
  open,
  onOpenChange,
  current,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  current: QueueProblem[]
}) {
  const [text, setText] = useState('')
  const [checked, setChecked] = useState<boolean[]>([])
  const setQueue = useSetQueue()
  const toast = useToast()
  const { copyPlanRequest, copying } = useCopyForLlm()
  const preview = useMutation({
    mutationFn: (reply: string) =>
      api<PlanPreview>('/queue/preview', { method: 'POST', body: JSON.stringify({ text: reply }) }),
    onSuccess: (plan) => setChecked(plan.rows.map((r) => r.checked)),
  })

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setText('')
      preview.reset()
    }
  }

  const plan = preview.data
  const chosen = plan?.rows.flatMap((r, i) => (checked[i] && r.problem ? [r.problem] : [])) ?? []
  const { was, moved, added, removed } = changes(current, chosen)
  const movedCount = [...moved.values()].filter(Boolean).length
  const leaving = current.length - (chosen.length - added)
  const tally = [
    added && `${added} added`,
    leaving && `${leaving} removed`,
    movedCount && `${movedCount} moved`,
  ].filter(Boolean)
  // rows the reply lists show their own change; only problems it left out are listed after them
  const listed = new Set(plan?.rows.flatMap((r) => (r.problem ? [r.problem.id] : [])))

  function apply() {
    const previous = current
    setQueue.mutate(chosen, {
      onSuccess: () => {
        close(false)
        toast('Up next updated', { label: 'Undo', onClick: () => setQueue.mutate(previous) })
      },
    })
  }

  function change(row: PlanPreview['rows'][number], keep: boolean) {
    if (!row.problem) return null
    if (!was.has(row.problem.id)) return keep ? '+ Added' : null
    if (!keep) return 'Removed'
    const by = moved.get(row.problem.id) ?? 0
    return by > 0 ? `↑${by}` : by < 0 ? `↓${-by}` : null
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Plan with LLM</DialogTitle>
          <DialogDescription>
            {plan
              ? tally.length
                ? tally.join(' · ')
                : 'Already in this order.'
              : "Copy your stats into any chat, add your goal, then paste its whole reply here. You'll see every change before anything is saved."}
          </DialogDescription>
        </DialogHeader>

        {plan ? (
          <>
            {(plan.summary || plan.warnings.length > 0) && (
              <div className="flex flex-col gap-1">
                {plan.summary && <p className="text-body text-ink-muted">{plan.summary}</p>}
                {plan.warnings.map((w) => (
                  <p key={w} className="text-caption text-ink-subtle">
                    {w}
                  </p>
                ))}
              </div>
            )}
            <ul className="-mx-5 max-h-[50vh] overflow-y-auto border-y border-hairline px-5">
              {plan.rows.map((row, i) => {
                const id = `plan-row-${i}`
                // a guess shows what the reply said; the note offers the match
                const guessed = row.problem && row.problem.slug !== row.given
                const label = change(row, checked[i])
                return (
                  <li key={id} className="flex items-start gap-3 border-b border-hairline py-2.5 last:border-b-0">
                    <input
                      id={id}
                      type="checkbox"
                      checked={checked[i] ?? false}
                      disabled={!row.problem}
                      onChange={(e) => setChecked((all) => all.with(i, e.target.checked))}
                      className="mt-0.5 size-4 shrink-0 accent-primary disabled:opacity-50"
                    />
                    <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex min-w-0 items-center gap-2">
                        {row.problem && !guessed && <DifficultyBars difficulty={row.problem.difficulty} />}
                        <span className={guessed || !row.problem ? 'truncate text-body text-ink-subtle' : 'truncate text-body text-ink'}>
                          {row.problem && !guessed ? name(row.problem) : row.given}
                        </span>
                        {row.known && <Badge>Known</Badge>}
                      </span>
                      {row.note && <span className="text-caption text-ink-muted">{row.note}</span>}
                      {row.why && <span className="text-caption text-ink-subtle">{row.why}</span>}
                    </label>
                    {label && <span className="shrink-0 pt-0.5 text-caption text-ink-subtle tabular-nums">{label}</span>}
                  </li>
                )
              })}
              {removed
                .filter((p) => !listed.has(p.id))
                .map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-hairline py-2.5 last:border-b-0">
                    <span className="size-4 shrink-0" />
                    <span className="flex-1 truncate text-body text-ink-tertiary line-through">{name(p)}</span>
                    <span className="shrink-0 text-caption text-ink-subtle">Removed</span>
                  </li>
                ))}
            </ul>
            <DialogFooter className="max-sm:flex-wrap">
              <Button variant="ghost" onClick={() => preview.reset()} className="mr-auto">
                Edit reply
              </Button>
              <Button onClick={() => close(false)}>Cancel</Button>
              <Button variant="primary" disabled={setQueue.isPending} onClick={apply}>
                Apply
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form
            className="contents"
            onSubmit={(e) => {
              e.preventDefault()
              preview.mutate(text)
            }}
          >
            <Textarea
              autoFocus
              aria-label="The chat's reply"
              aria-invalid={preview.isError || undefined}
              aria-describedby={preview.isError ? 'plan-error' : undefined}
              value={text}
              onChange={(e) => setText(e.target.value)}
              // a whole reply pasted into the empty box is read straight away
              onPaste={(e) => !text.trim() && preview.mutate(e.clipboardData.getData('text'))}
              rows={7}
              placeholder="Paste the reply here"
              className="font-mono text-mono"
            />
            {preview.isError && (
              <p id="plan-error" role="alert" className="-mt-2 text-caption text-hard">
                {preview.error.message}
              </p>
            )}
            <div className="grid gap-x-5 gap-y-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
              <pre
                aria-label="An example reply"
                className="overflow-x-auto rounded-md border border-hairline bg-surface-1 px-3 py-2.5 font-mono text-caption leading-relaxed text-ink-muted"
              >
                {SAMPLE}
              </pre>
              <div className="flex flex-col gap-2 text-caption text-ink-subtle">
                <p className="text-label text-ink">What Rodeo reads</p>
                <p>One JSON block with the whole new order, up to 30. Problems it leaves out come off Up next.</p>
                <p>Each problem by its LeetCode slug, with its number as a check.</p>
                <p>Text around the block and ``` fences are fine.</p>
              </div>
            </div>
            <DialogFooter className="max-sm:flex-wrap">
              <Button variant="outline" disabled={copying} onClick={copyPlanRequest} className="mr-auto">
                <CopyIcon />
                Copy for LLM
              </Button>
              <Button onClick={() => close(false)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={!text.trim() || preview.isPending}>
                Preview
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
