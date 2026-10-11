import type { HTMLAttributes, TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react'
import { cx } from '../../lib/cx'

// -mx-3 lets row hover extend past the text while text stays on the page's left edge.
export function Table({ className, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cx('-mx-3 w-[calc(100%+1.5rem)] border-collapse', className)} {...props} />
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cx(
        'sticky top-0 z-10 h-10 border-b border-hairline bg-canvas px-3 text-left text-label text-ink-subtle max-md:top-14',
        className,
      )}
      {...props}
    />
  )
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cx('h-10 border-b border-hairline px-3', className)} {...props} />
}

export function Tr({ className, onClick, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      onClick={onClick}
      className={cx(
        'transition-colors duration-120 ease-out',
        onClick && 'cursor-pointer hover:bg-surface-1',
        className,
      )}
      {...props}
    />
  )
}
