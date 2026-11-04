import type { HTMLAttributes } from 'react'
import { cx } from '../../lib/cx'

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-lg border border-hairline bg-surface-1 p-5 shadow-lift', className)}
      {...props}
    />
  )
}
