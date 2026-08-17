import { app, ipcMain } from 'electron'
import * as db from './db'
import { refresh } from './scheduler'
import { refreshNudges, resetNudgeClock } from './nudges'
import { forget, resolveActive } from './popup'
import { applyAutoLaunch, isAutoLaunchEnabled } from './autostart'
import { registerShortcut } from './shortcuts'
import { setDnd, toggleDnd } from './dnd'
import { refreshTrayIdentity, refreshTrayMenu } from './tray'
import { applyWindowIdentity } from './identity'
import {
  getMainWindow,
  hideQuickAddWindow,
  revealMainWindow,
  setPopupClickThrough,
  toggleQuickAddWindow
} from './windows'
import type { NewReminderInput, PopupAction, Reminder, Settings, Todo } from '../shared/types'

/** Tell the main window that persisted state moved under its feet. */
function broadcastChange(): void {
  getMainWindow()?.webContents.send('reminders:changed')
}

/** Every mutation follows the same beats: re-evaluate schedules, tell the UI. */
function afterWrite(): void {
  refresh()
  refreshNudges()
  broadcastChange()
  refreshTrayMenu()
}

export function registerIpc(): void {
  // --- reminders ------------------------------------------------------------
  ipcMain.handle('reminders:list', () => db.listReminders())

  ipcMain.handle('reminders:create', (_e, input: NewReminderInput) => {
    const created = db.createReminder(input)
    afterWrite()
    return created
  })

  ipcMain.handle('reminders:update', (_e, id: string, patch: Partial<Reminder>) => {
    const updated = db.updateReminder(id, patch)
    afterWrite()
    return updated
  })

  ipcMain.handle('reminders:delete', (_e, id: string) => {
    const ok = db.deleteReminder(id)
    forget(id)
    afterWrite()
    return ok
  })

  ipcMain.handle('reminders:complete', (_e, id: string) => {
    const updated = db.completeReminder(id)
    forget(id)
    afterWrite()
    return updated
  })

  ipcMain.handle('reminders:reopen', (_e, id: string, dueAt: number) => {
    const updated = db.reopenReminder(id, dueAt)
    afterWrite()
    return updated
  })

  // --- todos ----------------------------------------------------------------
  ipcMain.handle('todos:list', () => db.listTodos())

  ipcMain.handle('todos:create', (_e, text: string, day?: string) => {
    const created = db.createTodo(text, day)
    afterWrite()
    return created
  })

  ipcMain.handle('todos:update', (_e, id: string, patch: Partial<Todo>) => {
    const updated = db.updateTodo(id, patch)
    afterWrite()
    return updated
  })

  ipcMain.handle('todos:delete', (_e, id: string) => {
    const ok = db.deleteTodo(id)
    forget(id)
    afterWrite()
    return ok
  })

  ipcMain.handle('todos:set-completed', (_e, id: string, completed: boolean) => {
    const updated = db.setTodoCompleted(id, completed)
    if (completed) forget(id)
    afterWrite()
    return updated
  })

  // --- day rollover ---------------------------------------------------------
  ipcMain.handle('rollover:get', () => db.getRollover())

  ipcMain.handle('rollover:resolve', (_e, carryIds: string[]) => {
    db.resolveRollover(carryIds)
    afterWrite()
  })

  // --- history --------------------------------------------------------------
  ipcMain.handle('history:list', () => db.listHistory())
  ipcMain.handle('history:clear', () => {
    db.clearHistory()
    broadcastChange()
  })

  // --- settings -------------------------------------------------------------
  ipcMain.handle('settings:get', () => db.getSettings())

  ipcMain.handle('settings:set', (_e, patch: Partial<Settings>) => {
    const previous = db.getSettings()
    const next = db.setSettings(patch)

    if (patch.autoLaunch !== undefined && patch.autoLaunch !== previous.autoLaunch) {
      applyAutoLaunch(next.autoLaunch)
    }
    if (patch.shortcut !== undefined && patch.shortcut !== previous.shortcut) {
      const ok = registerShortcut('quickAdd', next.shortcut, toggleQuickAddWindow)
      if (!ok) {
        // Another app owns that chord — roll back rather than leave quick-add dead.
        const reverted = db.setSettings({ shortcut: previous.shortcut })
        registerShortcut('quickAdd', reverted.shortcut, toggleQuickAddWindow)
        broadcastChange()
        return { settings: reverted, shortcutFailed: true }
      }
    }
    if (patch.dndShortcut !== undefined && patch.dndShortcut !== previous.dndShortcut) {
      const ok = registerShortcut('dnd', next.dndShortcut, () => toggleDnd())
      if (!ok) {
        const reverted = db.setSettings({ dndShortcut: previous.dndShortcut })
        registerShortcut('dnd', reverted.dndShortcut, () => toggleDnd())
        broadcastChange()
        return { settings: reverted, shortcutFailed: true }
      }
    }
    if (patch.dnd !== undefined && patch.dnd !== previous.dnd) {
      setDnd(next.dnd)
    }
    // A hero switch renames and re-icons the app itself, not just its colours.
    if (patch.heroId !== undefined && patch.heroId !== previous.heroId) {
      applyWindowIdentity(getMainWindow())
      refreshTrayIdentity()
    }
    // Any change to the nudge window invalidates the pending delay.
    resetNudgeClock()
    afterWrite()
    return { settings: next, shortcutFailed: false }
  })

  // --- app ------------------------------------------------------------------
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    storePath: db.getStorePath(),
    isPackaged: app.isPackaged,
    autoLaunchActive: isAutoLaunchEnabled()
  }))

  ipcMain.handle('window:show-main', () => revealMainWindow())

  ipcMain.handle('dnd:toggle', () => {
    const on = toggleDnd()
    refreshTrayMenu()
    return on
  })

  // --- popup ----------------------------------------------------------------
  ipcMain.handle(
    'popup:action',
    (_e, kind: 'reminder' | 'nudge', id: string, action: PopupAction, minutes?: number) => {
      // The popup can offer several snooze lengths; anything it doesn't send, or
      // sends out of range, falls back to the configured default.
      const settings = db.getSettings()
      const snoozeFor =
        typeof minutes === 'number' && minutes >= 1 && minutes <= 10080
          ? minutes
          : settings.snoozeMinutes

      if (kind === 'reminder') {
        if (action === 'done') db.completeReminder(id)
        else if (action === 'snooze') db.snoozeReminder(id, snoozeFor)
        // 'dismiss' leaves a reminder exactly as it was; it will come round again.
      } else {
        if (action === 'done') db.setTodoCompleted(id, true)
        // Snoozing a nudge quiets it for a while; the todo stays on today's list.
        else if (action === 'snooze') db.snoozeTodo(id, snoozeFor)
        // 'dismiss' leaves the todo pending for a later random nudge.
      }
      resolveActive(id)
      afterWrite()
    }
  )

  // The popup window is mostly empty space; the renderer reports whether the
  // pointer is actually over the card so we only capture clicks when it is.
  ipcMain.on('popup:set-interactive', (_e, interactive: boolean) => {
    setPopupClickThrough(!interactive)
  })

  // --- quick add ------------------------------------------------------------
  ipcMain.handle('quickadd:submit', (_e, input: NewReminderInput) => {
    const created = db.createReminder(input)
    afterWrite()
    hideQuickAddWindow()
    return created
  })

  ipcMain.handle('quickadd:submit-todo', (_e, text: string) => {
    const created = db.createTodo(text)
    afterWrite()
    hideQuickAddWindow()
    return created
  })

  ipcMain.on('quickadd:cancel', () => hideQuickAddWindow())
}
