import { globalShortcut } from 'electron'

/** The global chords the app owns, each tracked so it can be rebound cleanly. */
export type ShortcutName = 'quickAdd' | 'dnd'

const current: Partial<Record<ShortcutName, string>> = {}

/**
 * Register (or rebind) one global chord. Returns false if the OS or another app
 * already owns it — the caller is expected to keep the previous binding in that
 * case rather than leaving the user with nothing.
 */
export function registerShortcut(
  name: ShortcutName,
  accelerator: string,
  handler: () => void
): boolean {
  const existing = current[name]
  if (existing) {
    globalShortcut.unregister(existing)
    delete current[name]
  }
  if (!accelerator) return false

  // Don't let one chord silently steal another's binding.
  if (Object.values(current).includes(accelerator)) return false

  try {
    const ok = globalShortcut.register(accelerator, handler)
    if (ok) current[name] = accelerator
    return ok
  } catch {
    // Electron throws on a malformed accelerator string.
    return false
  }
}

export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll()
  for (const key of Object.keys(current)) delete current[key as ShortcutName]
}

export function getCurrentShortcut(name: ShortcutName): string | null {
  return current[name] ?? null
}
