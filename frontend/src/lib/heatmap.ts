import { type RefObject, useLayoutEffect, useState } from 'react'

const CELL = 14
export const GAP = 4
export const DAY_NAMES = 32 // the Mon / Wed / Fri column
const MAX_WEEKS = 52 // the stats cover a year
export const MAX_CELL = 16 // past a year's worth of width, squares stop growing

/** How many weeks fit across the element at about 14px a square, so a wider panel shows a longer range,
 *  and the square that fills it. */
export function useWeeksThatFit(ref: RefObject<HTMLElement | null>) {
  const [fit, setFit] = useState({ weeks: 0, cell: CELL })
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const measure = () => {
      const room = box.clientWidth - DAY_NAMES
      const weeks = Math.max(1, Math.min(MAX_WEEKS, Math.floor(room / (CELL + GAP))))
      // whole pixels: fractional squares blur their edges, so the gaps look uneven
      setFit({ weeks, cell: Math.min(MAX_CELL, Math.floor(room / weeks) - GAP) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [ref])
  return fit
}
