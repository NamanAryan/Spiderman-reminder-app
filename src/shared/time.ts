import type { Reminder, Repeat } from './types'

export const MINUTE = 60_000
export const DAY = 24 * 60 * MINUTE
export const WEEK = 7 * DAY

/** The moment this reminder should actually fire next — a snooze wins over the schedule. */
export function nextFireTime(r: Reminder): number {
  return r.snoozedUntil ?? r.dueAt
}

export function isDue(r: Reminder, now = Date.now()): boolean {
  if (r.completed) return false
  return nextFireTime(r) <= now
}

/**
 * Advance a recurring due date to the next occurrence strictly in the future.
 * Loops so that a reminder missed while the machine was off doesn't fire N times in a row.
 * Uses calendar arithmetic for daily/weekly so DST shifts keep the wall-clock time stable.
 */
export function advanceRecurring(dueAt: number, repeat: Repeat, now = Date.now()): number {
  if (repeat === 'none') return dueAt
  const step = repeat === 'daily' ? 1 : 7
  const d = new Date(dueAt)
  // Guard against a pathological loop if the stored date is far in the past.
  for (let i = 0; i < 4000 && d.getTime() <= now; i++) {
    d.setDate(d.getDate() + step)
  }
  return d.getTime()
}

const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

/** "in 12 minutes" / "3 hours ago" — used in the list and the quick-add preview. */
export function relativeTime(ts: number, now = Date.now()): string {
  const diff = ts - now
  const abs = Math.abs(diff)
  if (abs < MINUTE) return diff >= 0 ? 'in a moment' : 'just now'
  if (abs < 60 * MINUTE) return RELATIVE.format(Math.round(diff / MINUTE), 'minute')
  if (abs < DAY) return RELATIVE.format(Math.round(diff / (60 * MINUTE)), 'hour')
  if (abs < WEEK) return RELATIVE.format(Math.round(diff / DAY), 'day')
  return RELATIVE.format(Math.round(diff / WEEK), 'week')
}

/**
 * A snooze length as "45m" / "1h" / "1h 30m" / "1d". Terse because it has to fit
 * inside the popup's narrow pills as well as the Settings list.
 */
export function formatSnooze(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  if (minutes % 1440 === 0) return `${minutes / 1440}d`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** epoch ms -> value for <input type="datetime-local">, in *local* time. */
export function toLocalInputValue(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`
}

export function fromLocalInputValue(value: string): number {
  // `new Date('2025-01-01T09:00')` is parsed as local time, which is what we want.
  return new Date(value).getTime()
}

export function repeatLabel(repeat: Repeat): string {
  return repeat === 'none' ? 'One-off' : repeat === 'daily' ? 'Daily' : 'Weekly'
}

// --- day keys ---------------------------------------------------------------

/** Local calendar day as `YYYY-MM-DD`. Todos are filed under this. */
export function dayKey(ts: number = Date.now()): string {
  const d = new Date(ts)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Midnight at the start of a day key, in local time. */
export function dayKeyStart(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

/**
 * The day key `delta` calendar days from this one. Calendar arithmetic rather
 * than adding DAY in milliseconds, so walking a streak backwards doesn't skip or
 * repeat a day across a DST boundary.
 */
export function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + delta)
  return dayKey(date.getTime())
}

export function formatDayLabel(key: string, now: number = Date.now()): string {
  const today = dayKey(now)
  if (key === today) return 'Today'
  if (key === dayKey(now - DAY)) return 'Yesterday'
  return new Date(dayKeyStart(key)).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  })
}

// --- work hours -------------------------------------------------------------

export function minutesOfDay(ts: number = Date.now()): number {
  const d = new Date(ts)
  return d.getHours() * 60 + d.getMinutes()
}

/** "10:00" for an <input type="time">. */
export function toTimeInput(minutes: number): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

export function fromTimeInput(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

export function formatWorkHours(start: number, end: number): string {
  const label = (mins: number): string => {
    const d = new Date()
    d.setHours(Math.floor(mins / 60), mins % 60, 0, 0)
    return formatTime(d.getTime())
  }
  return `${label(start)} to ${label(end)}`
}

/** Handles ranges that wrap past midnight (end <= start). */
export function withinWorkHours(ts: number, start: number, end: number): boolean {
  const now = minutesOfDay(ts)
  if (start === end) return false
  return start < end ? now >= start && now < end : now >= start || now < end
}
