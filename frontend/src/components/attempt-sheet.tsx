import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  currentAttemptKey,
  draftKey,
  forgetAttempt,
  resumeAttempt,
  useCurrentAttempt,
  useFinishedAt,
  type Attempt,
} from '../api/attempts'
import { api } from '../api/client'
import { queueKey } from '../api/queue'
import { DIFFICULTY_LABEL } from '../lib/difficulty'
import { stopRecording } from '../lib/recorder'
import { formatClock, useNow } from '../lib/time'
import { AttemptForm, type AttemptValues } from './attempt-form'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { DifficultyBars } from './ui/difficulty-tag'
import { CloseIcon, ExternalIcon } from './ui/icons'
import { Sheet, SheetClose, SheetContent } from './ui/sheet'
import { Tip } from './ui/tooltip'
import { useToast } from './ui/use-toast'

/** Logging the running attempt, docked over whichever page you're on. Opening it stops the clock (see AppLayout). */
export function AttemptSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const attempt = useCurrentAttempt().data
  const finishedAt = useFinishedAt(attempt?.id)

  return (
    <Sheet open={open && !!attempt} onOpenChange={onOpenChange}>
      {attempt && (
        <SheetContent aria-describedby={undefined}>
          {/* key: a different attempt gets fresh form state */}
          <LogAttempt key={attempt.id} attempt={attempt} finishedAt={finishedAt} onDone={() => onOpenChange(false)} />
        </SheetContent>
      )}
    </Sheet>
  )
}

const clockTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

function LogAttempt({ attempt, finishedAt, onDone }: { attempt: Attempt; finishedAt: number | null; onDone: () => void }) {
  // the sheet opens with the clock stopped, so there is nothing to tick for
  const now = useNow(finishedAt === null ? 1000 : 3_600_000)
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stats'] })
      done('Attempt discarded')
    },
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
      queryClient.invalidateQueries({ queryKey: queueKey })
      done('Attempt logged')
    },
  })

  return (
    <>
      <header className="border-b border-hairline px-5 py-4">
        <div className="flex items-start gap-1">
          <DialogTitle className="min-w-0 flex-1 pr-2">{attempt.problem.title}</DialogTitle>
          {attempt.problem.url && (
            <Tip label="Open in LeetCode">
              <Button asChild variant="ghost" size="icon" className="shrink-0">
                <a href={attempt.problem.url} target="_blank" rel="noreferrer" aria-label="Open in LeetCode">
                  <ExternalIcon />
                </a>
              </Button>
            </Tip>
          )}
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label="Close" className="-mr-2 shrink-0">
              <CloseIcon />
            </Button>
          </SheetClose>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Badge>
            <DifficultyBars difficulty={attempt.problem.difficulty} />
            {DIFFICULTY_LABEL[attempt.problem.difficulty]}
          </Badge>
          <span className="text-caption text-ink-subtle">Started {clockTime(attempt.started_at)}</span>
          {/* the stopped clock, as the pill shows it */}
          <span role="timer" aria-label="Time on this attempt" className="flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-ink-tertiary" />
            <span className="font-mono text-mono text-ink">{formatClock(elapsed)}</span>
          </span>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              onClick={() => {
                resumeAttempt(attempt.id)
                onDone()
              }}
            >
              Resume timer
            </Button>
            <Button variant="ghost" onClick={() => setDiscardOpen(true)} className="text-hard hover:text-hard">
              Discard
            </Button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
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

      <Dialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard this attempt?</DialogTitle>
            <DialogDescription>The timer and anything you've entered are thrown away. Nothing is logged.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDiscardOpen(false)}>
              Keep it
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
