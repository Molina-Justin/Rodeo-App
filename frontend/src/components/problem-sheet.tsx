import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ComponentProps } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useCurrentAttempt, useStartAttempt, type Attempt } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { queueKey, useQueue, useSetQueue } from '../api/queue'
import { AttemptForm, type AttemptValues } from './attempt-form'
import { AudioPlayer } from './audio-player'
import { CopyForLlm } from './copy-for-llm'
import { CodeEditor } from './editors/code-editor'
import { LANGUAGES } from './editors/languages'
import { NotesView } from './editors/notes-editor'
import { useChrome } from './layout/chrome-context'
import { Section } from './layout/section'
import { RecordToggle } from './record-toggle'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Badge } from './ui/badge'
import { DifficultyBars } from './ui/difficulty-tag'
import { EmptyState } from './ui/empty-state'
import {
  BackIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  DeleteIcon,
  EditIcon,
  ExternalIcon,
  QueueAddIcon,
  QueuedIcon,
} from './ui/icons'
import { Panel } from './ui/panel'
import { Sheet, SheetClose, SheetContent } from './ui/sheet'
import { SolveStatus } from './ui/solve-status'
import { Tip } from './ui/tooltip'
import { useToast } from './ui/use-toast'
import { CONFIDENCES, OUTCOMES, TRIPS, labelOf } from '../lib/answers'
import { useCopyForLlm } from '../lib/copy-for-llm'
import { DIFFICULTY_LABEL } from '../lib/difficulty'
import { RATINGS, ratingOf } from '../lib/rating'
import { useMedia } from '../lib/media'
import { formatDate, formatDateTime, formatDuration } from '../lib/time'
import { cn } from '../lib/utils'

const PARAM = 'problem'

/** Opens a problem's sheet over the current page, keeping the page's own search params. */
export function ProblemLink({ problemId, ...props }: { problemId: number } & Omit<ComponentProps<typeof Link>, 'to'>) {
  const { search } = useLocation()
  const next = new URLSearchParams(search)
  next.set(PARAM, String(problemId))
  // marks the history entry, so closing can step back instead of stacking another one
  return <Link to={{ search: `?${next}` }} state={{ sheet: true }} {...props} />
}

/** Adds the problem to the end of Up next, or takes it out. */
function QueueToggle({ problem }: { problem: Schemas['ProblemOut'] }) {
  const queue = useQueue()
  const setQueue = useSetQueue()
  const list = queue.data ?? []
  const at = list.findIndex((q) => q.id === problem.id)
  return (
    <Tip label={at < 0 ? 'Add to Up next' : `In Up next · #${at + 1}`}>
      <Button
        variant="ghost"
        size="icon"
        aria-label="In Up next"
        aria-pressed={at >= 0}
        disabled={!queue.data}
        onClick={() => setQueue.mutate(at < 0 ? [...list, problem] : list.filter((q) => q.id !== problem.id))}
        className="aria-pressed:bg-surface-2 aria-pressed:text-ink"
      >
        {at < 0 ? <QueueAddIcon /> : <QueuedIcon className="text-primary" />}
      </Button>
    </Tip>
  )
}

/** A problem and its attempts, docked over whichever page linked to it (`?problem=ID`). */
export function ProblemSheet() {
  const [params, setParams] = useSearchParams()
  const id = Number(params.get(PARAM)) || null
  const navigate = useNavigate()
  const { state } = useLocation()

  function close() {
    if (state?.sheet) return navigate(-1)
    const next = new URLSearchParams(params)
    next.delete(PARAM)
    setParams(next, { replace: true })
  }

  return (
    <Sheet open={id !== null} onOpenChange={(open) => !open && close()}>
      {id !== null && (
        <SheetContent aria-describedby={undefined} className="sm:max-w-3xl lg:max-w-4xl">
          {/* key: another problem starts on its latest attempt with nothing being edited */}
          <ProblemView key={id} id={id} />
        </SheetContent>
      )}
    </Sheet>
  )
}

