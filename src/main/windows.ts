import { join } from 'node:path'
import { BrowserWindow, screen, shell } from 'electron'
import { activeAppName, activeHero, heroIcon } from './identity'

const PRELOAD = join(__dirname, '../preload/index.js')
const RENDERER_DIR = join(__dirname, '../renderer')
const DEV_URL = process.env['ELECTRON_RENDERER_URL']

/** Popup geometry. The window is flush with the top of the screen so the card
 *  can rappel down from above the visible edge on its web line. */
export const POPUP_WIDTH = 380
export const POPUP_HEIGHT = 460
const POPUP_RIGHT_INSET = 24

// Like the popup, the quick-add window is flush with the top of the screen so
// its thread can run from the screen edge down to the bar.
const QUICKADD_WIDTH = 620
const QUICKADD_HEIGHT = 400

let mainWindow: BrowserWindow | null = null
let popupWindow: BrowserWindow | null = null
let quickAddWindow: BrowserWindow | null = null
let quickAddShownAt = 0

/** In dev each HTML entry is served from the Vite root; in prod they're built side by side. */
function loadRenderer(win: BrowserWindow, page: 'index' | 'popup' | 'quickadd'): void {
  if (DEV_URL) {
    void win.loadURL(`${DEV_URL}/${page}.html`)
  } else {
    void win.loadFile(join(RENDERER_DIR, `${page}.html`))
  }
}

// --- main window ------------------------------------------------------------

export function createMainWindow(show = true): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (show) revealMainWindow()
    return mainWindow
  }

  mainWindow = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 760,
    minHeight: 520,
    center: true,
    show: false,
    // Both follow the active hero and are updated in place on a hero switch by
    // `applyWindowIdentity`.
    title: activeAppName(),
    // Without this, a dev run shows Electron's default atom in the title bar
    // and taskbar. Packaged builds get it from the exe, but set it either way.
    icon: heroIcon(activeHero(), 'icon'),
    backgroundColor: '#0a0a0c',
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD,
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (show) mainWindow?.show()
  })

  // Keep the app running in the tray when the window is closed.
  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  loadRenderer(mainWindow, 'index')
  return mainWindow
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
}

export function revealMainWindow(): void {
  const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : createMainWindow(false)
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

// --- popup window -----------------------------------------------------------

function popupBounds(): Electron.Rectangle {
  const { workArea } = screen.getPrimaryDisplay()
  return {
    x: Math.round(workArea.x + workArea.width - POPUP_WIDTH - POPUP_RIGHT_INSET),
    y: Math.round(workArea.y),
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT
  }
}

export function createPopupWindow(): BrowserWindow {
  if (popupWindow && !popupWindow.isDestroyed()) return popupWindow

  popupWindow = new BrowserWindow({
    ...popupBounds(),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: PRELOAD,
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // 'screen-saver' keeps it above full-screen apps and other always-on-top windows.
  popupWindow.setAlwaysOnTop(true, 'screen-saver')
  popupWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // Most of this window is transparent empty space. Ignore clicks by default and
  // let the renderer switch it back on when the pointer is genuinely over the card,
  // so the app never swallows clicks in the corner of your screen.
  popupWindow.setIgnoreMouseEvents(true, { forward: true })

  popupWindow.on('closed', () => {
    popupWindow = null
  })

  loadRenderer(popupWindow, 'popup')
  return popupWindow
}

export function getPopupWindow(): BrowserWindow | null {
  return popupWindow && !popupWindow.isDestroyed() ? popupWindow : null
}

export function showPopupWindow(): void {
  const win = getPopupWindow() ?? createPopupWindow()
  // Re-derive bounds every time: the user may have changed display or resolution.
  win.setBounds(popupBounds())
  win.setAlwaysOnTop(true, 'screen-saver')
  // showInactive so a reminder never steals focus mid-sentence.
  if (!win.isVisible()) win.showInactive()
}

export function hidePopupWindow(): void {
  const win = getPopupWindow()
  if (!win) return
  win.setIgnoreMouseEvents(true, { forward: true })
  win.hide()
}

export function setPopupClickThrough(ignore: boolean): void {
  const win = getPopupWindow()
  if (!win) return
  if (ignore) win.setIgnoreMouseEvents(true, { forward: true })
  else win.setIgnoreMouseEvents(false)
}

// --- quick-add window -------------------------------------------------------

export function createQuickAddWindow(): BrowserWindow {
  if (quickAddWindow && !quickAddWindow.isDestroyed()) return quickAddWindow

  const { workArea } = screen.getPrimaryDisplay()
  quickAddWindow = new BrowserWindow({
    width: QUICKADD_WIDTH,
    height: QUICKADD_HEIGHT,
    x: Math.round(workArea.x + (workArea.width - QUICKADD_WIDTH) / 2),
    y: Math.round(workArea.y),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: PRELOAD,
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  quickAddWindow.setAlwaysOnTop(true, 'screen-saver')
  quickAddWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })

  // Clicking away is the same as pressing Escape. The grace period covers the
  // moment right after show(), when Windows can briefly hand focus back to the
  // app you triggered the shortcut from — without it the bar vanishes instantly.
  quickAddWindow.on('blur', () => {
    if (Date.now() - quickAddShownAt < 500) return
    hideQuickAddWindow()
  })

  quickAddWindow.on('closed', () => {
    quickAddWindow = null
  })

  loadRenderer(quickAddWindow, 'quickadd')
  return quickAddWindow
}

export function getQuickAddWindow(): BrowserWindow | null {
  return quickAddWindow && !quickAddWindow.isDestroyed() ? quickAddWindow : null
}

export function toggleQuickAddWindow(): void {
  const win = getQuickAddWindow() ?? createQuickAddWindow()
  if (win.isVisible()) {
    hideQuickAddWindow()
    return
  }
  const { workArea } = screen.getPrimaryDisplay()
  win.setPosition(
    Math.round(workArea.x + (workArea.width - QUICKADD_WIDTH) / 2),
    Math.round(workArea.y)
  )
  quickAddShownAt = Date.now()
  win.show()
  win.focus()
  win.webContents.send('quickadd:opened')
}

export function hideQuickAddWindow(): void {
  const win = getQuickAddWindow()
  if (win?.isVisible()) win.hide()
}

// --- lifecycle --------------------------------------------------------------

let isQuitting = false

export function setQuitting(value: boolean): void {
  isQuitting = value
}
