import { useState, type ReactNode } from 'react'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Field } from '../components/ui/field'
import { Input } from '../components/ui/input'
import { Textarea } from '../components/ui/textarea'
import { CloseIcon } from '../components/ui/icons'
import { Panel } from '../components/ui/panel'
import { Segmented } from '../components/ui/segmented'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Stat } from '../components/ui/stat'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useToast } from '../components/ui/use-toast'

const languages = [
  { value: 'python', label: 'Python' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
]
const languageItems = languages.map((l) => (
  <SelectItem key={l.value} value={l.value}>
    {l.label}
  </SelectItem>
))
const results = [
  { value: 'solved', label: 'Solved' },
  { value: 'partial', label: 'Partly' },
  { value: 'unsolved', label: "Didn't solve" },
]
const help = [
  { value: 'none', label: 'None' },
  { value: 'hint', label: 'Hint or notes' },
  { value: 'ai', label: 'AI' },
  { value: 'solution', label: 'Solution' },
]
const rows = [
  { id: 1, title: 'Two Sum', difficulty: 'easy', ac: 58.0, attempts: 3, best: 100 },
  { id: 2, title: 'Add Two Numbers', difficulty: 'medium', ac: 49.5, attempts: 1, best: 45 },
  { id: 56, title: 'Merge Intervals', difficulty: 'medium', ac: 49.0, attempts: 0, best: null },
  { id: 4, title: 'Median of Two Sorted Arrays', difficulty: 'hard', ac: 44.6, attempts: 2, best: 25 },
] as const

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-hairline py-8 first:border-t-0 first:pt-0">
      <h2 className="mb-5 text-section text-ink">{title}</h2>
      {children}
    </section>
  )
}

export default function DevUi() {
  const toast = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [language, setLanguage] = useState<string>()
  const [result, setResult] = useState('solved')
  const [helpUsed, setHelpUsed] = useState<string>()

  return (
    <Page title="Components">
      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Log attempt</Button>
          <Button>Copy for LLM</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Delete attempt</Button>
          <Button variant="primary" disabled>
            Log attempt
          </Button>
          <Button variant="ghost" size="icon" aria-label="Close">
            <CloseIcon />
          </Button>
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid max-w-xl gap-4">
          <Field label="Problem title" hint="Shown in lists and exports.">
            {(props) => <Input {...props} defaultValue="Two Sum" />}
          </Field>
          <Field label="LeetCode URL">
            {(props) => <Input {...props} placeholder="https://leetcode.com/problems/…" />}
          </Field>
          <Field label="Duration" error="Enter minutes as a number, like 18.">
            {(props) => <Input {...props} defaultValue="eighteen" />}
          </Field>
          <Field label="Date">
            {(props) => <Input {...props} defaultValue="2026-10-10" disabled />}
          </Field>
          <Field label="Where did you struggle?" hint="Optional.">
            {(props) => <Textarea {...props} placeholder="Shrinking the window when a character repeats" />}
          </Field>
        </div>
      </Section>

      <Section title="Select">
        <div className="grid max-w-xl gap-4">
          <Field label="Language">
            {(props) => (
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger {...props}>
                  <SelectValue placeholder="Choose a language" />
                </SelectTrigger>
                <SelectContent>{languageItems}</SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Language" error="Choose the language you solved it in.">
            {(props) => (
              <Select>
                <SelectTrigger {...props}>
                  <SelectValue placeholder="Choose a language" />
                </SelectTrigger>
                <SelectContent>{languageItems}</SelectContent>
              </Select>
            )}
          </Field>
        </div>
      </Section>

      <Section title="Segmented">
        <div className="grid max-w-xl gap-4">
          <Field label="Result">
            {(props) => <Segmented {...props} options={results} value={result} onValueChange={setResult} />}
          </Field>
          <Field label="Help" error="Pick the most help you used.">
            {(props) => <Segmented {...props} options={help} value={helpUsed} onValueChange={setHelpUsed} />}
          </Field>
        </div>
      </Section>

      <Section title="Difficulty and stats">
        <div className="flex gap-6">
          <DifficultyTag difficulty="easy" />
          <DifficultyTag difficulty="medium" />
          <DifficultyTag difficulty="hard" />
        </div>
        <div className="mt-8 flex flex-wrap gap-x-12 gap-y-6">
          <Stat value={42} label="Problems solved" />
          <Stat value={118} label="Attempts" />
          <Stat value={6} label="Day streak" />
          <Stat value="18m" label="Median time, medium" />
        </div>
      </Section>

      <Section title="Panel">
        <Panel className="max-w-xl">
          <p className="text-prose text-ink-muted">
            Used for distinct objects only — the attempt form, the code editor, a transcript. Lists and tables sit
            directly on the canvas.
          </p>
        </Panel>
      </Section>

      <Section title="Table">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16 max-md:w-10">#</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="w-28 max-md:w-auto">Difficulty</TableHead>
              <TableHead className="w-28 text-right max-md:hidden">Acceptance</TableHead>
              <TableHead className="w-24 text-right max-md:hidden">Attempts</TableHead>
              <TableHead className="w-24 text-right max-md:w-auto">Best</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} onClick={() => toast(`Opened ${row.title}`)}>
                <TableCell className="text-ink-subtle">{row.id}</TableCell>
                <TableCell className="text-ink">{row.title}</TableCell>
                <TableCell>
                  <DifficultyTag difficulty={row.difficulty} />
                </TableCell>
                <TableCell className="text-right text-ink-subtle max-md:hidden">{row.ac.toFixed(1)}%</TableCell>
                <TableCell className="text-right text-ink-muted max-md:hidden">{row.attempts}</TableCell>
                <TableCell className="text-right text-ink-muted">{row.best ?? '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      <Section title="Empty state">
        <EmptyState
          message="No attempts yet. Start one from any problem."
          action={<Button variant="primary">Browse problems</Button>}
        />
      </Section>

      <Section title="Dialog and toast">
        <div className="flex gap-3">
          <Button variant="danger" onClick={() => setDialogOpen(true)}>
            Delete attempt
          </Button>
          <Button onClick={() => toast('Attempt logged')}>Show toast</Button>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete this attempt?</DialogTitle>
              <DialogDescription>This removes the attempt, its recording and transcript. It can't be undone.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setDialogOpen(false)
                  toast('Attempt deleted')
                }}
              >
                Delete attempt
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Section>
    </Page>
  )
}
