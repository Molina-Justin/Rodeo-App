import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { currentAttemptKey, setFinishedAt, useCurrentAttempt, useFinishedAt, type Attempt } from '../api/attempts'
import { api } from '../api/client'
import { AttemptForm, type AttemptValues } from '../components/attempt-form'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { useToast } from '../components/ui/use-toast'
import { MicIcon } from '../components/ui/icons'
import { Panel } from '../components/ui/panel'
import { cn } from '../lib/utils'
import { startRecording, stopRecording, useRecorder } from '../lib/recorder'
import { useShortcut } from '../lib/shortcut'
import { formatClock, useNow } from '../lib/time'

export default function AttemptPage() {
  const current = useCurrentAttempt()

  if (current.isPending) return <Page title="Attempt">{null}</Page>
  if (current.isError)
    return (
      <Page title="Attempt">
        <EmptyState
          message={`Couldn't load your attempt: ${current.error.message}`}
          action={<Button onClick={() => current.refetch()}>Try again</Button>}
        />
      </Page>
    )
  if (!current.data)
    return (
      <Page title="Attempt">
        <EmptyState
          message="No attempt running. Pick a problem and start one."
          action={
            <Button asChild variant="primary">
              <Link to="/problems">Browse problems</Link>
            </Button>
          }
        />
      </Page>
    )
  // key: a different attempt gets fresh form state
  return <RunningAttempt key={current.data.id} attempt={current.data} />
}

function RunningAttempt({ attempt }: { attempt: Attempt }) {
  const finishedAt = useFinishedAt(attempt.id)
  const now = useNow()
  const elapsed = ((finishedAt ?? now) - Date.parse(attempt.started_at)) / 1000
  const [discardOpen, setDiscardOpen] = useState(false)
  const finish = () => {
    setFinishedAt(attempt.id, Date.now())
    void stopRecording()
  }
  useShortcut('f', !finishedAt && finish)
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()

  const discard = useMutation({
    mutationFn: async () => {
      await stopRecording() // no chunk may land after the delete
      return api(`/attempts/${attempt.id}`, { method: 'DELETE' })
    },
    onSuccess: () => {
      setFinishedAt(attempt.id, null)
      queryClient.setQueryData(currentAttemptKey, null)
      toast('Attempt discarded')
      navigate('/problems')
    },
    onError: (error) => toast(error.message),
  })

  return (
    <Page
      title={attempt.problem.title}
      actions={
        <>
          <Button variant="ghost" onClick={() => setDiscardOpen(true)}>
            Discard
          </Button>
          {attempt.problem.url && (
            <Button asChild>
              <a href={attempt.problem.url} target="_blank" rel="noreferrer">
                <span className="max-md:hidden">Open in LeetCode</span>
                <span className="md:hidden">LeetCode</span>
              </a>
            </Button>
          )}
        </>
      }
    >
      <Panel className="flex flex-wrap items-center justify-between gap-6 p-6">
        <div>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={cn('size-2 rounded-full', finishedAt ? 'bg-ink-tertiary' : 'animate-pulse-dot bg-primary')}
            />
            <span role="timer" aria-label="Time on this attempt" className="font-mono text-timer text-ink">
              {formatClock(elapsed)}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <DifficultyTag difficulty={attempt.problem.difficulty} />
            <span className="text-caption text-ink-subtle">
              {finishedAt ? 'Stopped' : 'Started'}{' '}
              {new Date(finishedAt ?? attempt.started_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!finishedAt && <RecordingControl attemptId={attempt.id} />}
          {finishedAt ? (
            <Button variant="ghost" onClick={() => setFinishedAt(attempt.id, null)}>
              Resume timer
            </Button>
          ) : (
            <Button variant="primary" onClick={finish} aria-keyshortcuts="F" title="Finish attempt (F)">
              Finish attempt
            </Button>
          )}
        </div>
      </Panel>

      {finishedAt ? (
        <LogForm attempt={attempt} elapsedSeconds={Math.max(1, Math.round(elapsed))} />
      ) : (
        <p className="mt-3 text-caption text-ink-subtle">
          Solve it in LeetCode, then come back and press Finish attempt. The timer keeps running if you leave
          or refresh.
        </p>
      )}

      <Dialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard this attempt?</DialogTitle>
            <DialogDescription>The timer and anything you've entered are thrown away. Nothing is logged.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDiscardOpen(false)}>
              Keep going
            </Button>
            <Button variant="danger" disabled={discard.isPending} onClick={() => discard.mutate()}>
              Discard attempt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  )
}

function LogForm({ attempt, elapsedSeconds }: { attempt: Attempt; elapsedSeconds: number }) {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const log = useMutation({
    mutationFn: async (values: AttemptValues) => {
      await stopRecording() // every audio chunk must be on the server before it's attached
      return api<Attempt>(`/attempts/${attempt.id}/log`, { method: 'POST', body: JSON.stringify(values) })
    },
    onSuccess: () => {
      setFinishedAt(attempt.id, null)
      queryClient.setQueryData(currentAttemptKey, null)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      toast('Attempt logged')
      navigate(`/problems/${attempt.problem.id}`)
    },
  })

  return (
    <div className="pt-10">
      <AttemptForm
        initial={{ startedAt: attempt.started_at, durationSec: elapsedSeconds, fromTimer: true }}
        submitLabel={log.isPending ? 'Logging…' : 'Log attempt'}
        pending={log.isPending}
        error={log.isError ? `Couldn't log it: ${log.error.message}` : undefined}
        onSubmit={(values) => log.mutate(values)}
      />
    </div>
  )
}

function RecordingControl({ attemptId }: { attemptId: number }) {
  const recorder = useRecorder()
  const mine = recorder.status !== 'idle' && recorder.attemptId === attemptId

  if (mine && recorder.status === 'recording')
    return (
      <Button variant="ghost" onClick={() => void stopRecording()}>
        <span aria-hidden className="size-1.5 animate-pulse-dot rounded-full bg-hard" />
        Recording, stop
      </Button>
    )
  return (
    <div className="flex items-center gap-3">
      {mine && recorder.status === 'error' && (
        <span role="alert" className="max-w-72 text-caption text-hard">
          {recorder.message}
        </span>
      )}
      <Button disabled={mine && recorder.status === 'starting'} onClick={() => void startRecording(attemptId)}>
        <MicIcon />
        {mine && recorder.status === 'starting' ? 'Starting…' : 'Record audio'}
      </Button>
    </div>
  )
}
