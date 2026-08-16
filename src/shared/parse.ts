import type { Repeat } from './types'
import { MINUTE } from './time'

export interface ParsedQuickAdd {
  /** The reminder text with the time phrases stripped out. */
  text: string
  dueAt: number
  repeat: Repeat
  /** The phrases we consumed, so the UI can show what it understood. */
  matched: string[]
  /** True when no time phrase was found and we fell back to the default offset. */
  usedDefault: boolean
  /** Set when something looked like a time but wasn't valid, e.g. "at 25pm". */
  warning: string | null
}

/** With no time phrase at all, a quick-add lands this far in the future. */
export const DEFAULT_OFFSET_MINUTES = 15

const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6
}

interface Range {
  start: number
  end: number
}

interface TimeOfDay {
  hour: number
  minute: number
  /** True when the user wrote am/pm explicitly, so we must not second-guess it. */
  explicit: boolean
}

/**
 * A deliberately small natural-language parser for the quick-add bar.
 *
 * The rule that matters: **a bare number is never a time.** A number only reads
 * as a clock time when something marks it as one — an `at`/`@` in front, an
 * `am`/`pm` behind, or an `H:MM` colon. Without that rule "buy 2 apples at 5pm"
 * parses the 2 as 2 o'clock and quietly eats it out of your text.
 *
 * Recognised shapes:
 *   "stretch in 20m"              -> one-off, now + 20 minutes
 *   "call mum at 6pm" / "6pm"     -> one-off, today (or tomorrow) at 18:00
 *   "deploy at 18:30"             -> 24-hour times
 *   "lunch at noon" / "midnight"  -> named times
 *   "standup daily at 9:15"       -> daily at 09:15
 *   "review every friday at 4pm"  -> weekly on Friday at 16:00
 *   "pay rent tomorrow at 10am"   -> one-off tomorrow at 10:00
 *
 * Anything it doesn't understand stays in the reminder text rather than being
 * guessed at, and an invalid time never removes what you typed.
 */
