import { useMemo, useRef, useState } from 'react'
import { parseQuickAdd } from '@shared/parse'
import { formatDateTime, fromLocalInputValue, relativeTime, toLocalInputValue } from '@shared/time'
import type { Repeat } from '@shared/types'

type Kind = 'todo' | 'reminder'

interface Props {
  onDone: () => void
}

/** Opening default for a reminder: an hour out, rounded down to five minutes. */
function defaultDue(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  d.setMinutes(Math.floor(d.getMinutes() / 5) * 5, 0, 0)
  return toLocalInputValue(d.getTime())
}

export function AddView({ onDone }: Props): React.JSX.Element {
  const [kind, setKind] = useState<Kind>('todo')
  const [text, setText] = useState('')
  const [when, setWhen] = useState(defaultDue)
  const [repeat, setRepeat] = useState<Repeat>('none')
  const [added, setAdded] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const dueAt = fromLocalInputValue(when)
  const valid = text.trim().length > 0 && (kind === 'todo' || Number.isFinite(dueAt))

  // Reminders accept the same phrasing as the quick-add bar, so "gym at 6pm"
  // fills the time field instead of being typed twice.
  const parsed = useMemo(
    () => (kind === 'reminder' ? parseQuickAdd(text) : null),
    [kind, text]
  )
  const suggestion = parsed && !parsed.usedDefault && parsed.text.trim().length > 0 ? parsed : null

  async function submit(keepGoing: boolean): Promise<void> {
    if (!valid) return
    const label = text.trim()

    if (kind === 'todo') {
      await window.api.todos.create(label)
    } else {
      await window.api.reminders.create({ text: label, dueAt, repeat })
    }

    setAdded((prev) => [label, ...prev].slice(0, 5))
    setText('')
    if (kind === 'reminder') {
      setWhen(defaultDue())
      setRepeat('none')
    }
    if (keepGoing) inputRef.current?.focus()
    else onDone()
  }

  function applySuggestion(): void {
    if (!suggestion) return
    setText(suggestion.text)
    setWhen(toLocalInputValue(suggestion.dueAt))
    setRepeat(suggestion.repeat)
  }

  return (
    <div className="page page-narrow">
      <header className="page-head">
        <div>
          <h1 className="page-title">Add</h1>
          <p className="page-sub">
            {kind === 'todo'
              ? "Goes on today's list. Nudged at random during work hours."
              : 'Fires once at the time you set, or on a repeat.'}
          </p>
        </div>
        <button className="btn btn-ghost" onClick={onDone}>
          Close
        </button>
      </header>

      <div className="segmented" role="tablist" aria-label="What to add">
        <button
          role="tab"
          aria-selected={kind === 'todo'}
          className={kind === 'todo' ? 'is-active' : ''}
          onClick={() => setKind('todo')}
        >
          Todo for today
        </button>
        <button
          role="tab"
          aria-selected={kind === 'reminder'}
          className={kind === 'reminder' ? 'is-active' : ''}
          onClick={() => setKind('reminder')}
        >
          Scheduled reminder
        </button>
      </div>

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          void submit(true)
        }}
      >
        <label className="field">
          <span className="field-label">
            {kind === 'todo' ? 'What needs doing today?' : 'What should I remind you about?'}
          </span>
          <input
            ref={inputRef}
            className="field-input"
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            placeholder={kind === 'todo' ? 'Finish the graph problems' : 'Call the dentist'}
          />
        </label>

        {kind === 'reminder' && (
          <>
            {suggestion && (
              <button type="button" className="suggest" onClick={applySuggestion}>
                Read that as <strong>{suggestion.text}</strong> at{' '}
                <strong>{formatDateTime(suggestion.dueAt)}</strong>
                {suggestion.repeat !== 'none' && <> · {suggestion.repeat}</>}. Use it?
              </button>
            )}

            <div className="field-row">
              <label className="field">
                <span className="field-label">When</span>
                <input
                  className="field-input"
                  type="datetime-local"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Repeat</span>
                <select
                  className="field-input"
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as Repeat)}
                >
                  <option value="none">One-off</option>
                  <option value="daily">Every day</option>
                  <option value="weekly">Every week</option>
                </select>
              </label>
            </div>

            <p className="field-note">
              {Number.isFinite(dueAt)
                ? `Fires ${relativeTime(dueAt)}.`
                : 'Pick a valid date and time.'}
            </p>
          </>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={!valid}>
            Add another
          </button>
          <button
            className="btn"
            type="button"
            disabled={!valid}
            onClick={() => void submit(false)}
          >
            Add and close
          </button>
        </div>
      </form>

      {added.length > 0 && (
        <div className="added">
          <p className="added-head">Added just now</p>
          <ul>
            {added.map((label, i) => (
              <li key={`${label}-${i}`}>{label}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
