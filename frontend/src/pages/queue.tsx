import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { type ReactNode, useState } from 'react'
import { useStartAttempt } from '../api/attempts'
import type { Schemas } from '../api/client'
import { useQueue, useSetQueue, type QueueProblem } from '../api/queue'
import { useStats } from '../api/stats'
import { Page } from '../components/layout/page'
import { PastePlanDialog } from '../components/paste-plan-dialog'
import { onHover, ProblemContextMenu } from '../components/problem-actions'
import { ProblemRow } from '../components/problem-row'
import { ProblemLink } from '../components/problem-sheet'
import { Button } from '../components/ui/button'
import { DifficultyTag } from '../components/ui/difficulty-tag'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../components/ui/dropdown-menu'
import { EmptyState } from '../components/ui/empty-state'
import { Node } from '../components/ui/node'
import {
  DoNextIcon,
  GripIcon,
  ListOrderedIcon,
  MoreIcon,
  PlayIcon,
  QueueRemoveIcon,
} from '../components/ui/icons'
import { SolveStatus } from '../components/ui/solve-status'
import { Table, TableBody, TableCell, TableRow } from '../components/ui/table'
import { useToast } from '../components/ui/use-toast'
import { labelOf, OUTCOMES } from '../lib/answers'
import { formatDate, formatDue } from '../lib/time'
import { cn } from '../lib/utils'

const NEXT = 'next' // the Next panel takes drops: whatever lands on it is done next
const INSTRUCTIONS = 'To move a problem, press Space on its handle. Arrow keys move it, Space drops it, Escape cancels.'

type DueItem = Schemas['DueItem']

