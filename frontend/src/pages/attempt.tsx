import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { currentAttemptKey, setFinishedAt, useCurrentAttempt, useFinishedAt, type Attempt } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { CodeEditor } from '../components/editors/code-editor'
import { LANGUAGES } from '../components/editors/languages'
import { NotesEditor } from '../components/editors/notes-editor'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { Dialog } from '../components/ui/dialog'
import { DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Field, Input, Textarea } from '../components/ui/field'
import { Segmented } from '../components/ui/segmented'
import { Select } from '../components/ui/select'
import { useToast } from '../components/ui/use-toast'
import { cx } from '../lib/cx'
import { readStorage, writeStorage } from '../lib/storage'
import { formatClock, toLocalInput, useNow } from '../lib/time'

const results = [
  { value: 'solved', label: 'Solved' },
  { value: 'partial', label: 'Partly' },
  { value: 'unsolved', label: "Didn't solve" },
] as const
const helps = [
  { value: 'none', label: 'None' },
  { value: 'hint', label: 'Hint or notes' },
  { value: 'ai', label: 'AI' },
  { value: 'solution', label: 'Solution' },
] as const
const feels = [
  { value: 'easy', label: 'Easy' },
  { value: 'ok', label: 'OK' },
  { value: 'hard', label: 'Hard' },
] as const

