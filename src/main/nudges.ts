import cron, { type ScheduledTask } from 'node-cron'
import * as db from './db'
import { enqueue } from './popup'
import { MINUTE, withinWorkHours } from '../shared/time'

/**
 * The random-nudge loop, deliberately separate from the reminder scheduler.
 *
 * Reminders fire at a time you chose. Nudges fire at a time nobody chose: while
 * you're inside work hours and today's list still has something open, the loop
 * rolls a random delay inside your configured range, waits it out, shows one
 * pending todo, then rolls again. It goes quiet the moment the list is clear.
 */

/** One-minute beat. The actual timing comes from `nextNudgeAt`, not the beat —
 *  polling rather than a long setTimeout keeps it correct across sleep/wake. */
const TICK = '0 * * * * *'

let task: ScheduledTask | null = null
let nextNudgeAt: number | null = null

export function startNudges(): void {
  if (task) return
  task = cron.schedule(TICK, tick)
  tick()
}

export function stopNudges(): void {
  task?.stop()
  task = null
  nextNudgeAt = null
}

/** Settings changed or the list moved — recompute rather than wait a minute. */
export function refreshNudges(): void {
  tick()
}

/** Forget the pending delay, e.g. when nudges are switched off. */
export function resetNudgeClock(): void {
  nextNudgeAt = null
}

/** When the next nudge is expected, for the Settings readout. Null when idle. */
export function getNextNudgeAt(): number | null {
  return nextNudgeAt
}

function tick(): void {
  const now = Date.now()
  const settings = db.getSettings()

  const eligible =
    settings.nudgesEnabled &&
    !settings.dnd &&
    withinWorkHours(now, settings.workStart, settings.workEnd) &&
    db.pendingTodosForNudge().length > 0

  if (!eligible) {
    // Outside hours, disabled, or the list is clear — stand down. The delay is
    // re-rolled when conditions come back, so nothing fires the instant you
    // add a todo or the clock hits your start hour.
    nextNudgeAt = null
    return
  }

  if (nextNudgeAt === null) {
    nextNudgeAt = now + rollDelay(settings.nudgeMinMinutes, settings.nudgeMaxMinutes)
    return
  }

  if (now < nextNudgeAt) return

  const candidates = db.pendingTodosForNudge()
  if (candidates.length > 0) {
    // Least recently nudged first, then random among that leading group, so a
    // long list rotates instead of fixating on one task.
    const oldest = candidates[0].lastNudgedAt ?? 0
    const leaders = candidates.filter((t) => (t.lastNudgedAt ?? 0) === oldest)
    const pick = leaders[Math.floor(Math.random() * leaders.length)]
    enqueue('nudge', pick.id)
  }

  nextNudgeAt = now + rollDelay(settings.nudgeMinMinutes, settings.nudgeMaxMinutes)
}

function rollDelay(minMinutes: number, maxMinutes: number): number {
  const lo = Math.max(1, Math.min(minMinutes, maxMinutes))
  const hi = Math.max(lo, Math.max(minMinutes, maxMinutes))
  return (lo + Math.random() * (hi - lo)) * MINUTE
}
