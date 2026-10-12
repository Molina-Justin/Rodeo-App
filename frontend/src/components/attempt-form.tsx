import { useEffect, useState, type FormEvent } from 'react'
import type { Schemas } from '../api/client'
import { FEELS, HELPS, RESULTS, type Feel, type Help, type Result } from '../lib/answers'
import { readStorage, writeStorage } from '../lib/storage'
import { formatClock, toLocalInput } from '../lib/time'
import { CodeEditor } from './editors/code-editor'
import { LANGUAGES } from './editors/languages'
import { NotesEditor } from './editors/notes-editor'
import { Button } from './ui/button'
import { Field } from './ui/field'
import { Input } from './ui/input'
import { Textarea } from './ui/textarea'
import { Panel } from './ui/panel'
import { Segmented } from './ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'

export type AttemptValues = Schemas['AttemptLog']

type Initial = {
  startedAt: string
  durationSec: number
  /** true while the duration still comes from the live timer */
  fromTimer?: boolean
  result?: Result | null
  help?: Help | null
  feel?: Feel | null
  struggle?: string | null
  code?: string | null
  language?: string | null
  notesMd?: string | null
}

type Draft = {
  startedAt: string
  minutes: string | null
  result?: Result
  help?: Help
  feel?: Feel
  struggle: string
  code: string
  language: string
  notes: string
}

function readDraft(key: string | undefined): Partial<Draft> {
  try {
    return key ? JSON.parse(readStorage(key) ?? '{}') : {}
  } catch {
    return {}
  }
}

/** Questionnaire + code + notes. Used to log a finished attempt and to edit a logged one. */
export function AttemptForm({
  initial,
  draftKey,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  initial: Initial
  /** where answers are kept until submitted, so the form can close and come back */
  draftKey?: string
  submitLabel: string
  pending: boolean
  error?: string
  onSubmit: (values: AttemptValues) => void
  onCancel?: () => void
}) {
  const initialStart = toLocalInput(initial.startedAt)
  const [draft] = useState(() => readDraft(draftKey))
  const [startedAt, setStartedAt] = useState(draft.startedAt ?? initialStart)
  // null: keep the exact initial duration
  const [minutes, setMinutes] = useState<string | null>(draft.minutes ?? null)
  const [result, setResult] = useState(draft.result ?? initial.result ?? undefined)
  const [help, setHelp] = useState(draft.help ?? initial.help ?? undefined)
  const [feel, setFeel] = useState(draft.feel ?? initial.feel ?? undefined)
  const [struggle, setStruggle] = useState(draft.struggle ?? initial.struggle ?? '')
  const [code, setCode] = useState(draft.code ?? initial.code ?? '')
  const [language, setLanguage] = useState(draft.language ?? initial.language ?? readStorage('rodeo.language') ?? 'python')
  const [notes, setNotes] = useState(draft.notes ?? initial.notesMd ?? '')
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (draftKey)
      writeStorage(draftKey, JSON.stringify({ startedAt, minutes, result, help, feel, struggle, code, language, notes }))
  }, [draftKey, startedAt, minutes, result, help, feel, struggle, code, language, notes])

  const errors = {
    minutes: minutes !== null && !(Number(minutes) >= 1) ? 'Enter at least 1 minute.' : undefined,
    startedAt: !startedAt ? 'Pick when you started.' : undefined,
    result: !result ? 'Pick how it went.' : undefined,
    help: !help ? 'Pick the most help you used.' : undefined,
    feel: !feel ? 'Pick how it felt.' : undefined,
  }
  const shown = (key: keyof typeof errors) => (submitted ? errors[key] : undefined)
  const invalid = Object.values(errors).some(Boolean)

  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (invalid || !result || !help || !feel) return
    onSubmit({
      // the input has minute precision; only send a start time when it was edited
      started_at: startedAt === initialStart ? undefined : new Date(startedAt).toISOString(),
      duration_sec: minutes === null ? initial.durationSec : Math.round(Number(minutes) * 60),
      result,
      help,
      feel,
      struggle: struggle.trim() || null,
      code: code.trim() ? code : null,
      language: code.trim() ? language : null,
      notes_md: notes.trim() || null,
    })
  }

  return (
    <Panel className="max-w-3xl p-6">
      <form onSubmit={submit} noValidate className="grid gap-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Started" error={shown('startedAt')}>
            {(props) => (
              <Input {...props} type="datetime-local" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />
            )}
          </Field>
          <Field
            label="Minutes"
            hint={minutes === null && initial.fromTimer ? `From the timer, ${formatClock(initial.durationSec)}.` : undefined}
            error={shown('minutes')}
          >
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="numeric"
                min={1}
                value={minutes ?? String(Math.max(1, Math.round(initial.durationSec / 60)))}
                onChange={(e) => setMinutes(e.target.value)}
              />
            )}
          </Field>
        </div>

        <div className="grid gap-4">
          <Field label="Result" error={shown('result')}>
            {(props) => <Segmented {...props} options={RESULTS} value={result} onValueChange={setResult} />}
          </Field>
          <Field label="Help" error={shown('help')}>
            {(props) => <Segmented {...props} options={HELPS} value={help} onValueChange={setHelp} />}
          </Field>
          <Field label="Feel" error={shown('feel')}>
            {(props) => <Segmented {...props} options={FEELS} value={feel} onValueChange={setFeel} />}
          </Field>
          <Field label="Where did you struggle?" hint="Optional.">
            {(props) => (
              <Textarea
                {...props}
                value={struggle}
                onChange={(e) => setStruggle(e.target.value)}
                placeholder="Shrinking the window when a character repeats"
              />
            )}
          </Field>
        </div>

        <section className="grid gap-1.5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-label text-ink-muted">Code</h2>
            <div className="w-36">
              <Select
                value={language}
                onValueChange={(value) => {
                  setLanguage(value)
                  writeStorage('rodeo.language', value)
                }}
              >
                <SelectTrigger aria-label="Language">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <CodeEditor initialValue={draft.code ?? initial.code ?? ''} onChange={setCode} language={language} label="Code" />
        </section>

        <section className="grid gap-1.5">
          <h2 className="text-label text-ink-muted">Notes</h2>
          <NotesEditor initialValue={draft.notes ?? initial.notesMd ?? ''} onChange={setNotes} label="Notes" />
        </section>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" variant="primary" disabled={pending}>
            {submitLabel}
          </Button>
          {onCancel && (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {error && <span className="text-caption text-hard">{error}</span>}
          {submitted && invalid && <span className="text-caption text-hard">Fill in the highlighted fields.</span>}
        </div>
      </form>
    </Panel>
  )
}
