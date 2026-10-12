import { useEffect, useState, type FormEvent } from 'react'
import type { Schemas } from '../api/client'
import { CONFIDENCES, OUTCOMES, TRIPS, describe, type Confidence, type Outcome, type Trip } from '../lib/answers'
import { readStorage, writeStorage } from '../lib/storage'
import { parseDuration, toHms, toLocalInput } from '../lib/time'
import { CodeEditor } from './editors/code-editor'
import { LANGUAGES } from './editors/languages'
import { NotesEditor } from './editors/notes-editor'
import { Button } from './ui/button'
import { Chips } from './ui/chips'
import { Field } from './ui/field'
import { PlusIcon } from './ui/icons'
import { DatePicker } from './ui/date-picker'
import { Input } from './ui/input'
import { Segmented } from './ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'

export type AttemptValues = Schemas['AttemptLog']

type Initial = {
  startedAt: string
  durationSec: number
  /** true while the duration still comes from the live timer */
  fromTimer?: boolean
  outcome?: Outcome | null
  confidence?: Confidence | null
  tripped?: Trip[]
  code?: string | null
  language?: string | null
  notesMd?: string | null
}

const NOTHING = 'nothing'
const TRIP_CHOICES = [...TRIPS, { value: NOTHING, label: 'Nothing' }]

type Draft = {
  startedAt: string
  duration: string | null
  outcome?: Outcome
  confidence?: Confidence
  tripped: Trip[] | null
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
  // null: keep the initial duration
  const [duration, setDuration] = useState<string | null>(draft.duration ?? null)
  const durationSec = duration === null ? initial.durationSec : parseDuration(duration)
  const [outcome, setOutcome] = useState(draft.outcome ?? initial.outcome ?? undefined)
  const [confidence, setConfidence] = useState(draft.confidence ?? initial.confidence ?? undefined)
  // null: not answered yet; []: Nothing
  const [tripped, setTripped] = useState<Trip[] | null>(draft.tripped ?? initial.tripped ?? null)
  const [code, setCode] = useState(draft.code ?? initial.code ?? '')
  const [language, setLanguage] = useState(draft.language ?? initial.language ?? readStorage('rodeo.language') ?? 'python')
  const [notes, setNotes] = useState(draft.notes ?? initial.notesMd ?? '')
  // the one note area hides behind a link until it's wanted
  const [notesOpen, setNotesOpen] = useState(!!notes)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (draftKey)
      writeStorage(draftKey, JSON.stringify({ startedAt, duration, outcome, confidence, tripped, code, language, notes }))
  }, [draftKey, startedAt, duration, outcome, confidence, tripped, code, language, notes])

  const errors = {
    duration: !durationSec || durationSec > 24 * 3600 ? 'Enter a time like 0:25:00, up to 24 hours.' : undefined,
    startedAt: Number.isNaN(Date.parse(startedAt)) ? 'Pick when you started.' : undefined,
    outcome: !outcome ? 'Pick how it went.' : undefined,
    confidence: !confidence ? 'Pick whether you could redo it.' : undefined,
    tripped: !tripped ? 'Pick what tripped you up, or Nothing.' : undefined,
  }
  const shown = (key: keyof typeof errors) => (submitted ? errors[key] : undefined)
  const invalid = Object.values(errors).some(Boolean)

  // Nothing and the tags rule each other out; clearing every chip leaves it unanswered
  function pickTripped(next: string[]) {
    if (next.includes(NOTHING) && tripped?.length !== 0) return setTripped([])
    const trips = next.filter((value): value is Trip => value !== NOTHING)
    setTripped(trips.length ? trips : null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setSubmitted(true)
    if (invalid || !durationSec || !outcome || !confidence || !tripped) return
    onSubmit({
      // the input has minute precision; only send a start time when it was edited
      started_at: startedAt === initialStart ? undefined : new Date(startedAt).toISOString(),
      duration_sec: durationSec,
      outcome,
      confidence,
      tripped,
      code: code.trim() ? code : null,
      language: code.trim() ? language : null,
      notes_md: notes.trim() || null,
    })
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-8">
      {/* three equal columns: the start's day and time, then time taken */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Field label="Started" error={shown('startedAt')}>
            {(props) => (
              <div className="grid grid-cols-2 gap-4">
                <DatePicker
                  {...props}
                  required
                  value={startedAt.slice(0, 10)}
                  onChange={(day) => setStartedAt(`${day}T${startedAt.slice(11)}`)}
                />
                <Input
                  type="time"
                  aria-label="Start time"
                  value={startedAt.slice(11)}
                  onChange={(e) => setStartedAt(`${startedAt.slice(0, 10)}T${e.target.value}`)}
                />
              </div>
            )}
          </Field>
        </div>
        <Field
          label="Time taken"
          hint={duration === null && initial.fromTimer ? 'From the timer.' : undefined}
          error={shown('duration')}
        >
          {(props) => (
            <Input
              {...props}
              spellCheck={false}
              autoComplete="off"
              placeholder="0:25:00"
              value={duration ?? toHms(initial.durationSec)}
              onChange={(e) => setDuration(e.target.value)}
              // tidy "25" or "25:30" into h:mm:ss once typing is done
              onBlur={() => duration && durationSec && setDuration(toHms(durationSec))}
              className="tabular-nums"
            />
          )}
        </Field>
      </div>

      <div className="grid gap-4">
        <Field label="How did it go?" hint={describe(OUTCOMES, outcome)} error={shown('outcome')}>
          {(props) => (
            // four long labels: two rows on phones
            <Segmented
              {...props}
              options={OUTCOMES}
              value={outcome}
              onValueChange={setOutcome}
              className="max-sm:grid max-sm:h-auto max-sm:grid-cols-2 max-sm:[&>*]:h-9"
            />
          )}
        </Field>
        <Field
          label="Could you solve it again next week without help?"
          hint={describe(CONFIDENCES, confidence)}
          error={shown('confidence')}
        >
          {(props) => (
            // ¾ width: its three options match the four above in size and line up under them
            <Segmented {...props} options={CONFIDENCES} value={confidence} onValueChange={setConfidence} className="sm:w-3/4" />
          )}
        </Field>
        <Field label="What tripped you up?" error={shown('tripped')}>
          {(props) => (
            <Chips
              {...props}
              options={TRIP_CHOICES}
              value={tripped?.length === 0 ? [NOTHING] : (tripped ?? [])}
              onValueChange={pickTripped}
            />
          )}
        </Field>
        {notesOpen ? (
          <section className="grid gap-1.5">
            <h2 className="text-label text-ink-muted">Notes</h2>
            <NotesEditor
              initialValue={draft.notes ?? initial.notesMd ?? ''}
              onChange={setNotes}
              label="Notes"
              autofocus={!notes}
            />
          </section>
        ) : (
          <Button variant="ghost" onClick={() => setNotesOpen(true)} className="-ml-3 justify-self-start">
            <PlusIcon />
            Add a note
          </Button>
        )}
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
  )
}
