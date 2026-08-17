import * as db from './db'
import { getPopupWindow, hidePopupWindow, showPopupWindow } from './windows'
import { isDue } from '../shared/time'
import { speak } from '../shared/voice'
import { resolveHeroId, type HeroId } from '../shared/heroes'
import { computeStreak } from '../shared/stats'
import type { PopupKind, PopupPayload, Settings } from '../shared/types'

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

/**
 * Which hero this kind of popup shows: its own override if one is pinned,
 * otherwise the global default. Resolved here rather than in the renderer so the
 * popup window is handed a hero id it can trust — a stale id left in the config
 * by an older build degrades to the default instead of rendering nothing.
 */
function heroFor(kind: PopupKind, settings: Settings): HeroId {
  return resolveHeroId(settings.heroOverrides?.[kind] ?? settings.heroId)
}

function reminderPayload(id: string): PopupPayload | null {
  const reminder = db.getReminder(id)
  if (!reminder || !isDue(reminder)) return null

  db.markFired(id)
  const settings = db.getSettings()
  const firedAt = Date.now()
  const heroId = heroFor('reminder', settings)

  return {
    kind: 'reminder',
    id,
    say: speak('reminder', reminder.text, id + firedAt, heroId, settings.tone),
    heroId,
    note: queue.length > 0 ? `${queue.length} more waiting` : null,
    soundEnabled: settings.soundEnabled,
    snoozeMinutes: settings.snoozeMinutes,
    snoozePresets: settings.snoozePresets ?? [],
    streak: computeStreak(db.listTodos()).current,
    firedAt
  }
}

function nudgePayload(id: string): PopupPayload | null {
  const todo = db.getTodo(id)
  if (!todo || todo.completed) return null

  db.markTodoNudged(id)
  const settings = db.getSettings()
  const firedAt = Date.now()
  const heroId = heroFor('nudge', settings)
  // Everything still open today, minus the one we're about to show. Counts open
  // todos rather than nudgeable ones, so snoozing an item doesn't make the tally
  // claim the rest of the list vanished with it.
  const remaining = db.openTodosForDay(todo.day).filter((t) => t.id !== id).length

  return {
    kind: 'nudge',
    id,
    say: speak('nudge', todo.text, id + firedAt, heroId, settings.tone),
    heroId,
    note: remaining > 0 ? `+${remaining} more left today` : null,
    soundEnabled: settings.soundEnabled,
    snoozeMinutes: settings.snoozeMinutes,
    snoozePresets: settings.snoozePresets ?? [],
    streak: computeStreak(db.listTodos()).current,
    firedAt
  }
}