function ProblemView({ id }: { id: number }) {
  const problem = useQuery({
    queryKey: ['problems', 'detail', id],
    queryFn: () => api<Schemas['ProblemOut']>(`/problems/${id}`),
  })
  const attempts = useQuery({
    queryKey: ['problems', 'attempts', id],
    queryFn: () => api<Attempt[]>(`/problems/${id}/attempts`),
    // poll while a transcript is on its way
    refetchInterval: (query) =>
      query.state.data?.some((a) => a.recordings.some((r) => r.status === 'queued' || r.status === 'processing'))
        ? 4000
        : false,
  })
  const current = useCurrentAttempt().data
  const startAttempt = useStartAttempt()
  const { openAttempt } = useChrome()
  // one primary action per view: Save changes takes it while an attempt is being edited
  const [editingId, setEditingId] = useState<number | null>(null)
  const primary = editingId === null ? 'primary' : 'secondary'
  // wide screens always show an attempt beside the list; phones show the list until one is picked
  const wide = useMedia('(min-width: 768px)')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  // a phone's Back returns focus to the attempt it left
  const [returnId, setReturnId] = useState<number | null>(null)

  const close = (
    <SheetClose asChild>
      <Button variant="ghost" size="icon" aria-label="Close" className="-mr-2 shrink-0">
        <CloseIcon />
      </Button>
    </SheetClose>
  )

  if (problem.isPending)
    return (
      <header className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-4">
        <DialogTitle className="sr-only">Problem</DialogTitle>
        <span aria-hidden className="h-6 w-48 rounded-sm bg-surface-1" />
        {close}
      </header>
    )
  if (problem.isError) {
    const missing = problem.error.message === 'Problem not found'
    return (
      <>
        <header className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-4">
          <DialogTitle>Problem</DialogTitle>
          {close}
        </header>
        <div className="p-5">
          <EmptyState
            message={
              missing
                ? "This problem doesn't exist. It may have been removed from LeetCode."
                : `Couldn't load this problem: ${problem.error.message}`
            }
            action={missing ? undefined : <Button onClick={() => problem.refetch()}>Try again</Button>}
          />
        </div>
      </>
    )
  }

  const p = problem.data
  const runningHere = current?.problem.id === p.id
  const list = attempts.data ?? []
  const selected = list.find((a) => a.id === selectedId) ?? (wide ? list[0] : undefined)
  // retrieval practice: solve it from memory, then compare; topics would give the approach away
  const hiding = runningHere && list.length > 0

  function select(id: number) {
    setSelectedId(id)
    setEditingId(null)
  }

  const attemptView = selected && (
    <AttemptView
      // key: save and delete state belong to one attempt
      key={selected.id}
      attempt={selected}
      editing={editingId === selected.id}
      onEditingChange={(on) => setEditingId(on ? selected.id : null)}
    />
  )

  return (
    <>
      <header className="border-b border-hairline px-5 py-4">
        <div className="flex items-start gap-1">
          <DialogTitle className="min-w-0 flex-1 pr-2">
            {p.leetcode_id && <span className="mr-2 text-ink-subtle tabular-nums">#{p.leetcode_id}</span>}
            {p.title}
          </DialogTitle>
          {p.url && (
            <Tip label="Open in LeetCode">
              <Button asChild variant="ghost" size="icon" className="shrink-0">
                <a href={p.url} target="_blank" rel="noreferrer" aria-label="Open in LeetCode">
                  <ExternalIcon />
                </a>
              </Button>
            </Tip>
          )}
          {close}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-3">
          <Badge>
            <DifficultyBars difficulty={p.difficulty} />
            {DIFFICULTY_LABEL[p.difficulty]}
          </Badge>
          {!hiding &&
            p.categories.map((c) => (
              <Badge key={c.slug} asChild>
                <Link to={`/categories/${c.slug}`}>{c.name}</Link>
              </Badge>
            ))}
          {p.paid_only && <Badge>Premium</Badge>}
          {p.ac_rate != null && (
            <span className="ml-2.5 text-caption text-ink-subtle">{p.ac_rate.toFixed(1)}% acceptance</span>
          )}
          {/* right of the badges while they fit, otherwise its own line; full width on phones */}
          <div className="ml-auto flex items-center gap-1 pl-2 max-sm:w-full max-sm:pl-0">
            {!runningHere && <QueueToggle problem={p} />}
            {!runningHere && <RecordToggle iconOnly />}
            {runningHere ? (
              <Button variant={primary} onClick={openAttempt} className="max-sm:flex-1">
                Finish attempt
              </Button>
            ) : (
              <Button
                variant={primary}
                disabled={startAttempt.isPending}
                onClick={() => startAttempt.start(p)}
                className="max-sm:flex-1"
              >
                Start attempt
              </Button>
            )}
          </div>
        </div>
      </header>

      {hiding ? (
        <div role="status" className="flex-1 overflow-y-auto p-5">
          <EmptyState message="Your past attempts and this problem's topics are hidden while you solve it, so you recall it instead of rereading it. They come back when you log or discard the attempt. Skip LeetCode's own past submissions too." />
        </div>
      ) : !wide && selected ? (
        // key: each attempt opens scrolled to the top
        <div key={selected.id} className="flex-1 overflow-y-auto p-5">
          <Button
            variant="ghost"
            autoFocus
            onClick={() => {
              setReturnId(selected.id)
              setSelectedId(null)
              setEditingId(null)
            }}
            className="-ml-3 mb-4"
          >
            <BackIcon />
            Attempts
          </Button>
          {attemptView}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-5 md:flex md:min-h-0 md:flex-col md:overflow-hidden md:pb-0">
          <Summary attempts={attempts.data} problem={p} />

          <Section
            title="Attempts"
            className={cn(list.length && 'mt-8 md:flex md:min-h-0 md:flex-1 md:flex-col')}
            action={list.length > 0 && <CopyForLlm query={`problem=${p.id}`} />}
          >
            {attempts.isError ? (
              <EmptyState
                message={`Couldn't load attempts: ${attempts.error.message}`}
                action={<Button onClick={() => attempts.refetch()}>Try again</Button>}
              />
            ) : attempts.data?.length === 0 ? (
              <EmptyState message="No attempts yet. Start one and it shows up here once you log it." />
            ) : (
              list.length > 0 && (
                <div className="border-t border-hairline md:-mx-5 md:grid md:min-h-0 md:flex-1 md:grid-cols-[15rem_minmax(0,1fr)]">
                  <ul className="max-md:-mx-3 max-md:pt-2 md:overflow-y-auto md:border-r md:border-hairline md:p-2">
                    {list.map((attempt) => (
                      <li key={attempt.id}>
                        <AttemptItem
                          attempt={attempt}
                          selected={wide && attempt.id === selected?.id}
                          autoFocus={!wide && attempt.id === returnId}
                          onSelect={() => select(attempt.id)}
                        />
                      </li>
                    ))}
                  </ul>
                  {wide && <div className="overflow-y-auto p-5 pb-10">{attemptView}</div>}
                </div>
              )
            )}
          </Section>
        </div>
      )}
    </>
  )
}

/** Where the problem stands: best result and score as a bar, then the attempt facts. */
function Summary({ attempts, problem }: { attempts?: Attempt[]; problem: Schemas['ProblemOut'] }) {
  if (!attempts?.length) return null
  const averageSec = attempts.reduce((sum, a) => sum + (a.duration_sec ?? 0), 0) / attempts.length
  const best = problem.best_score
  return (
    <div className="grid gap-2 sm:max-w-md">
      <div className="flex items-center gap-2">
        {problem.best_outcome && <SolveStatus outcome={problem.best_outcome} />}
        <span className="text-body text-ink">{problem.best_outcome && labelOf(OUTCOMES, problem.best_outcome)}</span>
        {best != null && (
          <span className="ml-auto text-caption text-ink-subtle">
            Best <span className="text-label text-ink tabular-nums">{best}</span>
          </span>
        )}
      </div>
      <span aria-hidden className="h-0.75 overflow-hidden rounded-full bg-hairline-strong">
        <span
          className="block h-full rounded-full"
          style={{ width: `${best ?? 0}%`, background: RATINGS[best == null ? 'unstarted' : ratingOf(best)].color }}
        />
      </span>
      <p className="text-caption text-ink-subtle">
        {attempts.length} {attempts.length === 1 ? 'attempt' : 'attempts'} · {formatDuration(averageSec)} average · last{' '}
        {formatDate(attempts[0].started_at)}
      </p>
    </div>
  )
}

function AttemptItem({
  attempt,
  selected,
  autoFocus,
  onSelect,
}: {
  attempt: Attempt
  selected: boolean
  autoFocus: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-current={selected || undefined}
      autoFocus={autoFocus}
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-120 ease-out hover:bg-surface-1',
        selected && 'bg-surface-2 hover:bg-surface-2',
      )}
    >
      {/* the outcome is spelled out beside it, so the icon is only a visual cue here */}
      <span aria-hidden className="w-4 shrink-0">
        {attempt.outcome && <SolveStatus outcome={attempt.outcome} />}
      </span>
      <span className="grid min-w-0 flex-1 grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
        <span className="truncate text-body text-ink">{formatDateTime(attempt.started_at)}</span>
        <span className="text-right text-body text-ink tabular-nums" aria-label={`Score ${attempt.score}`}>
          {attempt.score}
        </span>
        <span className="truncate text-caption text-ink-subtle">{labelOf(OUTCOMES, attempt.outcome)}</span>
        <span className="text-right text-caption text-ink-subtle tabular-nums">
          {formatDuration(attempt.duration_sec ?? 0)}
        </span>
      </span>
      <ChevronRightIcon className="shrink-0 text-ink-tertiary md:hidden" />
    </button>
  )
}