/** What to solve now: reviews due, then your queue in your order or an LLM's (docs/PLAN.md "Up next"). */
export default function QueuePage() {
  const queue = useQueue()
  const setQueue = useSetQueue()
  const stats = useStats()
  const startAttempt = useStartAttempt()
  const toast = useToast()
  const [planning, setPlanning] = useState(false)
  const problems = queue.data ?? []
  const queued = new Set(problems.map((p) => p.id))
  const due = new Map((stats.data?.review.items ?? []).map((r) => [r.problem_id, r]))
  // a review you queued yourself keeps its place in the queue, marked due there
  const reviews = [...due.values()].filter((r) => !queued.has(r.problem_id))
  // what's next: reviews due, then your queue
  const lead = reviews.length ? 'review' : problems.length ? 'queue' : null
  const first = lead === 'queue' ? 1 : 0 // the queue index of the first row under Next
  const after = problems.slice(first)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // a press, not a swipe, picks a row up, so the page still scrolls under a thumb
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const at = (id: UniqueIdentifier) => (id === NEXT ? 0 : problems.findIndex((p) => p.id === id))
  const name = (id: UniqueIdentifier) => problems[at(id)]?.title
  const of = (index: number) => `${index + 1} of ${problems.length}`
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}, ${of(at(active.id))}.`,
    onDragOver: ({ over }) =>
      over ? (over.id === NEXT ? 'Over Next. Drop to do it next.' : `Moved to ${of(at(over.id))}.`) : undefined,
    onDragEnd: ({ active, over }) => `Dropped ${name(active.id)}${over ? ` at ${of(at(over.id))}` : ''}.`,
    onDragCancel: ({ active }) => `Cancelled. ${name(active.id)} stays at ${of(at(active.id))}.`,
  }

  function move(from: number, to: number) {
    if (from !== to) setQueue.mutate(arrayMove(problems, from, to))
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (over) move(at(active.id), at(over.id))
  }

  function remove(index: number) {
    const previous = problems
    const following = problems[index + 1] ?? problems[index - 1]
    setQueue.mutate(
      problems.filter((_, i) => i !== index),
      { onSuccess: () => toast(`Removed ${previous[index].title}`, { label: 'Undo', onClick: () => setQueue.mutate(previous) }) },
    )
    // the row and its menu are gone, so focus moves to its neighbour (or the new Next) instead of the page
    setTimeout(() =>
      (
        document.querySelector<HTMLElement>(`[data-grip="${following?.id}"]`) ??
        document.querySelector<HTMLElement>('[data-start]')
      )?.focus(),
    )
  }

  const error = queue.error ?? stats.error
  const redo = (r: DueItem, primary?: boolean) => (
    <Button
      variant={primary ? 'primary' : undefined}
      data-start={primary || undefined}
      title="Solve it again from memory (opens LeetCode)"
      disabled={startAttempt.isPending}
      onClick={() => startAttempt.start({ id: r.problem_id, url: r.url })}
      className={primary ? 'max-sm:flex-1' : 'relative'}
    >
      {primary && <PlayIcon />}
      Redo
    </Button>
  )

  return (
    <Page
      title="Up next"
      actions={
        <Button variant="outline" onClick={() => setPlanning(true)}>
          <ListOrderedIcon />
          Plan with LLM
        </Button>
      }
    >
      {error ? (
        <EmptyState
          message={`Couldn't load Up next: ${error.message}`}
          action={<Button onClick={() => (queue.refetch(), stats.refetch())}>Try again</Button>}
        />
      ) : !queue.data || !stats.data ? (
        <Loading />
      ) : !lead ? (
        <EmptyState
          message="Nothing due and nothing lined up. Plan with an LLM, or add problems from their sheet."
          action={
            <Button onClick={() => setPlanning(true)}>
              <ListOrderedIcon />
              Plan with LLM
            </Button>
          }
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
        >
          <div className="space-y-6">
            <Node
              title="Next"
              live
              aside={lead === 'review' || due.has(problems[0]?.id) ? 'Due for review' : undefined}
            >
              {lead === 'review' ? (
                <NextPanel
                  problemId={reviews[0].problem_id}
                  leetcodeId={reviews[0].leetcode_id}
                  title={reviews[0].title}
                  facts={
                    <>
                      <DifficultyTag difficulty={reviews[0].difficulty} />
                      <span>{formatDue(reviews[0])}</span>
                      {reviews[0].outcome && <Result outcome={reviews[0].outcome} />}
                    </>
                  }
                  actions={redo(reviews[0], true)}
                />
              ) : (
                <NextPanel
                  droppable
                  problemId={problems[0].id}
                  leetcodeId={problems[0].leetcode_id}
                  title={problems[0].title}
                  facts={<Facts problem={problems[0]} due={due.get(problems[0].id)} />}
                  actions={
                    <>
                      <RowMenu title={problems[0].title} onRemove={() => remove(0)} />
                      <Button
                        variant="primary"
                        data-start
                        disabled={startAttempt.isPending}
                        onClick={() => startAttempt.start(problems[0])}
                        className="max-sm:flex-1"
                      >
                        <PlayIcon />
                        Start attempt
                      </Button>
                    </>
                  }
                />
              )}
            </Node>
            {reviews.length > 1 && (
              <Node title="Due for review" order={1} bodyClassName="px-5 py-1">
                <ul className="divide-y divide-hairline">
                  {reviews.slice(1).map((r) => (
                    <ProblemRow
                      key={r.problem_id}
                      problemId={r.problem_id}
                      leetcodeId={r.leetcode_id}
                      title={r.title}
                      outcome={r.outcome}
                      meta={formatDue(r)}
                      action={redo(r)}
                    />
                  ))}
                </ul>
              </Node>
            )}
            {after.length > 0 && (
              <Node
                title="After that"
                order={2}
                aside={<span className="pr-1 text-caption text-ink-tertiary pointer-coarse:hidden">Drag to reorder</span>}
                bodyClassName="overflow-hidden"
              >
                <SortableContext items={after.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                  <Table className="[&_tbody>tr:last-child>td]:border-b-0">
                    <TableBody>
                      {after.map((problem, i) => (
                        <QueueRow
                          key={problem.id}
                          problem={problem}
                          position={first + i + 1}
                          due={due.get(problem.id)}
                          onDoNext={first + i > 0 ? () => move(first + i, 0) : undefined}
                          onRemove={() => remove(first + i)}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </SortableContext>
              </Node>
            )}
          </div>
        </DndContext>
      )}
      <PastePlanDialog open={planning} onOpenChange={setPlanning} current={problems} />
    </Page>
  )
}

function RowMenu({ title, onDoNext, onRemove, className }: { title: string; onDoNext?: () => void; onRemove: () => void; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`More for ${title}`} className={cn('relative z-1', className)}>
          <MoreIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {onDoNext && (
          <DropdownMenuItem onSelect={onDoNext} className="justify-start">
            <DoNextIcon />
            Do next
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onRemove} className="justify-start">
          <QueueRemoveIcon />
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Result({ outcome, at }: { outcome: Schemas['Outcome']; at?: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <SolveStatus outcome={outcome} />
      {labelOf(OUTCOMES, outcome)}
      {at && `, ${formatDate(at)}`}
    </span>
  )
}

function Facts({ problem: p, due }: { problem: QueueProblem; due?: DueItem }) {
  return (
    <>
      <DifficultyTag difficulty={p.difficulty} />
      {due && <span>{formatDue(due)}</span>}
      {p.categories[0] && <span>{p.categories[0].name}</span>}
      {p.paid_only && <span>Premium</span>}
      {p.best_outcome ? <Result outcome={p.best_outcome} at={p.last_attempt_at} /> : <span>Not tried yet</span>}
    </>
  )
}

/** The one problem to do now, featured with its action; when it leads your queue, drop a row on it to do that one next. */
function NextPanel({
  problemId,
  leetcodeId,
  title,
  facts,
  actions,
  droppable = false,
}: {
  problemId: number
  leetcodeId: number | null
  title: string
  facts: ReactNode
  actions: ReactNode
  droppable?: boolean
}) {
  const { setNodeRef, isOver } = useDroppable({ id: NEXT, disabled: !droppable })
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-wrap items-center gap-x-6 gap-y-4 rounded-lg p-5 transition-colors duration-120',
        isOver && 'border-primary/40 bg-primary-tint',
      )}
    >
      <div className="min-w-0 flex-1 basis-60">
        <ProblemLink
          problemId={problemId}
          className="text-section text-ink decoration-hairline-strong underline-offset-4 hover:underline"
        >
          {leetcodeId && <span className="text-ink-subtle">{leetcodeId}. </span>}
          {title}
        </ProblemLink>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption text-ink-subtle">{facts}</div>
      </div>
      {isOver ? (
        <span className="text-label text-primary">Drop to do it next</span>
      ) : (
        <div className="flex items-center gap-1 max-sm:w-full">{actions}</div>
      )}
    </div>
  )
}

