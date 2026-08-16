import { join } from 'node:path'
import { app } from 'electron'

/**
 * Files from `resources/`. Packaged builds copy them next to the app via
 * electron-builder's extraResources; in development they sit at the repo root.
 */
export function resourcePath(name: string): string {
  return app.isPackaged
    ? join(process.resourcesPath, name)
    : join(__dirname, '../../resources', name)
}
