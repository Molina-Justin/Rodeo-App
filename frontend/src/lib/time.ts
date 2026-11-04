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

/** 1110 -> "0:18:30", always with hours, for a typed duration */
export function toHms(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** "1:05:30" -> 3930, "25:30" -> 1530 (m:ss), "25" -> 1500 (minutes); null when it doesn't parse */
export function parseDuration(text: string) {
  const parts = text.trim().split(':')
  if (parts.length > 3 || !parts.every((part) => /^\d+$/.test(part))) return null
  const [first, ...rest] = parts.map(Number)
  if (rest.some((n) => n >= 60)) return null
  return rest.length ? rest.reduce((total, n) => total * 60 + n, first) : first * 60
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

/** A calendar date with no time zone, "2026-10-05" <-> local midnight */
export function fromDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const toDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** "2026-10-05" -> "Oct 5" */
export const formatDay = (day: string) => fromDay(day).toLocaleDateString([], { month: 'short', day: 'numeric' })

export const formatDue = ({ due, days_late: late }: { due: string; days_late: number }) =>
  late === 0 ? 'Due today' : `Due ${formatDay(due)} · ${late} ${late === 1 ? 'day' : 'days'} late`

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
