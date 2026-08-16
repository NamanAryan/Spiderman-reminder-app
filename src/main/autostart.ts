import { app } from 'electron'

/** Passed to the app when Windows launches it at login, so it starts in the tray. */
export const HIDDEN_FLAG = '--hidden'

export function launchedHidden(): boolean {
  return process.argv.includes(HIDDEN_FLAG)
}

/**
 * Auto-start is only wired up for a packaged build. In development the exec path
 * points at node_modules/electron, so registering it would leave a broken login
 * entry on the machine long after the dev session ended.
 */
export function applyAutoLaunch(enabled: boolean): void {
  if (!app.isPackaged) return
  app.setLoginItemSettings({
    openAtLogin: enabled,
    openAsHidden: true,
    args: [HIDDEN_FLAG]
  })
}

export function isAutoLaunchEnabled(): boolean {
  if (!app.isPackaged) return false
  return app.getLoginItemSettings({ args: [HIDDEN_FLAG] }).openAtLogin
}

/** Reconcile the OS login item with the stored preference on every launch. */
export function syncAutoLaunch(preferred: boolean): void {
  if (!app.isPackaged) return
  if (isAutoLaunchEnabled() !== preferred) applyAutoLaunch(preferred)
}
