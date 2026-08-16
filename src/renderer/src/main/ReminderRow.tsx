import { useState } from 'react'
import { motion } from 'framer-motion'
import { Icon } from '@renderer/shared/Icon'
import type { Reminder, Repeat } from '@shared/types'
import {
  formatTime,
  fromLocalInputValue,
  nextFireTime,
  relativeTime,
  repeatLabel,
  toLocalInputValue
} from '@shared/time'

interface Props {
  reminder: Reminder
  now: number
}

export function ReminderRow({ reminder, now }: Props): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const due = nextFireTime(reminder)
  const isOverdue = due <= now

  if (editing) {
    return <EditRow reminder={reminder} onClose={() => setEditing(false)} />
  }

  return (
    <motion.li
      className={`item item-reminder${isOverdue ? ' is-overdue' : ''}`}
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <span className="item-time">{formatTime(due)}</span>
      <span className="item-text is-static">{reminder.text}</span>

      <span className="item-meta">
        {reminder.snoozedUntil !== null && <span className="chip">snoozed</span>}
        {reminder.repeat !== 'none' && <span className="chip">{repeatLabel(reminder.repeat)}</span>}
        <span className="item-rel">{relativeTime(due, now)}</span>
      </span>

      <span className="item-actions">
        <button
          className="icon-btn icon-btn-done"
          title="Mark done"
          aria-label={`Mark "${reminder.text}" done`}
          onClick={() => void window.api.reminders.complete(reminder.id)}
        >
          <Icon name="check" />
        </button>
        <button
          className="icon-btn"
          title="Edit"
          aria-label={`Edit "${reminder.text}"`}
          onClick={() => setEditing(true)}
        >
          <Icon name="pencil" />
        </button>
        <button
          className="icon-btn icon-btn-danger"
          title="Delete"
          aria-label={`Delete "${reminder.text}"`}
          onClick={() => void window.api.reminders.remove(reminder.id)}
        >
          <Icon name="trash" />
        </button>
      </span>
    </motion.li>
  )
}

function EditRow({
  reminder,
  onClose
}: {
  reminder: Reminder
  onClose: () => void
}): React.JSX.Element {
  const [text, setText] = useState(reminder.text)
  const [when, setWhen] = useState(() => toLocalInputValue(reminder.dueAt))
  const [repeat, setRepeat] = useState<Repeat>(reminder.repeat)

  const dueAt = fromLocalInputValue(when)
  const valid = text.trim().length > 0 && Number.isFinite(dueAt)

  async function save(): Promise<void> {
    if (!valid) return
    await window.api.reminders.update(reminder.id, {
      text: text.trim(),
      dueAt,
      repeat,
      // Editing the schedule cancels any pending snooze — the new time wins.
      snoozedUntil: null
    })
    onClose()
  }

  return (
    <motion.li className="item item-editing" layout>
      <input
        className="field-input"
        value={text}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void save()
          if (e.key === 'Escape') onClose()
        }}
        aria-label="Reminder text"
      />
      <input
        className="field-input"
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        aria-label="Due"
      />
      <select
        className="field-input"
        value={repeat}
        onChange={(e) => setRepeat(e.target.value as Repeat)}
        aria-label="Repeat"
      >
        <option value="none">One-off</option>
        <option value="daily">Daily</option>
        <option value="weekly">Weekly</option>
      </select>
      <span className="item-actions is-open">
        <button className="btn btn-sm btn-primary" disabled={!valid} onClick={() => void save()}>
          Save
        </button>
        <button className="btn btn-sm btn-ghost" onClick={onClose}>
          Cancel
        </button>
      </span>
    </motion.li>
  )
}
