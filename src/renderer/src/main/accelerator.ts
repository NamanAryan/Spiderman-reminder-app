const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta'])

/**
 * Build an Electron accelerator string from a keydown event, e.g. "Control+Shift+Space".
 * Returns null while only modifiers are held, so the capture field can wait for a real key.
 */
export function accelFromEvent(e: KeyboardEvent | React.KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(e.key)) return null

  const parts: string[] = []
  if (e.ctrlKey) parts.push('Control')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  if (e.metaKey) parts.push('Super')

  const key = normaliseKey(e)
  if (!key) return null

  // A bare letter would hijack typing everywhere; require at least one modifier.
  if (parts.length === 0) return null

  parts.push(key)
  return parts.join('+')
}

function normaliseKey(e: KeyboardEvent | React.KeyboardEvent): string | null {
  const { key, code } = e

  if (key === ' ' || code === 'Space') return 'Space'
  if (key === 'Escape') return 'Esc'
  if (/^F\d{1,2}$/.test(key)) return key
  if (key.length === 1) return key.toUpperCase()

  const named: Record<string, string> = {
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    Enter: 'Return',
    Backspace: 'Backspace',
    Delete: 'Delete',
    Insert: 'Insert',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Tab: 'Tab'
  }
  return named[key] ?? null
}

/** Render an accelerator the way it reads on a keycap row. */
export function prettyAccelerator(accel: string): string {
  return accel.replace(/\+/g, ' + ').replace('Control', 'Ctrl')
}
