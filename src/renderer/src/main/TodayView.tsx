import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Icon } from '@renderer/shared/Icon'
import { RolloverPrompt } from './RolloverPrompt'
import { StatsWidget } from './StatsWidget'
import type { HistoryEntry, Rollover, Settings, Todo } from '@shared/types'
import { idleLine } from '@shared/voice'

interface Props {
  todos: Todo[]
  history: HistoryEntry[]
  today: string
  rollover: Rollover | null
  settings: Settings | null
  onAdd: () => void
}

export function TodayView({
  todos,
  history,
  today,
  rollover,
  settings,
  onAdd
}: Props): React.JSX.Element {
  const mine = todos
    .filter((t) => t.day === today)
    .sort((a, b) => Number(a.completed) - Number(b.completed) || a.createdAt - b.createdAt)

  const done = mine.filter((t) => t.completed).length

  return (
    <div className="page">
      {rollover && <RolloverPrompt rollover={rollover} />}

      {settings?.statsWidget && <StatsWidget todos={todos} history={history} today={today} />}

      <header className="page-head">
        <div>
          <h1 className="page-title">Today</h1>
          {mine.length > 0 && (
            <p className="page-sub">
              {done} of {mine.length} done
            </p>
          )}
        </div>
        <button className="btn btn-primary" onClick={onAdd}>
          Add
        </button>
      </header>

      {mine.length === 0 ? (
        <p className="empty-quote">
          {idleLine('today', today, settings?.heroId, settings?.tone)}
        </p>
      ) : (
        <ul className="list">
          <AnimatePresence initial={false}>
            {mine.map((todo) => (
              <TodoRow key={todo.id} todo={todo} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}

function TodoRow({ todo }: { todo: Todo }): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(todo.text)

  async function save(): Promise<void> {
    const trimmed = text.trim()
    if (trimmed.length > 0 && trimmed !== todo.text) {
      await window.api.todos.update(todo.id, { text: trimmed })
    } else {
      setText(todo.text)
    }
    setEditing(false)
  }

  return (
    <motion.li
      className={`item${todo.completed ? ' is-done' : ''}`}
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <button
        className="check"
        role="checkbox"
        aria-checked={todo.completed}
        aria-label={`Mark "${todo.text}" ${todo.completed ? 'not done' : 'done'}`}
        onClick={() => void window.api.todos.setCompleted(todo.id, !todo.completed)}
      >
        {todo.completed && <Icon name="check" size={13} />}
      </button>

      {editing ? (
        <input
          className="item-edit"
          value={text}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void save()
            if (e.key === 'Escape') {
              setText(todo.text)
              setEditing(false)
            }
          }}
          aria-label="Todo text"
        />
      ) : (
        <button className="item-text" onClick={() => setEditing(true)} title="Click to edit">
          {todo.text}
        </button>
      )}

      {todo.carriedFrom && !todo.completed && <span className="chip">carried over</span>}

      <span className="item-actions">
        <button
          className="icon-btn icon-btn-danger"
          title="Delete"
          aria-label={`Delete "${todo.text}"`}
          onClick={() => void window.api.todos.remove(todo.id)}
        >
          <Icon name="trash" />
        </button>
      </span>
    </motion.li>
  )
}
