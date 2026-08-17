import type { HistoryEntry, Todo } from './types'
import { dayKey, shiftDay } from './time'

/**
 * Streaks and the numbers behind the stats widget, derived from the todos and
 * history that are already stored rather than kept as counters.
 *
 * Deriving costs a pass over the data on each render, but a stored counter has
 * to be correct after every edit, delete, carry-over and midnight rollover —
 * and it silently rots the first time one of those paths forgets to update it.
 * The lists here are small (todos are per-day, history is capped at 500).
 */

/** One calendar day's todo tally. Days with no todos never get a record. */
export interface DayRecord {
  day: string
  total: number
  done: number
  /** Every todo filed under this day was completed. */
  cleared: boolean
}

export interface Streak {
  /** Consecutive cleared days ending today, or ending yesterday if today is still open. */
  current: number
  /** Best run ever recorded. */
  longest: number
  /** Today had at least one todo and all of them are done. */
  todayCleared: boolean
  /**
   * There's a run going and today would end it — something is still open, or
   * nothing has been added yet. Drives the "keep it alive" nudge in the widget.
   */
  atRisk: boolean
}

export interface Stats {
  streak: Streak
  todayDone: number
  todayTotal: number
  /** Todos completed over the last seven days, today included. */
  weekDone: number
  /** Every todo ever completed that's still on record. */
  totalDone: number
  /** Reminders marked done, from history. */
  remindersDone: number
  /** Times anything was snoozed, from history. */
  snoozes: number
  /** Days with a record, i.e. days you actually used the app. */
  daysTracked: number
}

/** Todos grouped into per-day tallies, oldest first. */
export function dayRecords(todos: Todo[]): DayRecord[] {
  const byDay = new Map<string, { total: number; done: number }>()

  for (const todo of todos) {
    const tally = byDay.get(todo.day) ?? { total: 0, done: 0 }
    tally.total++
    if (todo.completed) tally.done++
    byDay.set(todo.day, tally)
  }

  return [...byDay.entries()]
    .map(([day, { total, done }]) => ({ day, total, done, cleared: total > 0 && done === total }))
    .sort((a, b) => a.day.localeCompare(b.day))
}

/**
 * A streak is consecutive calendar days on which you cleared the list.
 *
 * A day with no todos at all breaks it rather than being skipped: the streak
 * means "days you finished what you set out to do", and a day you never opened
 * the app isn't one of those. Today is the exception — it's still in progress,
 * so an unfinished today leaves yesterday's run standing until midnight.
 */
export function computeStreak(todos: Todo[], today: string = dayKey()): Streak {
  const records = dayRecords(todos)
  const cleared = new Set(records.filter((r) => r.cleared).map((r) => r.day))
  const todayCleared = cleared.has(today)

  // Start at today if it's already cleared, otherwise yesterday — an open today
  // hasn't broken anything yet.
  let cursor = todayCleared ? today : shiftDay(today, -1)
  let current = 0
  while (cleared.has(cursor)) {
    current++
    cursor = shiftDay(cursor, -1)
  }

  return {
    current,
    longest: longestRun(records),
    todayCleared,
    atRisk: current > 0 && !todayCleared
  }
}

/** Longest run of consecutive cleared days anywhere in the record. */
function longestRun(records: DayRecord[]): number {
  let longest = 0
  let run = 0
  let previous: string | null = null

  for (const record of records) {
    if (!record.cleared) {
      run = 0
      previous = record.day
      continue
    }
    run = previous !== null && shiftDay(previous, 1) === record.day ? run + 1 : 1
    if (run > longest) longest = run
    previous = record.day
  }
  return longest
}

export function computeStats(
  todos: Todo[],
  history: HistoryEntry[],
  today: string = dayKey()
): Stats {
  const records = dayRecords(todos)
  const todayRecord = records.find((r) => r.day === today)

  // Seven days inclusive of today, by day key rather than a timestamp window, so
  // "this week" lines up with the days the list is filed under.
  const weekStart = shiftDay(today, -6)
  const weekDone = records
    .filter((r) => r.day >= weekStart && r.day <= today)
    .reduce((sum, r) => sum + r.done, 0)

  return {
    streak: computeStreak(todos, today),
    todayDone: todayRecord?.done ?? 0,
    todayTotal: todayRecord?.total ?? 0,
    weekDone,
    totalDone: records.reduce((sum, r) => sum + r.done, 0),
    remindersDone: history.filter((h) => h.action === 'done').length,
    snoozes: history.filter((h) => h.action === 'snoozed').length,
    daysTracked: records.length
  }
}

/** "3 days" / "1 day" — the streak figure reads as a count, not a bare number. */
export function streakLabel(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`
}