function QueueRow({
  problem: p,
  position,
  due,
  onDoNext,
  onRemove,
}: {
  problem: QueueProblem
  position: number
  due?: DueItem
  onDoNext?: () => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: p.id,
  })
  return (
    <ProblemContextMenu problem={p}>
      <TableRow
        interactive
        ref={setNodeRef}
        // rows only move up and down
        style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
        className={cn('group', isDragging && 'z-20 bg-surface-2 shadow-pop')}
      >
        <TableCell className="w-14 pr-0 pl-6 max-md:w-16">
          {/* the position, turning into a drag handle on hover or focus */}
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            data-grip={p.id}
            aria-label={`Move ${p.title}, ${position} in Up next`}
            className="group/grip relative z-1 flex size-8 cursor-grab items-center justify-center rounded-md text-label text-ink-tertiary tabular-nums transition-colors duration-120 hover:bg-surface-2 hover:text-ink-subtle active:cursor-grabbing max-md:size-10"
          >
            <span className={isDragging ? 'hidden' : 'group-hover:hidden group-focus-visible/grip:hidden pointer-coarse:hidden'}>
              {position}
            </span>
            <GripIcon className={isDragging ? undefined : 'hidden group-hover:block group-focus-visible/grip:block pointer-coarse:block'} />
          </button>
        </TableCell>
        <TableCell className="md:w-full md:max-w-0 md:truncate">
          <ProblemLink problemId={p.id} className="text-ink after:absolute after:inset-0">
            {p.leetcode_id && <span className="text-ink-subtle">{p.leetcode_id}. </span>}
            {p.title}
          </ProblemLink>
          {p.paid_only && <span className="ml-2 text-caption text-ink-tertiary">Premium</span>}
          {due && <span className="ml-2 text-caption text-ink-tertiary">{formatDue(due)}</span>}
        </TableCell>
        <TableCell className="w-8 px-0">{p.best_outcome && <SolveStatus outcome={p.best_outcome} />}</TableCell>
        <TableCell className="w-28 max-md:hidden">
          <DifficultyTag difficulty={p.difficulty} />
        </TableCell>
        <TableCell className="w-48 max-w-48 truncate text-ink-subtle max-lg:hidden">{p.categories[0]?.name}</TableCell>
        <TableCell className="w-14 pr-6 pl-0 text-right">
          <RowMenu title={p.title} onDoNext={onDoNext} onRemove={onRemove} className={onHover} />
        </TableCell>
      </TableRow>
    </ProblemContextMenu>
  )
}

function Loading() {
  return (
    <div aria-hidden className="space-y-12">
      <div className="node h-36" />
      <div className="space-y-6">
        {[0, 1, 2].map((i) => (
          <span key={i} className="block h-2.5 w-2/5 max-w-72 rounded-xs bg-surface-2" />
        ))}
      </div>
    </div>
  )
}
