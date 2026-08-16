import type { Reminder } from '@shared/types'
import { nextFireTime } from '@shared/time'

export interface Group {
  key: string
  label: string
  items: Reminder[]
}

function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/**
 * Active reminders, in fire order, bucketed by how soon they land. The buckets
 * double as the labelled nodes on the timeline thread, so the list itself
 * carries the sense of "how far away is this".
 */
export function groupUpcoming(reminders: Reminder[], now: number): Group[] {
  const active = reminders
    .filter((r) => !r.completed)
    .sort((a, b) => nextFireTime(a) - nextFireTime(b))

  const todayEnd = startOfDay(now) + 86_400_000
  const tomorrowEnd = todayEnd + 86_400_000

  const buckets: Group[] = [
    { key: 'overdue', label: 'Overdue', items: [] },
    { key: 'today', label: 'Today', items: [] },
    { key: 'tomorrow', label: 'Tomorrow', items: [] },
    { key: 'later', label: 'Later', items: [] }
  ]

  for (const r of active) {
    const t = nextFireTime(r)
    if (t <= now) buckets[0].items.push(r)
    else if (t < todayEnd) buckets[1].items.push(r)
    else if (t < tomorrowEnd) buckets[2].items.push(r)
    else buckets[3].items.push(r)
  }

  return buckets.filter((b) => b.items.length > 0)
}
