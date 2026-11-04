import type { ReactNode } from 'react'

export function Stat({ value, label, className }: { value: ReactNode; label: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="text-stat whitespace-nowrap text-ink">{value}</div>
      <div className="mt-1 text-caption text-ink-subtle">{label}</div>
    </div>
  )
}