export default function AttemptPage() {
  const current = useCurrentAttempt()

  if (current.isPending) return <Page title="Attempt">{null}</Page>
  if (current.isError)
    return (
      <Page title="Attempt">
        <EmptyState
          message={`Couldn't load your attempt: ${current.error.message}.`}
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
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()

  const discard = useMutation({
    mutationFn: () => api(`/attempts/${attempt.id}`, { method: 'DELETE' }),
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
                <span className="max-md:hidden">Open in</span> LeetCode
              </a>
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-hairline pb-6">
        <div>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={cx('size-2 rounded-full', finishedAt ? 'bg-ink-tertiary' : 'animate-pulse-dot bg-primary')}
            />
            <span role="timer" aria-label="Time on this attempt" className="font-mono text-timer text-ink">
              {formatClock(elapsed)}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-4">
            <DifficultyTag difficulty={attempt.problem.difficulty} />
            <span className="text-caption text-ink-subtle">
              {finishedAt ? 'Stopped' : 'Started'}{' '}
              {new Date(finishedAt ?? attempt.started_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
          </div>
        </div>
        {finishedAt ? (
          <Button variant="ghost" onClick={() => setFinishedAt(attempt.id, null)}>
            Resume timer
          </Button>
        ) : (
          <Button variant="primary" onClick={() => setFinishedAt(attempt.id, Date.now())}>
            Finish attempt
          </Button>
        )}
      </div>

      {finishedAt ? (
        <LogForm attempt={attempt} elapsedSeconds={Math.max(1, Math.round(elapsed))} />
      ) : (
        <p className="pt-6 text-body text-ink-subtle">
          Solve it in LeetCode, then come back and press Finish attempt. The timer keeps running if you leave
          or refresh.
        </p>
      )}

      <Dialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this attempt?"
        description="The timer and anything you've entered are thrown away. Nothing is logged."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDiscardOpen(false)}>
              Keep going
            </Button>
            <Button variant="danger" disabled={discard.isPending} onClick={() => discard.mutate()}>
              Discard attempt
            </Button>
          </>
        }
      />
    </Page>
  )
}

type Answers = Pick<Schemas['AttemptLog'], 'result' | 'help' | 'feel'>

function LogForm({ attempt, elapsedSeconds }: { attempt: Attempt; elapsedSeconds: number }) {
  const [startedAt, setStartedAt] = useState(() => toLocalInput(attempt.started_at))
  const [minutes, setMinutes] = useState<string | null>(null) // null: use the timer
  const [answers, setAnswers] = useState<Partial<Answers>>({})
  const [struggle, setStruggle] = useState('')
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState(() => readStorage('rodeo.language') ?? 'python')
  const [notes, setNotes] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()

  const durationSec = minutes === null ? elapsedSeconds : Math.round(Number(minutes) * 60)
  const errors = {
    minutes: minutes !== null && !(Number(minutes) >= 1) ? 'Enter at least 1 minute.' : undefined,
    startedAt: !startedAt ? 'Pick when you started.' : undefined,
    result: !answers.result ? 'Pick how it went.' : undefined,
    help: !answers.help ? 'Pick the most help you used.' : undefined,
    feel: !answers.feel ? 'Pick how it felt.' : undefined,
  }
  const shown = (key: keyof typeof errors) => (submitted ? errors[key] : undefined)

  const log = useMutation({
    mutationFn: () =>
      api<Attempt>(`/attempts/${attempt.id}/log`, {
        method: 'POST',
        body: JSON.stringify({
          // the input has minute precision; only override the real start when it was edited
          started_at: startedAt === toLocalInput(attempt.started_at) ? null : new Date(startedAt).toISOString(),
          duration_sec: durationSec,
          ...answers,
          struggle: struggle.trim() || null,
          code: code.trim() ? code : null,
          language: code.trim() ? language : null,
          notes_md: notes.trim() || null,
        }),
      }),
    onSuccess: () => {
      setFinishedAt(attempt.id, null)
      queryClient.setQueryData(currentAttemptKey, null)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
      toast('Attempt logged')
      navigate('/problems')
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) return
    log.mutate()
  }

  return (
    <form onSubmit={submit} noValidate className="grid max-w-3xl gap-8 pt-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Started" error={shown('startedAt')}>
          {(props) => (
            <Input {...props} type="datetime-local" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />
          )}
        </Field>
        <Field
          label="Minutes"
          hint={minutes === null ? `From the timer, ${formatClock(elapsedSeconds)}.` : undefined}
          error={shown('minutes')}
        >
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="numeric"
              min={1}
              value={minutes ?? String(Math.max(1, Math.round(elapsedSeconds / 60)))}
              onChange={(e) => setMinutes(e.target.value)}
            />
          )}
        </Field>
      </div>

      <div className="grid gap-4">
        <Field label="Result" error={shown('result')}>
          {(props) => (
            <Segmented {...props} options={[...results]} value={answers.result} onValueChange={(result) => setAnswers((a) => ({ ...a, result }))} />
          )}
        </Field>
        <Field label="Help" error={shown('help')}>
          {(props) => (
            <Segmented {...props} options={[...helps]} value={answers.help} onValueChange={(help) => setAnswers((a) => ({ ...a, help }))} />
          )}
        </Field>
        <Field label="Feel" error={shown('feel')}>
          {(props) => (
            <Segmented {...props} options={[...feels]} value={answers.feel} onValueChange={(feel) => setAnswers((a) => ({ ...a, feel }))} />
          )}
        </Field>
        <Field label="Where did you struggle?" hint="Optional.">
          {(props) => (
            <Textarea {...props} value={struggle} onChange={(e) => setStruggle(e.target.value)} placeholder="Shrinking the window when a character repeats" />
          )}
        </Field>
      </div>

      <section className="grid gap-1.5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-label text-ink-muted">Code</h2>
          <div className="w-36">
            <Select
              aria-label="Language"
              options={LANGUAGES}
              value={language}
              onValueChange={(value) => {
                setLanguage(value)
                writeStorage('rodeo.language', value)
              }}
            />
          </div>
        </div>
        <CodeEditor initialValue="" onChange={setCode} language={language} label="Code" />
      </section>

      <section className="grid gap-1.5">
        <h2 className="text-label text-ink-muted">Notes</h2>
        <NotesEditor initialValue="" onChange={setNotes} label="Notes" />
      </section>

      <div className="flex items-center gap-4">
        <Button type="submit" variant="primary" disabled={log.isPending}>
          {log.isPending ? 'Logging…' : 'Log attempt'}
        </Button>
        {log.isError && <span className="text-caption text-hard">Couldn't log it: {log.error.message}</span>}
        {submitted && Object.values(errors).some(Boolean) && (
          <span className="text-caption text-hard">Fill in the highlighted fields.</span>
        )}
      </div>
    </form>
  )
}
