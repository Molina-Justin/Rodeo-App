import { useEffect, useState } from 'react'

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

/** 75 -> "1:15", 3725 -> "1:02:05" */
export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** ISO instant -> "YYYY-MM-DDTHH:mm" in local time, for <input type="datetime-local"> */
export function toLocalInput(iso: string) {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const yearIfOld = (date: Date) => (date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric')

/** "Oct 11", or "Oct 11, 2025" outside this year */
export const formatDate = (iso: string) => {
  const date = new Date(iso)
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: yearIfOld(date) })
}

/** A calendar date with no time zone, "2026-10-05" -> "Oct 5" */
export function formatDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

/** "Oct 11, 7:56 AM", with the year outside this one */
export const formatDateTime = (iso: string) => {
  const date = new Date(iso)
  return date.toLocaleString([], { month: 'short', day: 'numeric', year: yearIfOld(date), hour: 'numeric', minute: '2-digit' })
}

/** 21 -> "21s", 1120 -> "18m", 3900 -> "1h 5m" */
export function formatDuration(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`
  const minutes = Math.round(seconds / 60)
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
