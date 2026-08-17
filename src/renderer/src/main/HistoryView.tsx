import { Icon } from '@renderer/shared/Icon'
import type { HistoryEntry, Reminder, Settings, Todo } from '@shared/types'
import { dayKey, formatDayLabel, formatTime } from '@shared/time'
import { idleLine } from '@shared/voice'

interface Props {
  history: HistoryEntry[]
  reminders: Reminder[]
  todos: Todo[]
  today: string
  settings: Settings | null
}

interface Day {
  key: string
  todos: Todo[]
  entries: HistoryEntry[]
}

/** Reminder log and past todo lists, merged into one day-by-day timeline. */
function buildDays(history: HistoryEntry[], todos: Todo[], today: string): Day[] {
  const byDay = new Map<string, Day>()

  const dayFor = (key: string): Day => {
    let day = byDay.get(key)
    if (!day) {
      day = { key, todos: [], entries: [] }
      byDay.set(key, day)
    }
    return day
  }

  for (const entry of history) dayFor(dayKey(entry.at)).entries.push(entry)
  // Today's list lives on the Today page; history starts from yesterday.
  for (const todo of todos) if (todo.day < today) dayFor(todo.day).todos.push(todo)

  return [...byDay.values()]
    .map((d) => ({
      ...d,
      todos: d.todos.sort((a, b) => a.createdAt - b.createdAt),
      entries: d.entries.sort((a, b) => b.at - a.at)
    }))
    .sort((a, b) => (a.key < b.key ? 1 : -1))
}

export function HistoryView({
  history,
  reminders,
  todos,
  today,
  settings
}: Props): React.JSX.Element {
  const days = buildDays(history, todos, today)
  // A one-off you completed can be put back on the schedule from here.
  const completedIds = new Set(reminders.filter((r) => r.completed).map((r) => r.id))

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">History</h1>
        {history.length > 0 && (
          <button className="btn btn-ghost" onClick={() => void window.api.history.clear()}>
            Clear log
          </button>
        )}
      </header>

      {days.length === 0 && (
        <p className="empty-quote">
          {idleLine('history', today, settings?.heroId, settings?.tone)}
        </p>
      )}

      {days.map((day) => {
          const done = day.todos.filter((t) => t.completed).length
          return (
            <section key={day.key} className="group">
              <h2 className="group-label">
                {formatDayLabel(day.key)}
                {day.todos.length > 0 && (
                  <span className="group-count">
                    {done}/{day.todos.length} todos
                  </span>
                )}
              </h2>

              <ul className="list">
                {day.todos.map((todo) => (
                  <li key={todo.id} className={`item is-log${todo.completed ? ' is-done' : ''}`}>
                    <span className="log-mark" aria-hidden="true">
                      {todo.completed ? <Icon name="check" size={13} /> : <span className="dash" />}
                    </span>
                    <span className="item-text is-static">{todo.text}</span>
                    <span className="item-meta">
                      <span className="chip">{todo.completed ? 'done' : 'missed'}</span>
                    </span>
                  </li>
                ))}

                {day.entries.map((entry) => (
                  <li key={entry.id} className={`item is-log is-${entry.action}`}>
                    <span className="item-time">{formatTime(entry.at)}</span>
                    <span className="item-text is-static">{entry.text}</span>
                    <span className="item-meta">
                      <span className="chip">{entry.action}</span>
                    </span>
                    <span className="item-actions">
                      {entry.action === 'done' && completedIds.has(entry.reminderId) && (
                        <button
                          className="icon-btn"
                          title="Put back on the schedule"
                          aria-label={`Restore "${entry.text}"`}
                          onClick={() =>
                            void window.api.reminders.reopen(
                              entry.reminderId,
                              Date.now() + 60 * 60 * 1000
                            )
                          }
                        >
                          <Icon name="undo" />
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
          </section>
        )
      })}
    </div>
  )
}
