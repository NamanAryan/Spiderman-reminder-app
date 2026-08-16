import { app, BrowserWindow, dialog } from 'electron'
import * as db from './db'
import { registerIpc } from './ipc'
import { registerShortcut, unregisterShortcuts } from './shortcuts'
import { toggleDnd } from './dnd'
import { startScheduler, stopScheduler } from './scheduler'
import { startNudges, stopNudges } from './nudges'
import { launchedHidden, syncAutoLaunch } from './autostart'
import { createTray, destroyTray, refreshTrayMenu } from './tray'
import {
  createMainWindow,
  createPopupWindow,
  createQuickAddWindow,
  revealMainWindow,
  setQuitting,
  toggleQuickAddWindow
} from './windows'

// A second instance would double-fire every reminder and fight over the config
// file, so hand off to the running one instead.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => revealMainWindow())

  app.whenReady().then(() => {
    const settings = db.getSettings()

    registerIpc()
    createTray()

    // Launched by Windows at login: start in the tray, not in your face.
    createMainWindow(!launchedHidden())

    // Build the auxiliary windows up front so the first reminder of the day
    // doesn't pay for a cold renderer start mid-animation.
    createPopupWindow()
    createQuickAddWindow()

    const failed = [
      registerShortcut('quickAdd', settings.shortcut, toggleQuickAddWindow)
        ? null
        : settings.shortcut,
      registerShortcut('dnd', settings.dndShortcut, () => toggleDnd())
        ? null
        : settings.dndShortcut
    ].filter(Boolean)

    if (failed.length > 0) {
      dialog.showMessageBox({
        type: 'warning',
        title: 'Shortcut unavailable',
        message: `Couldn't register ${failed.join(' or ')}`,
        detail:
          'Another application is already using that key combination. ' +
          'Pick a different one in Settings. Everything else works normally.',
        buttons: ['OK']
      })
    }

    syncAutoLaunch(settings.autoLaunch)
    startScheduler()
    startNudges()
    refreshTrayMenu()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
      else revealMainWindow()
    })
  })

  // The tray is the app's home; closing the last window shouldn't quit it.
  app.on('window-all-closed', () => {
    // Intentionally empty — quitting happens from the tray menu.
  })

  app.on('before-quit', () => {
    setQuitting(true)
    stopScheduler()
    stopNudges()
    unregisterShortcuts()
    destroyTray()
  })
}
