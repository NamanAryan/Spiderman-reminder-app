import { useEffect, useState } from 'react'
import { Icon } from '@renderer/shared/Icon'
import { accelFromEvent, prettyAccelerator } from './accelerator'
import type { AppInfo, PopupKind, Settings } from '@shared/types'
import { formatSnooze, fromTimeInput, toTimeInput } from '@shared/time'
import { HeroAnimation } from '@renderer/shared/HeroAnimation'
import {
  appName,
  getHero,
  HERO_LIST,
  heroCssVars,
  isPlaceholder,
  type HeroId
} from '@shared/heroes'
import { speak, TONES, type Tone } from '@shared/voice'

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

  /** Null clears the pin, so that kind follows the global default again. */
  function setOverride(kind: PopupKind, heroId: HeroId | null): void {
    void patch({ heroOverrides: { ...settings.heroOverrides, [kind]: heroId } })
  }

  return (
    <div className="page page-narrow">
      <header className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Everything stays on this machine.</p>
        </div>
      </header>

      <Section title="Hero" note="Who drops in when something fires.">
        <div className="set-field is-stacked">
          <div className="set-field-text">
            <span className="set-label">Default hero</span>
            <span className="set-hint">
              Used for anything without its own override below. Pick one to see how they
              arrive and what they sound like.
            </span>
          </div>

          <div className="hero-picker">
            <HeroPreview heroId={settings.heroId} tone={settings.tone} />

            <div className="hero-grid" role="radiogroup" aria-label="Default hero">
              {HERO_LIST.map((hero) => {
                const selected = settings.heroId === hero.id
                return (
                  <button
                    key={hero.id}
                    role="radio"
                    aria-checked={selected}
                    className={`hero-card${selected ? ' is-on' : ''}`}
                    style={heroCssVars(hero) as React.CSSProperties}
                    onClick={() => void patch({ heroId: hero.id })}
                  >
                    {/* Split disc: primary on the left, secondary on the right. */}
                    <span
                      className="hero-swatch"
                      title={`Primary ${hero.primaryColor}, secondary ${hero.secondaryColor}`}
                    />
                    <span className="hero-card-text">
                      <span className="hero-name">{hero.name}</span>
                      <span className="hero-meta">
                        {isPlaceholder(hero) ? 'Placeholder art' : 'Own artwork'}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <Field
          label="Scheduled reminders"
          hint="Pin a different hero to reminders you set yourself."
          control={
            <HeroSelect
              value={settings.heroOverrides?.reminder ?? null}
              fallback={settings.heroId}
              onChange={(id) => setOverride('reminder', id)}
              label="Hero for scheduled reminders"
            />
          }
        />
        <Field
          label="Random nudges"
          hint="Pin a different hero to the nudges about today's list."
          control={
            <HeroSelect
              value={settings.heroOverrides?.nudge ?? null}
              fallback={settings.heroId}
              onChange={(id) => setOverride('nudge', id)}
              label="Hero for random nudges"
            />
          }
        />

        <Field
          label="Tone"
          hint={
            settings.tone === 'plain'
              ? 'Neutral wording. The hero still appears, but speaks like a task manager.'
              : 'Each hero has their own lines for reminders, nudges and empty screens.'
          }
          control={
            <select
              className="field-input is-hero"
              aria-label="Tone of voice"
              value={settings.tone}
              onChange={(e) => void patch({ tone: e.target.value as Tone })}
            >
              {TONES.map((tone) => (
                <option key={tone.id} value={tone.id}>
                  {tone.label}
                </option>
              ))}
            </select>
          }
        />
      </Section>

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
          hint="The one-click default. On a reminder it moves the next fire; on a nudge it just stops the nudging for a while — the todo stays on today's list."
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

        <div className="set-field is-stacked">
          <div className="set-field-text">
            <span className="set-label">Other snooze lengths</span>
            <span className="set-hint">
              Offered behind the arrow next to Snooze. Remove them all to leave just the
              one-click default.
            </span>
          </div>
          <PresetEditor
            presets={settings.snoozePresets ?? []}
            onChange={(next) => void patch({ snoozePresets: next })}
          />
        </div>
      </Section>

      <Section title="Progress" note="Streaks and totals on the Today screen.">
        <Field
          label="Show the stats widget"
          hint="Current streak, today's progress, the week's total and your best run. A streak is a run of days where you cleared the whole list."
          control={
            <Toggle
              checked={settings.statsWidget}
              onChange={(v) => void patch({ statsWidget: v })}
              label="Show the stats widget on Today"
            />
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
              label={`Start ${appName(getHero(settings.heroId))} when Windows starts`}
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
          {appName(getHero(settings.heroId))} {info.version} · {info.platform}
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

/**
 * The selected hero, as they'll actually appear: their artwork, their accent, and
 * a line from their own bank in the current tone.
 *
 * Only the selected hero is rendered, not one preview per card. Six copies of a
 * 225KB inlined SVG would be over a megabyte of DOM on a settings page, and the
 * choice is easier to judge from one figure at a usable size anyway.
 */
function HeroPreview({ heroId, tone }: { heroId: HeroId; tone: Tone }): React.JSX.Element {
  const hero = getHero(heroId)
  // Bumping this replays the drop and rolls a different line from the bank.
  const [take, setTake] = useState(0)
  const seed = `${hero.id}-${take}`

  return (
    <div className="hero-preview" style={heroCssVars(hero) as React.CSSProperties}>
      <div className="hero-preview-stage">
        <span className="hero-preview-thread" aria-hidden="true" />
        <HeroAnimation hero={hero} width={52} playToken={seed} />
      </div>

      <p className="hero-preview-line">
        {speak('reminder', 'call the dentist', seed, hero.id, tone)}
      </p>

      <button
        className="hero-preview-again"
        onClick={() => setTake((t) => t + 1)}
        title="Replay the drop and roll another line"
      >
        Again
      </button>

      {/* Which colour does what, since the two roles aren't guessable from a
          swatch alone. Shows the configured values, not the on-dark variants. */}
      <dl className="hero-roles">
        <div className="hero-role">
          <dt>
            <span className="hero-role-dot is-primary" aria-hidden="true" />
            Primary
          </dt>
          <dd className="tnum">{hero.primaryColor}</dd>
          <dd className="hero-role-use">rim, thread, streak</dd>
        </div>
        <div className="hero-role">
          <dt>
            <span className="hero-role-dot is-secondary" aria-hidden="true" />
            Secondary
          </dt>
          <dd className="tnum">{hero.secondaryColor}</dd>
          <dd className="hero-role-use">buttons, highlights</dd>
        </div>
      </dl>

      {isPlaceholder(hero) && (
        <p className="hero-preview-note">
          Borrowing Spider-Man&apos;s animation, tinted to {hero.name}&apos;s primary. Point{' '}
          <code>lottiePath</code> at a real file and this note disappears.
        </p>
      )}
    </div>
  )
}

/**
 * The snooze-preset chips. Sorting and de-duplication happen on write in the
 * main process, so this only has to reject what isn't a usable number and let
 * the round-trip decide the final order.
 */
function PresetEditor({
  presets,
  onChange
}: {
  presets: number[]
  onChange: (next: number[]) => void
}): React.JSX.Element {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  function add(): void {
    const minutes = Number(draft.trim())
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 10080) {
      setError('Enter a whole number of minutes, from 1 to 10080 (a week).')
      return
    }
    if (presets.includes(Math.round(minutes))) {
      setError('That one’s already in the list.')
      return
    }
    if (presets.length >= 6) {
      setError('Six is the most the popup menu can show.')
      return
    }
    setError(null)
    setDraft('')
    onChange([...presets, Math.round(minutes)])
  }

  return (
    <div className="presets">
      <div className="preset-chips">
        {presets.length === 0 && <span className="preset-empty">No alternatives.</span>}
        {presets.map((minutes) => (
          <span key={minutes} className="preset-chip tnum">
            {formatSnooze(minutes)}
            <button
              className="preset-remove"
              aria-label={`Remove ${formatSnooze(minutes)} snooze option`}
              onClick={() => onChange(presets.filter((m) => m !== minutes))}
            >
              <Icon name="close" size={10} />
            </button>
          </span>
        ))}
      </div>

      <div className="inline-fields">
        <input
          type="number"
          className="field-input is-tight"
          min={1}
          max={10080}
          placeholder="20"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          aria-label="New snooze length in minutes"
        />
        <span className="dash-sep">min</span>
        <button className="btn" onClick={add} disabled={draft.trim() === ''}>
          Add
        </button>
      </div>

      {error && <p className="warn">{error}</p>}
    </div>
  )
}

/** Hero picker for one popup kind. The empty value means "follow the default". */
function HeroSelect({
  value,
  fallback,
  onChange,
  label
}: {
  value: HeroId | null
  fallback: HeroId
  onChange: (id: HeroId | null) => void
  label: string
}): React.JSX.Element {
  return (
    <select
      className="field-input is-hero"
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : (e.target.value as HeroId))}
    >
      <option value="">Same as default ({getHero(fallback).name})</option>
      {HERO_LIST.map((hero) => (
        <option key={hero.id} value={hero.id}>
          {hero.name}
        </option>
      ))}
    </select>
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
