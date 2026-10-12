import { useEffect, useState, type FormEvent } from 'react'
import type { Schemas } from '../api/client'
import { CONFIDENCES, OUTCOMES, TRIPS, type Confidence, type Outcome, type Trip } from '../lib/answers'
import { readStorage, writeStorage } from '../lib/storage'
import { formatClock, toLocalInput } from '../lib/time'
import { CodeEditor } from './editors/code-editor'
import { LANGUAGES } from './editors/languages'
import { NotesEditor } from './editors/notes-editor'
import { Button } from './ui/button'
import { Chips } from './ui/chips'
import { Field } from './ui/field'
import { PlusIcon } from './ui/icons'
import { Input } from './ui/input'
import { Textarea } from './ui/textarea'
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
  note?: string | null
  code?: string | null
  language?: string | null
  notesMd?: string | null
}

const NOTHING = 'nothing'
const TRIP_CHOICES = [...TRIPS, { value: NOTHING, label: 'Nothing' }]

type Draft = {
  startedAt: string
  minutes: string | null
  outcome?: Outcome
  confidence?: Confidence
  tripped: Trip[] | null
  note: string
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
  const [outcome, setOutcome] = useState(draft.outcome ?? initial.outcome ?? undefined)
  const [confidence, setConfidence] = useState(draft.confidence ?? initial.confidence ?? undefined)
  // null: not answered yet; []: Nothing
  const [tripped, setTripped] = useState<Trip[] | null>(draft.tripped ?? initial.tripped ?? null)
  const [note, setNote] = useState(draft.note ?? initial.note ?? '')
  // the note hides behind a link until it's wanted
  const [noteOpen, setNoteOpen] = useState(!!note)
  const [code, setCode] = useState(draft.code ?? initial.code ?? '')
  const [language, setLanguage] = useState(draft.language ?? initial.language ?? readStorage('rodeo.language') ?? 'python')
  const [notes, setNotes] = useState(draft.notes ?? initial.notesMd ?? '')
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (draftKey)
      writeStorage(draftKey, JSON.stringify({ startedAt, minutes, outcome, confidence, tripped, note, code, language, notes }))
  }, [draftKey, startedAt, minutes, outcome, confidence, tripped, note, code, language, notes])

  const errors = {
    minutes: minutes !== null && !(Number(minutes) >= 1) ? 'Enter at least 1 minute.' : undefined,
    startedAt: !startedAt ? 'Pick when you started.' : undefined,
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
    if (invalid || !outcome || !confidence || !tripped) return
    onSubmit({
      // the input has minute precision; only send a start time when it was edited
      started_at: startedAt === initialStart ? undefined : new Date(startedAt).toISOString(),
      duration_sec: minutes === null ? initial.durationSec : Math.round(Number(minutes) * 60),
      outcome,
      confidence,
      tripped,
      note: note.trim() || null,
      code: code.trim() ? code : null,
      language: code.trim() ? language : null,
      notes_md: notes.trim() || null,
    })
  }

  return (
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
        <Field label="How did it go?" error={shown('outcome')}>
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
        <Field label="Could you redo it cold, say next week?" error={shown('confidence')}>
          {(props) => <Segmented {...props} options={CONFIDENCES} value={confidence} onValueChange={setConfidence} />}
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
        {noteOpen ? (
          <Field label="Note" hint="Optional.">
            {(props) => (
              <Textarea
                {...props}
                autoFocus={!note}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Shrinking the window when a character repeats"
              />
            )}
          </Field>
        ) : (
          <Button variant="ghost" onClick={() => setNoteOpen(true)} className="-ml-3 justify-self-start">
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
  )
}
