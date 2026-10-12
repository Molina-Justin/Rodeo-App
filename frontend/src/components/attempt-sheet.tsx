import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  currentAttemptKey,
  draftKey,
  forgetAttempt,
  setFinishedAt,
  useCurrentAttempt,
  useFinishedAt,
  type Attempt,
} from '../api/attempts'
import { api } from '../api/client'
import { startRecording, stopRecording, useRecorder } from '../lib/recorder'
import { useShortcut } from '../lib/shortcut'
import { formatClock, useNow } from '../lib/time'
import { cn } from '../lib/utils'
import { AttemptForm, type AttemptValues } from './attempt-form'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { DifficultyTag } from './ui/difficulty-tag'
import { CloseIcon, MicIcon } from './ui/icons'
import { Panel } from './ui/panel'
import { Sheet, SheetClose, SheetContent } from './ui/sheet'
import { useToast } from './ui/use-toast'

function finish(id: number) {
  setFinishedAt(id, Date.now())
  void stopRecording()
}

/** The running attempt, docked over whichever page you're on: timer and recording, then the log form. */
export function AttemptSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const attempt = useCurrentAttempt().data
  const finishedAt = useFinishedAt(attempt?.id)
  // F from any page stops the clock and brings up the form
  useShortcut(
    'f',
    !!attempt &&
      (() => {
        if (!finishedAt) finish(attempt.id)
        onOpenChange(true)
      }),
  )

  return (
    <Sheet open={open && !!attempt} onOpenChange={onOpenChange}>
      {attempt && (
        <SheetContent aria-describedby={undefined}>
          {/* key: a different attempt gets fresh form state */}
          <Running key={attempt.id} attempt={attempt} finishedAt={finishedAt} onDone={() => onOpenChange(false)} />
        </SheetContent>
      )}
    </Sheet>
  )
}

const clockTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

function Running({ attempt, finishedAt, onDone }: { attempt: Attempt; finishedAt: number | null; onDone: () => void }) {
  const now = useNow()
  const elapsed = ((finishedAt ?? now) - Date.parse(attempt.started_at)) / 1000
  const [discardOpen, setDiscardOpen] = useState(false)
  const toast = useToast()
  const queryClient = useQueryClient()

  function done(message: string) {
    forgetAttempt(attempt.id)
    onDone()
    queryClient.setQueryData(currentAttemptKey, null)
    toast(message)
  }

  const discard = useMutation({
    mutationFn: async () => {
      await stopRecording() // no chunk may land after the delete
      return api(`/attempts/${attempt.id}`, { method: 'DELETE' })
    },
    onSuccess: () => done('Attempt discarded'),
    onError: (error) => toast(error.message),
  })
  const log = useMutation({
    mutationFn: async (values: AttemptValues) => {
      await stopRecording() // every audio chunk must be on the server before it's attached
      return api<Attempt>(`/attempts/${attempt.id}/log`, { method: 'POST', body: JSON.stringify(values) })
    },
    onSuccess: () => {
      // the page underneath stays, so whatever it shows has to catch up
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      done('Attempt logged')
    },
  })

  return (
    <>
      <header className="flex items-start gap-3 border-b border-hairline px-5 py-4">
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate">{attempt.problem.title}</DialogTitle>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
            <DifficultyTag difficulty={attempt.problem.difficulty} />
            <span className="text-caption text-ink-subtle">Started {clockTime(attempt.started_at)}</span>
          </div>
        </div>
        <SheetClose asChild>
          <Button variant="ghost" size="icon" aria-label="Close" className="-mr-2">
            <CloseIcon />
          </Button>
        </SheetClose>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={cn('size-2 rounded-full', finishedAt ? 'bg-ink-tertiary' : 'animate-pulse-dot bg-primary')}
            />
            <span role="timer" aria-label="Time on this attempt" className="font-mono text-timer text-ink">
              {formatClock(elapsed)}
            </span>
          </div>
          {finishedAt ? (
            <Button variant="ghost" onClick={() => setFinishedAt(attempt.id, null)}>
              Resume timer
            </Button>
          ) : (
            <Button variant="primary" onClick={() => finish(attempt.id)}>
              Finish attempt
            </Button>
          )}
        </Panel>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!finishedAt && <RecordingControl attemptId={attempt.id} />}
          {attempt.problem.url && (
            <Button asChild variant="ghost">
              <a href={attempt.problem.url} target="_blank" rel="noreferrer">
                <span className="max-sm:hidden">Open in LeetCode</span>
                <span className="sm:hidden">LeetCode</span>
              </a>
            </Button>
          )}
          <Button variant="ghost" onClick={() => setDiscardOpen(true)} className="ml-auto">
            Discard
          </Button>
        </div>

        {finishedAt ? (
          <div className="mt-6 border-t border-hairline pt-6">
            <AttemptForm
              initial={{
                startedAt: attempt.started_at,
                durationSec: Math.max(1, Math.round(elapsed)),
                fromTimer: true,
              }}
              draftKey={draftKey(attempt.id)}
              submitLabel={log.isPending ? 'Logging…' : 'Log attempt'}
              pending={log.isPending}
              error={log.isError ? `Couldn't log it: ${log.error.message}` : undefined}
              onSubmit={(values) => log.mutate(values)}
            />
          </div>
        ) : (
          <p className="mt-6 text-caption text-ink-subtle">
            Solve it in LeetCode, then press Finish attempt to log it. The timer keeps running if you close this or
            refresh.
          </p>
        )}
      </div>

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
    </>
  )
}

function RecordingControl({ attemptId }: { attemptId: number }) {
  const recorder = useRecorder()
  const mine = recorder.status !== 'idle' && recorder.attemptId === attemptId

  if (mine && recorder.status === 'recording')
    return (
      <Button onClick={() => void stopRecording()}>
        <span aria-hidden className="size-1.5 animate-pulse-dot rounded-full bg-hard" />
        Recording, stop
      </Button>
    )
  return (
    <div className="flex items-center gap-3">
      <Button disabled={mine && recorder.status === 'starting'} onClick={() => void startRecording(attemptId)}>
        <MicIcon />
        {mine && recorder.status === 'starting' ? 'Starting…' : 'Record audio'}
      </Button>
      {mine && recorder.status === 'error' && (
        <span role="alert" className="max-w-56 text-caption text-hard">
          {recorder.message}
        </span>
      )}
    </div>
  )
}
