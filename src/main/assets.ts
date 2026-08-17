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

/**
 * A generated per-hero icon from `resources/heroes/`. Packaged builds get the
 * whole folder via extraResources, so the path shape is the same either way.
 */
export function heroResourcePath(file: string): string {
  return resourcePath(join('heroes', file))
}
