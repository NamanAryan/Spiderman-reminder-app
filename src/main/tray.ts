import { app, Menu, nativeImage, Tray } from 'electron'
import { resourcePath } from './assets'
import * as db from './db'
import { getCurrentShortcut } from './shortcuts'
import { isDnd, toggleDnd } from './dnd'
import { revealMainWindow, setQuitting, toggleQuickAddWindow } from './windows'

let tray: Tray | null = null

export function createTray(): Tray {
  if (tray) return tray

  const image = nativeImage.createFromPath(resourcePath('tray.png')).resize({ width: 16, height: 16 })
  tray = new Tray(image)
  tray.setToolTip('Spider Reminders')
  tray.on('click', () => revealMainWindow())
  refreshTrayMenu()
  return tray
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
      { label: 'Open Spider Reminders', click: () => revealMainWindow() },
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
