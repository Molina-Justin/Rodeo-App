import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type ComponentProps } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useCurrentAttempt, useStartAttempt, type Attempt } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { AttemptForm, type AttemptValues } from './attempt-form'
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
import { DifficultyDot } from './ui/difficulty-tag'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'
import { EmptyState } from './ui/empty-state'
import { ChevronDownIcon, CloseIcon, ExternalIcon, MoreIcon } from './ui/icons'
import { Panel } from './ui/panel'
import { Sheet, SheetClose, SheetContent } from './ui/sheet'
import { Stat } from './ui/stat'
import { Tip } from './ui/tooltip'
import { useToast } from './ui/use-toast'
import { CONFIDENCES, OUTCOMES, TRIPS, labelOf } from '../lib/answers'
import { useCopyForLlm } from '../lib/copy-for-llm'
import { DIFFICULTY_LABEL } from '../lib/difficulty'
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
          {/* key: another problem starts with its rows collapsed and nothing being edited */}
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
            <DifficultyDot difficulty={p.difficulty} />
            {DIFFICULTY_LABEL[p.difficulty]}
          </Badge>
          {p.categories.map((c) => (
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

      <div className="flex-1 overflow-y-auto p-5">
        <Summary attempts={attempts.data} bestScore={p.best_score} />

        <Section
          title="Attempts"
          className={attempts.data?.length ? 'mt-10' : undefined}
          action={!!attempts.data?.length && <CopyForLlm query={`problem=${p.id}`} />}
        >
          {attempts.isError ? (
            <EmptyState
              message={`Couldn't load attempts: ${attempts.error.message}`}
              action={<Button onClick={() => attempts.refetch()}>Try again</Button>}
            />
          ) : attempts.data?.length === 0 ? (
            <EmptyState message="No attempts yet. Start one and it shows up here once you log it." />
          ) : (
            <div className="border-t border-hairline">
              {attempts.data?.map((attempt, index) => (
                <AttemptRow
                  key={attempt.id}
                  attempt={attempt}
                  defaultOpen={index === 0}
                  editing={editingId === attempt.id}
                  onEditingChange={(on) => setEditingId(on ? attempt.id : null)}
                />
              ))}
            </div>
          )}
        </Section>
      </div>
    </>
  )
}

function Summary({ attempts, bestScore }: { attempts?: Attempt[]; bestScore: number | null }) {
  if (!attempts?.length) return null
  const averageSec = attempts.reduce((sum, a) => sum + (a.duration_sec ?? 0), 0) / attempts.length
  return (
    <div className="grid grid-cols-2 gap-6 sm:flex sm:flex-wrap sm:gap-x-12">
      <Stat value={attempts.length} label={attempts.length === 1 ? 'Attempt' : 'Attempts'} />
      <Stat value={bestScore ?? '—'} label="Best score" />
      <Stat value={formatDuration(averageSec)} label="Average time" />
      <Stat value={formatDate(attempts[0].started_at)} label="Last attempt" />
    </div>
  )
}

function AttemptRow({
  attempt,
  defaultOpen,
  editing,
  onEditingChange: setEditing,
}: {
  attempt: Attempt
  defaultOpen: boolean
  editing: boolean
  onEditingChange: (editing: boolean) => void
}) {
  const [open, setOpen] = useState(defaultOpen)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const details = useId()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { copy, copying } = useCopyForLlm()

  const save = useMutation({
    mutationFn: (values: AttemptValues) =>
      api<Attempt>(`/attempts/${attempt.id}`, { method: 'PATCH', body: JSON.stringify(values) }),
    onSuccess: () => {
      setEditing(false)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      toast('Changes saved')
    },
  })
  const remove = useMutation({
    mutationFn: () => api(`/attempts/${attempt.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteOpen(false)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      toast('Attempt deleted')
    },
    onError: (error) => toast(error.message),
  })

  return (
    <div className="border-b border-hairline">
      <div className="-mx-3 flex items-center rounded-sm transition-colors duration-120 ease-out hover:bg-surface-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={details}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-x-3 gap-y-1 rounded-sm py-3 pl-3 text-left max-md:flex-wrap md:gap-x-6"
        >
          <span className="text-body text-ink max-md:w-full md:w-40">{formatDateTime(attempt.started_at)}</span>
          <span className="text-body text-ink-muted md:w-36">{labelOf(OUTCOMES, attempt.outcome)}</span>
          {attempt.confidence && (
            <span className="text-body text-ink-subtle md:w-32">
              <span className="text-ink-tertiary">Redo: </span>
              {labelOf(CONFIDENCES, attempt.confidence)}
            </span>
          )}
          <span className="text-body text-ink-subtle md:w-14">{formatDuration(attempt.duration_sec ?? 0)}</span>
          <span className="ml-auto text-body text-ink" aria-label={`Score ${attempt.score}`}>
            {attempt.score}
          </span>
          {/* phones drop it for room; the whole row toggles anyway */}
          <span className={cn('text-ink-subtle transition-transform duration-180 ease-out max-md:hidden', open && 'rotate-180')}>
            <ChevronDownIcon />
          </span>
        </button>
        {/* not modal: Delete opens a dialog straight from the menu */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Attempt actions" className="mx-1 shrink-0">
              <MoreIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onSelect={() => {
                setOpen(true)
                setEditing(true)
              }}
            >
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem disabled={copying} onSelect={() => void copy(`attempt=${attempt.id}`)}>
              Copy for LLM
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-hard data-highlighted:text-hard">
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {open && (
        <div id={details} className="pt-2 pb-8">
          {editing ? (
            <Panel className="max-w-3xl p-6">
              <AttemptForm
                initial={{
                  startedAt: attempt.started_at,
                  durationSec: attempt.duration_sec ?? 60,
                  outcome: attempt.outcome,
                  confidence: attempt.confidence,
                  tripped: attempt.tripped,
                  note: attempt.note,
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
            </Panel>
          ) : (
            <AttemptDetails attempt={attempt} />
          )}
        </div>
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
    </div>
  )
}

function AttemptDetails({ attempt }: { attempt: Attempt }) {
  if (!attempt.tripped.length && !attempt.note && !attempt.code && !attempt.recordings.length && !attempt.notes_md)
    return <p className="text-body text-ink-subtle">No notes, code or recording for this attempt.</p>
  return (
    <div className="grid gap-6">
      {(attempt.tripped.length > 0 || attempt.note) && (
        <div>
          <h3 className="text-label text-ink-muted">What tripped you up</h3>
          {attempt.tripped.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {attempt.tripped.map((trip) => (
                <Badge key={trip}>{labelOf(TRIPS, trip)}</Badge>
              ))}
            </div>
          )}
          {attempt.note && (
            <p className="mt-1.5 max-w-[68ch] text-prose whitespace-pre-wrap text-ink-muted">{attempt.note}</p>
          )}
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
          <div className="mt-1.5 max-w-[68ch]">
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
      <audio controls preload="metadata" src={`/api/recordings/${recording.id}/audio`} className="h-10 w-full max-w-xl" />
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
