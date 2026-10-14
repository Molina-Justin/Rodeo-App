import { type RefObject, useLayoutEffect, useState } from 'react'

const CELL = 14
export const GAP = 4
export const DAY_NAMES = 32 // the Mon / Wed / Fri column
const MAX_WEEKS = 52 // the stats cover a year
export const MAX_CELL = 16 // past a year's worth of width, squares stop growing

/** How many weeks fit across the element at about 14px a square, so a wider panel shows a longer range. */
export function useWeeksThatFit(ref: RefObject<HTMLElement | null>) {
  const [weeks, setWeeks] = useState(0)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const fit = () => setWeeks(Math.max(1, Math.min(MAX_WEEKS, Math.floor((box.clientWidth - DAY_NAMES) / (CELL + GAP)))))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [ref])
  return weeks
}
