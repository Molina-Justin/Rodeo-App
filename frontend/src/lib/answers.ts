import type { Schemas } from '../api/client'

export type Result = Schemas['Result']
export type Help = Schemas['Help']
export type Feel = Schemas['Feel']

export const RESULTS: { value: Result; label: string }[] = [
  { value: 'solved', label: 'Solved' },
  { value: 'partial', label: 'Partly' },
  { value: 'unsolved', label: "Didn't solve" },
]
export const HELPS: { value: Help; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'hint', label: 'Hint or notes' },
  { value: 'ai', label: 'AI' },
  { value: 'solution', label: 'Solution' },
]
export const FEELS: { value: Feel; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'ok', label: 'OK' },
  { value: 'hard', label: 'Hard' },
]

export const labelOf = <T extends string>(options: { value: T; label: string }[], value: T | null | undefined) =>
  options.find((option) => option.value === value)?.label ?? '—'
