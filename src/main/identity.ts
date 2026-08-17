import { existsSync } from 'node:fs'
import { nativeImage, type BrowserWindow } from 'electron'
import { heroResourcePath, resourcePath } from './assets'
import * as db from './db'
import { appName, getHero, heroIconFile, type Hero } from '../shared/heroes'

/**
 * The app's live identity: which hero it is currently presenting as, and the
 * name and icon that go with them.
 *
 * Everything a running process controls follows the hero — window title, window
 * and taskbar icon, tray icon, tray tooltip and menu. What it cannot follow is
 * the identity baked at build time: the installer, the executable name, the
 * Start Menu shortcut and the appId all stay "Spider Reminders", because
 * electron-builder writes those once. The data file keeps its own name too, for
 * a harder reason — renaming it would orphan every stored reminder.
 */

export function activeHero(): Hero {
  return getHero(db.getSettings().heroId)
}

export function activeAppName(): string {
  return appName(activeHero())
}

/**
 * A hero's icon, falling back to the shipped default if the generated file is
 * missing — a stale `resources/` after adding a hero shouldn't leave the window
 * with no icon at all.
 */
export function heroIcon(hero: Hero, kind: 'tray' | 'icon'): Electron.NativeImage {
  const generated = heroResourcePath(heroIconFile(hero, kind))
  const path = existsSync(generated) ? generated : resourcePath(`${kind}.png`)
  return nativeImage.createFromPath(path)
}

/** Retitles and re-icons one window for the current hero. */
export function applyWindowIdentity(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed()) return
  const hero = activeHero()
  win.setTitle(appName(hero))
  win.setIcon(heroIcon(hero, 'icon'))
}
