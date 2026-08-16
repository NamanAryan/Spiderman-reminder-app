import { useEffect, useState } from 'react'
import { accelFromEvent, prettyAccelerator } from './accelerator'
import type { AppInfo, Settings } from '@shared/types'
import { fromTimeInput, toTimeInput } from '@shared/time'

interface Props {
  settings: Settings
  info: AppInfo | null
}

export function SettingsView({ settings, info }: Props): React.JSX.Element {
  const [shortcutError, setShortcutError] = useState(false)

  async function patch(next: Partial<Settings>): Promise<void> {
    const result = await window.api.settings.set(next)
    setShortcutError(result.shortcutFailed)
  }

  return (
    <div className="page page-narrow">
      <header className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Everything stays on this machine.</p>
        </div>
      </header>

      <Section title="Do not disturb" note="Silences everything, both kinds.">
        <Field
          label="Do not disturb"
          hint="While on, no reminder and no nudge appears. Reminders that come due stay due and arrive once you switch it off."
          control={
            <Toggle
              checked={settings.dnd}
              onChange={(v) => void patch({ dnd: v })}
              label="Do not disturb"
            />
          }
        />
        <Field
          label="Shortcut"
          hint="Toggles it from anywhere, without opening this window."
          control={
            <ShortcutCapture
              value={settings.dndShortcut}
              onCapture={(accel) => void patch({ dndShortcut: accel })}
            />
          }
        />
      </Section>

      <Section title="Nudges" note="Random prompts about today's todos.">
        <Field
          label="Nudge me during the day"
          hint="Turn this off and today's list sits quietly until you open the app."
          control={
            <Toggle
              checked={settings.nudgesEnabled}
              onChange={(v) => void patch({ nudgesEnabled: v })}
              label="Enable random nudges"
            />
          }
        />
        <Field
          label="Work hours"
          hint="The window nudges are allowed in. Nothing fires outside it, or once the list is clear."
          control={
            <div className="inline-fields">
              <input
                type="time"
                className="field-input is-tight"
                value={toTimeInput(settings.workStart)}
                onChange={(e) => {
                  const m = fromTimeInput(e.target.value)
                  if (m !== null) void patch({ workStart: m })
                }}
                aria-label="Work hours start"
              />
              <span className="dash-sep">to</span>
              <input
                type="time"
                className="field-input is-tight"
                value={toTimeInput(settings.workEnd)}
                onChange={(e) => {
                  const m = fromTimeInput(e.target.value)
                  if (m !== null) void patch({ workEnd: m })
                }}
                aria-label="Work hours end"
              />
            </div>
          }
        />
        <Field
          label="How often"
          hint="A random gap in this range is rolled after each nudge."
          control={
            <div className="inline-fields">
              <input
                type="number"
                className="field-input is-tight"
                min={1}
                max={480}
                value={settings.nudgeMinMinutes}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (n >= 1 && n <= 480) void patch({ nudgeMinMinutes: n })
                }}
                aria-label="Minimum minutes between nudges"
              />
              <span className="dash-sep">to</span>
              <input
                type="number"
                className="field-input is-tight"
                min={1}
                max={480}
                value={settings.nudgeMaxMinutes}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (n >= 1 && n <= 480) void patch({ nudgeMaxMinutes: n })
                }}
                aria-label="Maximum minutes between nudges"
              />
              <span className="dash-sep">min</span>
            </div>
          }
        />
        {settings.nudgeMinMinutes > settings.nudgeMaxMinutes && (
          <p className="warn">
            The minimum is larger than the maximum, so they&apos;ll be swapped when rolling a delay.
          </p>
        )}
      </Section>

      <Section title="Pop-up" note="How it behaves when it drops into the corner.">
        <Field
          label="Play a sound"
          hint="A short web-shot when the balloon lands."
          control={
            <Toggle
              checked={settings.soundEnabled}
              onChange={(v) => void patch({ soundEnabled: v })}
              label="Play a sound when a reminder appears"
            />
          }
        />
        <Field
          label="Snooze length"
          hint="How far Snooze pushes a scheduled reminder out."
          control={
            <div className="inline-fields">
              <input
                type="number"
                className="field-input is-tight"
                min={1}
                max={720}
                value={settings.snoozeMinutes}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (n >= 1 && n <= 720) void patch({ snoozeMinutes: n })
                }}
                aria-label="Snooze length in minutes"
              />
              <span className="dash-sep">min</span>
            </div>
          }
        />
      </Section>

      <Section title="Quick add" note="Opens a bar at the top of the screen from any app.">
        <Field
          label="Shortcut"
          hint={
            shortcutError
              ? 'That combination is taken by another app. The previous shortcut is still active.'
              : 'Click, then press the keys you want.'
          }
          hintTone={shortcutError ? 'error' : 'default'}
          control={
            <ShortcutCapture
              value={settings.shortcut}
              onCapture={(accel) => void patch({ shortcut: accel })}
            />
          }
        />
      </Section>

      <Section title="System" note="Where the app lives on this machine.">
        <Field
          label="Start with Windows"
          hint={
            info && !info.isPackaged
              ? 'Only applies to an installed build. Ignored while running in development.'
              : 'Launches to the tray at login, so reminders keep firing.'
          }
          control={
            <Toggle
              checked={settings.autoLaunch}
              onChange={(v) => void patch({ autoLaunch: v })}
              label="Start Spider Reminders when Windows starts"
            />
          }
        />
        <Field
          label="Data file"
          hint="No account, no sync."
          control={<code className="path">{info?.storePath ?? '…'}</code>}
        />
      </Section>

      {info && (
        <p className="page-foot">
          Spider Reminders {info.version} · {info.platform}
        </p>
      )}
    </div>
  )
}

// --- pieces -----------------------------------------------------------------

function Section({
  title,
  note,
  children
}: {
  title: string
  note: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="set-section">
      <div className="set-head">
        <h2 className="set-title">{title}</h2>
        <p className="set-note">{note}</p>
      </div>
      <div>{children}</div>
    </section>
  )
}

function Field({
  label,
  hint,
  hintTone = 'default',
  control
}: {
  label: string
  hint: string
  hintTone?: 'default' | 'error'
  control: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="set-field">
      <div className="set-field-text">
        <span className="set-label">{label}</span>
        <span className={`set-hint${hintTone === 'error' ? ' is-error' : ''}`}>{hint}</span>
      </div>
      <div className="set-control">{control}</div>
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}): React.JSX.Element {
  return (
    <button
      className={`toggle${checked ? ' is-on' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  )
}

function ShortcutCapture({
  value,
  onCapture
}: {
  value: string
  onCapture: (accel: string) => void
}): React.JSX.Element {
  const [capturing, setCapturing] = useState(false)

  useEffect(() => {
    if (!capturing) return

    const onKey = (e: KeyboardEvent): void => {
      e.preventDefault()
      if (e.key === 'Escape') {
        setCapturing(false)
        return
      }
      const accel = accelFromEvent(e)
      if (!accel) return // still waiting for a non-modifier key
      setCapturing(false)
      onCapture(accel)
    }

    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [capturing, onCapture])

  return (
    <button
      className={`shortcut${capturing ? ' is-capturing' : ''}`}
      onClick={() => setCapturing((c) => !c)}
      onBlur={() => setCapturing(false)}
    >
      {capturing ? 'Press keys…' : prettyAccelerator(value)}
    </button>
  )
}
