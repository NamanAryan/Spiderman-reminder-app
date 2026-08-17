import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { parseQuickAdd } from '@shared/parse'
import { formatDateTime, relativeTime, repeatLabel } from '@shared/time'
import { useHeroThemeFromSettings } from '@renderer/shared/useHeroTheme'

type Mode = 'reminder' | 'todo'

export function QuickAdd(): React.JSX.Element {
  const [value, setValue] = useState('')
  const [mode, setMode] = useState<Mode>('reminder')
  const [openToken, setOpenToken] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const reducedMotion = useReducedMotion()

  // This window is opened by a global shortcut and never notified of settings
  // changes, so it refetches the hero each time the bar reappears.
  useHeroThemeFromSettings(openToken)

  // Each time the shortcut brings the window back, start from a clean bar.
  useEffect(() => {
    return window.api.quickAdd.onOpen(() => {
      setValue('')
      setMode('reminder')
      setOpenToken((n) => n + 1)
      window.setTimeout(() => inputRef.current?.focus(), 20)
    })
  }, [])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Re-parse on every keystroke: the preview line is the only way to know what
  // the bar understood before committing.
  const parsed = useMemo(() => parseQuickAdd(value), [value])
  const canSubmit =
    mode === 'todo' ? value.trim().length > 0 : parsed.text.trim().length > 0

  function submit(): void {
    if (!canSubmit) return
    if (mode === 'todo') {
      void window.api.quickAdd.submitTodo(value.trim())
    } else {
      void window.api.quickAdd.submit({
        text: parsed.text.trim(),
        dueAt: parsed.dueAt,
        repeat: parsed.repeat
      })
    }
    setValue('')
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter') submit()
    if (e.key === 'Escape') window.api.quickAdd.cancel()
    if (e.key === 'Tab') {
      e.preventDefault()
      setMode((m) => (m === 'reminder' ? 'todo' : 'reminder'))
    }
  }

  return (
    <div className="qa-stage">
      <motion.div
        key={openToken}
        className="qa-rig"
        initial={reducedMotion ? false : { y: -240 }}
        animate={{ y: 0 }}
        transition={
          reducedMotion
            ? { duration: 0.12 }
            : { type: 'spring', stiffness: 200, damping: 18, mass: 0.9 }
        }
      >
        <span className="thread qa-thread" aria-hidden="true" />

        <div className="qa-bar">
          <span className={`qa-mode is-${mode}`}>{mode === 'todo' ? 'Todo' : 'Reminder'}</span>
          <input
            ref={inputRef}
            className="qa-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={mode === 'todo' ? 'Add to today’s list…' : 'Remind me to…'}
            spellCheck={false}
            aria-label={mode === 'todo' ? 'New todo' : 'New reminder'}
          />
        </div>

        <div className="qa-readout">
          {mode === 'todo' ? (
            <span className="qa-hint">
              Goes on today’s list, nudged at random during work hours.
            </span>
          ) : value.trim().length === 0 ? (
            <span className="qa-hint">
              Try <code>stretch in 20m</code> · <code>standup daily at 9</code> ·{' '}
              <code>call mum tomorrow at 6pm</code>
            </span>
          ) : (
            <>
              <span className={`qa-when${parsed.usedDefault ? ' is-default' : ''}`}>
                {formatDateTime(parsed.dueAt)}
                <em>{relativeTime(parsed.dueAt)}</em>
              </span>
              {parsed.repeat !== 'none' && (
                <span className="qa-tag">{repeatLabel(parsed.repeat)}</span>
              )}
              {parsed.warning ? (
                <span className="qa-tag is-warn">{parsed.warning}</span>
              ) : (
                parsed.usedDefault && <span className="qa-tag is-muted">no time given</span>
              )}
            </>
          )}
          <span className="qa-keys">
            <kbd>Tab</kbd> {mode === 'todo' ? 'reminder' : 'todo'} <kbd>↵</kbd> add <kbd>Esc</kbd>{' '}
            close
          </span>
        </div>
      </motion.div>
    </div>
  )
}
