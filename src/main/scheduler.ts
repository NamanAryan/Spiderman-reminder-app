import cron, { type ScheduledTask } from 'node-cron'
import * as db from './db'
import { enqueue } from './popup'
import { isDue, nextFireTime } from '../shared/time'

/** Cron runs on a 15s beat: fine-grained enough that a reminder never feels late,
 *  cheap enough that it costs nothing to leave running all day. */
const TICK = '*/15 * * * * *'

let task: ScheduledTask | null = null

export function startScheduler(): void {
  if (task) return
  task = cron.schedule(TICK, tick)
  // Catch up immediately on launch — reminders that came due while the app was
  // closed should fire now rather than waiting for the next beat.
  tick()
}

export function stopScheduler(): void {
  task?.stop()
  task = null
}

/** Re-evaluate right away — called after any write, so a reminder set for
 *  "in 1 minute" doesn't wait on the cron beat to be noticed. */
export function refresh(): void {
  tick()
}

function tick(): void {
  const now = Date.now()
  const due = db
    .listReminders()
    .filter((r) => isDue(r, now))
    .sort((a, b) => nextFireTime(a) - nextFireTime(b))

  for (const r of due) enqueue('reminder', r.id)
}
