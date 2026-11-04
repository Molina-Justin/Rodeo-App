import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { useStartAttempt } from '../api/attempts'
import { useQueue, useSetQueue, type QueueProblem } from '../api/queue'
import { cn } from '../lib/utils'
import { Button } from './ui/button'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from './ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { DoNextIcon, ExternalIcon, MoreIcon, PlayIcon, QueueAddIcon, QueueRemoveIcon } from './ui/icons'
import { useToast } from './ui/use-toast'

// hidden until its row is hovered or focused, except on touch screens, which can't hover
export const onHover =
  'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100'

// the same items in either menu
type Kit = {
  Item: typeof ContextMenuItem | typeof DropdownMenuItem
  Separator: typeof ContextMenuSeparator | typeof DropdownMenuSeparator
}
const CONTEXT: Kit = { Item: ContextMenuItem, Separator: ContextMenuSeparator }
const DROPDOWN: Kit = { Item: DropdownMenuItem, Separator: DropdownMenuSeparator }

/** What you can do with a problem from a list: start it, queue it, open it on LeetCode. */
function Items({ problem: p, kit: K }: { problem: QueueProblem; kit: Kit }) {
  const queue = useQueue()
  const setQueue = useSetQueue()
  const startAttempt = useStartAttempt()
  const toast = useToast()
  const navigate = useNavigate()
  const list = queue.data ?? []
  const at = list.findIndex((q) => q.id === p.id)
  const others = list.filter((q) => q.id !== p.id)

  function save(next: QueueProblem[], message: string) {
    const previous = list
    setQueue.mutate(next, {
      onSuccess: () =>
        toast(
          message,
          at < 0
            ? { label: 'View', onClick: () => navigate('/queue') }
            : { label: 'Undo', onClick: () => setQueue.mutate(previous) },
        ),
    })
  }

  return (
    <>
      <K.Item onSelect={() => startAttempt.start(p)} className="justify-start">
        <PlayIcon />
        Start attempt
      </K.Item>
      <K.Separator />
      {at !== 0 && (
        <K.Item
          disabled={!queue.data}
          onSelect={() => save([p, ...others], `${p.title} is next`)}
          className="justify-start"
        >
          <DoNextIcon />
          Do next
        </K.Item>
      )}
      {at < 0 ? (
        <K.Item
          disabled={!queue.data}
          onSelect={() => save([...list, p], `Added to Up next · #${list.length + 1}`)}
          className="justify-start"
        >
          <QueueAddIcon />
          Add to Up next
        </K.Item>
      ) : (
        <K.Item onSelect={() => save(others, 'Removed from Up next')} className="justify-start">
          <QueueRemoveIcon />
          Remove from Up next
          <span className="ml-auto text-caption text-ink-tertiary">#{at + 1}</span>
        </K.Item>
      )}
      {p.url && (
        <>
          <K.Separator />
          <K.Item onSelect={() => window.open(p.url, '_blank', 'noopener')} className="justify-start">
            <ExternalIcon />
            Open in LeetCode
          </K.Item>
        </>
      )}
    </>
  )
}

/** Right-click a problem's row (long-press on touch) for its actions. */
export function ProblemContextMenu({ problem, children }: { problem: QueueProblem; children: ReactElement }) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <Items problem={problem} kit={CONTEXT} />
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** The same actions behind a ⋯ that shows when the row is hovered or focused. */
export function ProblemMenuButton({ problem }: { problem: QueueProblem }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`More for ${problem.title}`} className={cn('relative z-1', onHover)}>
          <MoreIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <Items problem={problem} kit={DROPDOWN} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
