import type { ReactNode } from 'react'

export function Stat({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div>
      <div className="text-stat text-ink">{value}</div>
      <div className="mt-1 text-caption text-ink-subtle">{label}</div>
    </div>
  )
}
