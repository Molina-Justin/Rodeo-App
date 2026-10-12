import type { Schemas } from '../api/client'

export type Outcome = Schemas['Outcome']
export type Confidence = Schemas['Confidence']
export type Trip = Schemas['Trip']

export const OUTCOMES: { value: Outcome; label: string }[] = [
  { value: 'alone', label: 'Solved it alone' },
  { value: 'hint', label: 'With a hint' },
  { value: 'solution', label: 'Saw the solution' },
  { value: 'unfinished', label: "Didn't finish" },
]
export const CONFIDENCES: { value: Confidence; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'probably', label: 'Probably' },
  { value: 'not_yet', label: 'Not yet' },
]
export const TRIPS: { value: Trip; label: string }[] = [
  { value: 'approach', label: 'The approach' },
  { value: 'edge_cases', label: 'Edge cases' },
  { value: 'bugs', label: 'Bugs' },
  { value: 'complexity', label: 'Complexity' },
  { value: 'time', label: 'Ran out of time' },
]

export const labelOf = <T extends string>(options: { value: T; label: string }[], value: T | null | undefined) =>
  options.find((option) => option.value === value)?.label ?? '—'
