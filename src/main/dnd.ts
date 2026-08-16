import * as db from './db'
import { suppressAll, present } from './popup'
import { refreshNudges, resetNudgeClock } from './nudges'
import { refresh } from './scheduler'
import { getMainWindow } from './windows'

/**
 * Do Not Disturb is a single flag with wide reach: while it's on nothing pops
 * up at all, from either producer.
 *
 * Reminders that come due during DND are *not* consumed — they stay due in the
 * database, so switching DND off brings them straight back rather than losing
 * them. Nudges are simply not rolled while it's on.
 */
export function setDnd(on: boolean): boolean {
  db.setSettings({ dnd: on })

  if (on) {
    suppressAll()
  } else {
    // Anything that came due while muted is still due; pick it up now.
    refresh()
    present()
  }
  resetNudgeClock()
  refreshNudges()
  getMainWindow()?.webContents.send('reminders:changed')
  return on
}

export function toggleDnd(): boolean {
  return setDnd(!db.getSettings().dnd)
}

export function isDnd(): boolean {
  return db.getSettings().dnd
}