function AttemptView({
  attempt,
  editing,
  onEditingChange: setEditing,
}: {
  attempt: Attempt
  editing: boolean
  onEditingChange: (editing: boolean) => void
}) {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const toast = useToast()
  const queryClient = useQueryClient()
  const { copy, copying } = useCopyForLlm()

  const save = useMutation({
    mutationFn: (values: AttemptValues) =>
      api<Attempt>(`/attempts/${attempt.id}`, { method: 'PATCH', body: JSON.stringify(values) }),
    onSuccess: () => {
      setEditing(false)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      toast('Changes saved')
    },
  })
  const remove = useMutation({
    mutationFn: () => api(`/attempts/${attempt.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteOpen(false)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      queryClient.invalidateQueries({ queryKey: queueKey })
      toast('Attempt deleted')
    },
    onError: (error) => toast(error.message),
  })

  return (
    <article aria-label={`Attempt on ${formatDateTime(attempt.started_at)}`}>
      <div className="flex items-center gap-3">
        <h3 className="min-w-0 flex-1 text-section text-ink">{formatDateTime(attempt.started_at)}</h3>
        <div className="-mr-2 flex shrink-0 items-center gap-1">
          {!editing && (
            <Tip label="Edit">
              <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(true)}>
                <EditIcon />
              </Button>
            </Tip>
          )}
          <Tip label="Copy for LLM">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Copy for LLM"
              disabled={copying}
              onClick={() => void copy(`attempt=${attempt.id}`)}
            >
              <CopyIcon />
            </Button>
          </Tip>
          <Tip label="Delete">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete"
              onClick={() => setDeleteOpen(true)}
              className="hover:text-hard"
            >
              <DeleteIcon />
            </Button>
          </Tip>
        </div>
      </div>

      {editing ? (
        <div className="mt-6">
          <AttemptForm
            initial={{
              startedAt: attempt.started_at,
              durationSec: attempt.duration_sec ?? 60,
              outcome: attempt.outcome,
              confidence: attempt.confidence,
              tripped: attempt.tripped,
              code: attempt.code,
              language: attempt.language,
              notesMd: attempt.notes_md,
            }}
            submitLabel={save.isPending ? 'Saving…' : 'Save changes'}
            pending={save.isPending}
            error={save.isError ? `Couldn't save: ${save.error.message}` : undefined}
            onSubmit={(values) => save.mutate(values)}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
            <Fact value={labelOf(OUTCOMES, attempt.outcome)} label="Outcome" />
            {attempt.confidence && <Fact value={labelOf(CONFIDENCES, attempt.confidence)} label="Solve again" />}
            <Fact value={formatDuration(attempt.duration_sec ?? 0)} label="Time" />
            <Fact value={attempt.score ?? '—'} label="Score" />
          </div>
          <div className="mt-8">
            <AttemptDetails attempt={attempt} />
          </div>
        </>
      )}

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this attempt?</DialogTitle>
            <DialogDescription>Its answers, code and notes are removed. This can't be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
              Delete attempt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  )
}

