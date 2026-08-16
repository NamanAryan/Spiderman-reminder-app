import * as db from './db'
import { getPopupWindow, hidePopupWindow, showPopupWindow } from './windows'
import { isDue } from '../shared/time'
import { speak } from '../shared/voice'
import type { PopupKind, PopupPayload } from '../shared/types'

/**
 * One popup window, two producers. Scheduled reminders and random nudges both
 * hand items here rather than driving the window directly, so they can never
 * overwrite each other mid-animation.
 */

interface Pending {
  kind: PopupKind
  id: string
}

let active: Pending | null = null
const queue: Pending[] = []

export function getActive(): Pending | null {
  return active
}

export function isQueued(id: string): boolean {
  return active?.id === id || queue.some((q) => q.id === id)
}

export function enqueue(kind: PopupKind, id: string): void {
  if (isQueued(id)) return
  queue.push({ kind, id })
  present()
}

/**
 * Do Not Disturb went on: drop everything waiting and close what's showing.
 * Nothing is marked done or dismissed — scheduled reminders stay due in the
 * database and are re-queued by the scheduler once DND is lifted.
 */
export function suppressAll(): void {
  queue.length = 0
  active = null
  hidePopupWindow()
}

/** The popup has finished its exit animation and the write is done. */
export function resolveActive(id: string): void {
  if (active?.id !== id) return
  active = null
  present()
}

/** Drop an item from the pipeline when it's deleted or completed elsewhere. */
export function forget(id: string): void {
  const i = queue.findIndex((q) => q.id === id)
  if (i !== -1) queue.splice(i, 1)
  if (active?.id === id) {
    active = null
    present()
  }
}

export function present(): void {
  if (active) return
  if (db.getSettings().dnd) {
    // Hold nothing back — due reminders are still due and will be re-queued.
    queue.length = 0
    hidePopupWindow()
    return
  }

  while (queue.length > 0) {
    const next = queue.shift() as Pending
    const payload = next.kind === 'reminder' ? reminderPayload(next.id) : nudgePayload(next.id)
    // It may have been edited, completed or deleted while sitting in the queue.
    if (!payload) continue

    active = next
    showPopupWindow()
    getPopupWindow()?.webContents.send('popup:show', payload)
    return
  }

  hidePopupWindow()
}

function reminderPayload(id: string): PopupPayload | null {
  const reminder = db.getReminder(id)
  if (!reminder || !isDue(reminder)) return null

  db.markFired(id)
  const settings = db.getSettings()
  const firedAt = Date.now()

  return {
    kind: 'reminder',
    id,
    say: speak('reminder', reminder.text, id + firedAt),
    note: queue.length > 0 ? `${queue.length} more waiting` : null,
    soundEnabled: settings.soundEnabled,
    snoozeMinutes: settings.snoozeMinutes,
    firedAt
  }
}

function nudgePayload(id: string): PopupPayload | null {
  const todo = db.getTodo(id)
  if (!todo || todo.completed) return null

  db.markTodoNudged(id)
  const settings = db.getSettings()
  const firedAt = Date.now()
  // Everything still open today, minus the one we're about to show.
  const remaining = db.pendingTodosForNudge(todo.day).filter((t) => t.id !== id).length

  return {
    kind: 'nudge',
    id,
    say: speak('nudge', todo.text, id + firedAt),
    note: remaining > 0 ? `+${remaining} more left today` : null,
    soundEnabled: settings.soundEnabled,
    snoozeMinutes: settings.snoozeMinutes,
    firedAt
  }
}