export function parseQuickAdd(input: string, now = Date.now()): ParsedQuickAdd {
  const lower = input.toLowerCase()
  const ranges: Range[] = []
  const matched: string[] = []
  let warning: string | null = null

  /** Run a pattern; on a hit, record its span so it can be cut from the text. */
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(lower)
    if (!m) return null
    ranges.push({ start: m.index, end: m.index + m[0].length })
    matched.push(m[0].trim())
    return m
  }

  /** Test a pattern without consuming it — used to validate before committing. */
  const peek = (re: RegExp): RegExpExecArray | null => re.exec(lower)

  let repeat: Repeat = 'none'
  let weekday: number | null = null

  // --- recurrence -----------------------------------------------------------
  const everyWeekday = take(
    /\bevery\s+(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thu|friday|fri|saturday|sat)\b/
  )
  if (everyWeekday) {
    repeat = 'weekly'
    weekday = WEEKDAYS[everyWeekday[1]]
  } else if (take(/\b(every\s*day|everyday|daily)\b/)) {
    repeat = 'daily'
  } else if (take(/\b(every\s*week|weekly)\b/)) {
    repeat = 'weekly'
  }

  // --- day ------------------------------------------------------------------
  let dayOffset = 0
  let tonight = false
  if (take(/\btomorrow\b/)) dayOffset = 1
  else if (take(/\btonight\b/)) tonight = true
  else take(/\btoday\b/)

  if (weekday === null) {
    const onWeekday = take(
      /\b(?:on\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/
    )
    if (onWeekday) weekday = WEEKDAYS[onWeekday[1]]
  }

  // --- relative offset ------------------------------------------------------
  const rel = take(/\b(?:in|after)\s+(\d+)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d)\b/)
  if (rel) {
    const n = parseInt(rel[1], 10)
    const unit = rel[2][0] // 'm' | 'h' | 'd'
    const ms = unit === 'm' ? n * MINUTE : unit === 'h' ? n * 60 * MINUTE : n * 1440 * MINUTE
    return {
      text: stripRanges(input, ranges),
      dueAt: now + ms,
      repeat,
      matched,
      usedDefault: false,
      warning: null
    }
  }

  // --- absolute time --------------------------------------------------------
  // Ordered most-specific first. Each candidate is validated *before* being
  // consumed, so a nonsense time leaves the user's words alone.
  let time: TimeOfDay | null = null

  const named = peek(/\b(noon|midday|midnight)\b/)
  if (named) {
    take(/\b(noon|midday|midnight)\b/)
    time = { hour: named[1] === 'midnight' ? 0 : 12, minute: 0, explicit: true }
  }

  if (!time) {
    // "at 6", "at 6:30", "at 6pm", "@ 6.30pm"
    const at = peek(/\b(?:at|@)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/)
    if (at) {
      const parsed = toTimeOfDay(at[1], at[2], at[3])
      if (parsed) {
        take(/\b(?:at|@)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/)
        time = parsed
      } else {
        warning = `"${at[0].trim()}" isn't a valid time`
      }
    }
  }

  if (!time) {
    // "6pm", "6:30 pm" — the am/pm is what makes it a time.
    const mer = peek(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/)
    if (mer) {
      const parsed = toTimeOfDay(mer[1], mer[2], mer[3])
      if (parsed) {
        take(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/)
        time = parsed
      } else {
        warning = `"${mer[0].trim()}" isn't a valid time`
      }
    }
  }

  if (!time) {
    // "18:30" — the colon is what makes it a time.
    const colon = peek(/\b(\d{1,2}):(\d{2})\b/)
    if (colon) {
      const parsed = toTimeOfDay(colon[1], colon[2], undefined)
      if (parsed) {
        take(/\b(\d{1,2}):(\d{2})\b/)
        time = parsed
      } else {
        warning = `"${colon[0]}" isn't a valid time`
      }
    }
  }

  const text = stripRanges(input, ranges)

  if (!time && tonight) time = { hour: 20, minute: 0, explicit: true }

  const hasDayPhrase = dayOffset > 0 || weekday !== null || tonight
  if (!time && !hasDayPhrase && repeat === 'none') {
    return {
      text,
      dueAt: now + DEFAULT_OFFSET_MINUTES * MINUTE,
      repeat,
      matched,
      usedDefault: true,
      warning
    }
  }

  const d = new Date(now)
  if (time) {
    let hour = time.hour
    // A bare "at 7" almost always means the evening, not 7am tomorrow. Only
    // applied when the user gave no am/pm, and never to 0 or 8–12.
    if (!time.explicit && hour >= 1 && hour <= 7) hour += 12
    d.setHours(hour, time.minute, 0, 0)
  } else {
    // A recurring or named day with no time at all: 9am.
    d.setHours(9, 0, 0, 0)
  }

  if (weekday !== null) {
    const delta = (weekday - d.getDay() + 7) % 7
    d.setDate(d.getDate() + delta)
  } else if (dayOffset > 0) {
    d.setDate(d.getDate() + dayOffset)
  }

  // Still in the past? Roll forward by one unit of whatever cadence applies.
  if (d.getTime() <= now) {
    d.setDate(d.getDate() + (weekday !== null || repeat === 'weekly' ? 7 : 1))
  }

  return { text, dueAt: d.getTime(), repeat, matched, usedDefault: false, warning }
}

function toTimeOfDay(
  rawHour: string,
  rawMinute: string | undefined,
  meridiem: string | undefined
): TimeOfDay | null {
  let hour = parseInt(rawHour, 10)
  const minute = rawMinute ? parseInt(rawMinute, 10) : 0
  if (!Number.isFinite(hour) || minute > 59) return null

  if (meridiem) {
    // 13pm is not a time; 12am/12pm are the usual special cases.
    if (hour < 1 || hour > 12) return null
    if (meridiem === 'pm' && hour < 12) hour += 12
    if (meridiem === 'am' && hour === 12) hour = 0
  } else if (hour > 23) {
    return null
  }

  return { hour, minute, explicit: Boolean(meridiem) }
}

function stripRanges(input: string, ranges: Range[]): string {
  if (ranges.length === 0) return input.trim()
  const sorted = [...ranges].sort((a, b) => b.start - a.start)
  let out = input
  for (const r of sorted) out = out.slice(0, r.start) + ' ' + out.slice(r.end)
  return out
    .replace(/\s+/g, ' ')
    .replace(/[\s,]+$/, '')
    .replace(/\s+(?:at|@|on|by)$/i, '')
    .trim()
}