/** A small stat: the value over its label. */
function Fact({ value, label }: { value: string | number; label: string }) {
  return (
    <div>
      <div className="text-body text-ink">{value}</div>
      <div className="mt-0.5 text-caption text-ink-subtle">{label}</div>
    </div>
  )
}

function AttemptDetails({ attempt }: { attempt: Attempt }) {
  if (!attempt.tripped.length && !attempt.code && !attempt.recordings.length && !attempt.notes_md)
    return <p className="text-body text-ink-subtle">No notes, code or recording for this attempt.</p>
  return (
    // minmax(0, 1fr): a long code line scrolls inside the editor instead of widening the sheet
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {attempt.tripped.length > 0 && (
        <div>
          <h3 className="text-label text-ink-muted">What tripped you up</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {attempt.tripped.map((trip) => (
              <Badge key={trip}>{labelOf(TRIPS, trip)}</Badge>
            ))}
          </div>
        </div>
      )}

      {attempt.code && (
        <div>
          <h3 className="text-label text-ink-muted">
            Code <span className="text-ink-subtle">in {labelOf(LANGUAGES, attempt.language ?? undefined)}</span>
          </h3>
          <div className="mt-1.5">
            {/* key: remount when an edit changes the content */}
            <CodeEditor key={attempt.code} initialValue={attempt.code} language={attempt.language ?? 'python'} label="Code" readOnly />
          </div>
        </div>
      )}

      {attempt.recordings.length > 0 && (
        <div>
          <h3 className="text-label text-ink-muted">{attempt.recordings.length === 1 ? 'Recording' : 'Recordings'}</h3>
          <div className="mt-1.5 grid gap-4">
            {attempt.recordings.map((recording) => (
              <RecordingView key={recording.id} recording={recording} />
            ))}
          </div>
        </div>
      )}

      {attempt.notes_md && (
        <div>
          <h3 className="text-label text-ink-muted">Notes</h3>
          <div className="mt-1.5">
            <NotesView key={attempt.notes_md} markdown={attempt.notes_md} />
          </div>
        </div>
      )}
    </div>
  )
}

