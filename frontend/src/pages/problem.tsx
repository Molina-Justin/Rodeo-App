import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useCurrentAttempt, useStartAttempt, type Attempt } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { AttemptForm, type AttemptValues } from '../components/attempt-form'
import { CopyForLlm } from '../components/copy-for-llm'
import { CodeEditor } from '../components/editors/code-editor'
import { NotesView } from '../components/editors/notes-editor'
import { useChrome } from '../components/layout/chrome-context'
import { Page } from '../components/layout/page'
import { Section } from '../components/layout/section'
import { RecordToggle } from '../components/record-toggle'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Panel } from '../components/ui/panel'
import { ChevronDownIcon } from '../components/ui/icons'
import { Stat } from '../components/ui/stat'
import { useToast } from '../components/ui/use-toast'
import { HELPS, RESULTS, labelOf } from '../lib/answers'
import { LANGUAGES } from '../components/editors/languages'
import { useShortcut } from '../lib/shortcut'
import { formatDate, formatDateTime, formatDuration } from '../lib/time'

export default function ProblemPage() {
  const id = Number(useParams().problemId)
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
  const loaded = problem.data
  useShortcut(
    's',
    !!loaded && current?.problem.id !== loaded.id && !startAttempt.isPending && (() => startAttempt.start(loaded)),
  )

  if (problem.isPending) return <Page title="Problem">{null}</Page>
  if (problem.isError) {
    const missing = problem.error.message === 'Problem not found'
    return (
      <Page title="Problem">
        <EmptyState
          message={
            missing
              ? "This problem doesn't exist. It may have been removed from LeetCode."
              : `Couldn't load this problem: ${problem.error.message}`
          }
          action={
            missing ? (
              <Button asChild>
                <Link to="/problems">Back to problems</Link>
              </Button>
            ) : (
              <Button onClick={() => problem.refetch()}>Try again</Button>
            )
          }
        />
      </Page>
    )
  }

  const p = problem.data
  const runningHere = current?.problem.id === p.id

  return (
    <Page
      title={p.title}
      actions={
        <>
          {p.url && (
            <Button asChild>
              <a href={p.url} target="_blank" rel="noreferrer">
                <span className="max-md:hidden">Open in LeetCode</span>
                <span className="md:hidden">LeetCode</span>
              </a>
            </Button>
          )}
          {!runningHere && <RecordToggle />}
          {runningHere ? (
            <Button variant={primary} onClick={openAttempt}>
              Continue attempt
            </Button>
          ) : (
            <Button
              variant={primary}
              disabled={startAttempt.isPending}
              onClick={() => startAttempt.start(p)}
              aria-keyshortcuts="S"
              title="Start attempt (S)"
            >
              Start attempt
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-caption text-ink-subtle">
        {p.leetcode_id && <span>LeetCode {p.leetcode_id}</span>}
        <DifficultyTag difficulty={p.difficulty} />
        {p.ac_rate != null && <span>{p.ac_rate.toFixed(1)}% acceptance</span>}
        {p.categories.length > 0 && <span>{p.categories.map((c) => c.name).join(', ')}</span>}
        {p.paid_only && <span>Premium</span>}
      </div>

      <Summary attempts={attempts.data} bestScore={p.best_score} />

      <Section
        title="Attempts"
        className="mt-12"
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
    </Page>
  )
}

function Summary({ attempts, bestScore }: { attempts?: Attempt[]; bestScore: number | null }) {
  if (!attempts?.length) return null
  const averageSec = attempts.reduce((sum, a) => sum + (a.duration_sec ?? 0), 0) / attempts.length
  return (
    <div className="mt-8 grid grid-cols-2 gap-6 sm:flex sm:flex-wrap sm:gap-x-12">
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
  const [deleteOpen, setDeleteOpen] = useState(false)
  const toast = useToast()
  const queryClient = useQueryClient()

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
    <details open={defaultOpen} className="group border-b border-hairline">
      <summary className="-mx-3 flex cursor-pointer list-none items-center gap-x-6 gap-y-1 rounded-sm px-3 py-3 transition-colors duration-120 ease-out hover:bg-surface-1 max-md:flex-wrap [&::-webkit-details-marker]:hidden">
        <span className="text-body text-ink max-md:w-full md:w-40">{formatDateTime(attempt.started_at)}</span>
        <span className="text-body text-ink-muted md:w-24">{labelOf(RESULTS, attempt.result)}</span>
        <span className="text-body text-ink-subtle md:w-28">{labelOf(HELPS, attempt.help)}</span>
        <span className="text-body text-ink-subtle md:w-14">{formatDuration(attempt.duration_sec ?? 0)}</span>
        {attempt.feel && (
          <span className="text-body text-ink-subtle">Felt {attempt.feel === 'ok' ? 'OK' : attempt.feel}</span>
        )}
        <span className="ml-auto text-body text-ink" aria-label={`Score ${attempt.score}`}>
          {attempt.score}
        </span>
        <span className="text-ink-subtle transition-transform duration-180 ease-out group-open:rotate-180">
          <ChevronDownIcon />
        </span>
      </summary>

      <div className="pt-2 pb-8">
        {editing ? (
          <Panel className="max-w-3xl p-6">
            <AttemptForm
              initial={{
                startedAt: attempt.started_at,
                durationSec: attempt.duration_sec ?? 60,
                result: attempt.result,
                help: attempt.help,
                feel: attempt.feel,
                struggle: attempt.struggle,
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
          <AttemptDetails attempt={attempt} onEdit={() => setEditing(true)} onDelete={() => setDeleteOpen(true)} />
        )}
      </div>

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
    </details>
  )
}

function AttemptDetails({ attempt, onEdit, onDelete }: { attempt: Attempt; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="grid gap-6">

      {attempt.struggle && (
        <div>
          <h3 className="text-label text-ink-muted">Where you struggled</h3>
          <p className="mt-1.5 max-w-[68ch] text-prose whitespace-pre-wrap text-ink-muted">{attempt.struggle}</p>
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

      <div className="flex gap-2">
        <Button onClick={onEdit}>Edit</Button>
        <CopyForLlm query={`attempt=${attempt.id}`} />
        <Button variant="ghost" onClick={onDelete}>
          Delete
        </Button>
      </div>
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
