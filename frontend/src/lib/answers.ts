import type { Schemas } from '../api/client'

export type Outcome = Schemas['Outcome']
export type Confidence = Schemas['Confidence']
export type Trip = Schemas['Trip']

type Choice<T> = { value: T; label: string; description?: string }

export const OUTCOMES: Choice<Outcome>[] = [
  { value: 'alone', label: 'Solved on my own', description: 'Got a working solution without hints, notes or a solution.' },
  {
    value: 'hint',
    label: 'Solved with help',
    description: 'Got a working solution using hints or reminders, without seeing the full solution.',
  },
  { value: 'solution', label: 'Used a solution', description: 'Got a working solution after seeing the full approach or code.' },
  { value: 'unfinished', label: "Didn't finish", description: 'Stopped without a working solution.' },
]
export const CONFIDENCES: Choice<Confidence>[] = [
  { value: 'yes', label: 'Yes', description: 'I could solve it from scratch.' },
  { value: 'probably', label: 'Probably', description: 'I remember the approach, but some details are shaky.' },
  { value: 'not_yet', label: 'Not yet', description: "I'd need hints, notes or another look at the solution." },
]
export const TRIPS: Choice<Trip>[] = [
  { value: 'understanding', label: 'Understanding the problem' },
  { value: 'approach', label: 'Finding the approach' },
  { value: 'edge_cases', label: 'Edge cases' },
  { value: 'bugs', label: 'Writing the code' },
  { value: 'complexity', label: 'Time or space complexity' },
  { value: 'time', label: 'Finishing in time' },
]

/** The picked choice's explanation, shown under its question. */
export const describe = <T extends string>(choices: Choice<T>[], value: T | undefined) =>
  choices.find((choice) => choice.value === value)?.description

export const labelOf = <T extends string>(options: { value: T; label: string }[], value: T | null | undefined) =>
  options.find((option) => option.value === value)?.label ?? '—'
