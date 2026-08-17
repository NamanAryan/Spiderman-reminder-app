import { app, Menu, Tray } from 'electron'
import { activeAppName, activeHero, heroIcon } from './identity'
import * as db from './db'
import { getCurrentShortcut } from './shortcuts'
import { isDnd, toggleDnd } from './dnd'
import { revealMainWindow, setQuitting, toggleQuickAddWindow } from './windows'

let tray: Tray | null = null

export function createTray(): Tray {
  if (tray) return tray

  tray = new Tray(trayImage())
  tray.setToolTip(activeAppName())
  tray.on('click', () => revealMainWindow())
  refreshTrayMenu()
  return tray
}

function trayImage(): Electron.NativeImage {
  return heroIcon(activeHero(), 'tray').resize({ width: 16, height: 16 })
}

/** The hero changed: swap the tray's icon and tooltip, then rebuild its menu. */
export function refreshTrayIdentity(): void {
  if (!tray) return
  tray.setImage(trayImage())
  tray.setToolTip(activeAppName())
  refreshTrayMenu()
}

/** The menu shows the live shortcut and pending count, so rebuild it on change. */
export function refreshTrayMenu(): void {
  if (!tray) return
  const pending = db.listReminders().filter((r) => !r.completed).length
  const shortcut = getCurrentShortcut('quickAdd')
  const dndShortcut = getCurrentShortcut('dnd')
  const dnd = isDnd()

  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: `${pending} active reminder${pending === 1 ? '' : 's'}`, enabled: false },
      { type: 'separator' },
      {
        label: 'Do not disturb',
        type: 'checkbox',
        checked: dnd,
        accelerator: dndShortcut ?? undefined,
        click: () => {
          toggleDnd()
          refreshTrayMenu()
        }
      },
      { label: `Open ${activeAppName()}`, click: () => revealMainWindow() },
      {
        label: 'Quick add',
        accelerator: shortcut ?? undefined,
        click: () => toggleQuickAddWindow()
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          setQuitting(true)
          app.quit()
        }
      }
    ])
  )
}

export function destroyTray(): void {
  tray?.destroy()
  tray = null
}