function RecordingView({ recording }: { recording: Attempt['recordings'][number] }) {
  const queryClient = useQueryClient()
  const retry = useMutation({
    mutationFn: () => api(`/recordings/${recording.id}/retry`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['problems'] }),
  })

  return (
    <div className="grid gap-2">
      <AudioPlayer src={`/api/recordings/${recording.id}/audio`} duration={recording.duration_sec} />
      {(recording.status === 'queued' || recording.status === 'processing') && (
        <p role="status" className="text-caption text-ink-subtle">
          Transcribing{recording.duration_sec ? ` ${formatDuration(recording.duration_sec)} of audio` : ''}… long
          recordings take a few minutes.
        </p>
      )}
      {recording.status === 'failed' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-caption text-hard">
            Transcription failed: {recording.error}
          </p>
          <Button disabled={retry.isPending} onClick={() => retry.mutate()}>
            Try again
          </Button>
        </div>
      )}
      {recording.status === 'done' && (
        <Panel className="max-h-96 overflow-y-auto">
          {recording.transcript ? (
            <div className="grid max-w-[68ch] gap-3 text-prose text-ink-muted">
              {recording.transcript.split('\n\n').map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
          ) : (
            <p className="text-body text-ink-subtle">No speech detected in this recording.</p>
          )}
        </Panel>
      )}
    </div>
  )
}
