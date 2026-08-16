import { useState } from 'react'
import type { Rollover } from '@shared/types'
import { formatDayLabel } from '@shared/time'

/**
 * The once-a-day carry-over question. It's a banner on Today rather than a modal
 * on launch — you get to answer it when you're ready to look at the list, and it
 * can't block anything else.
 */
export function RolloverPrompt({ rollover }: { rollover: Rollover }): React.JSX.Element {
  const [carry, setCarry] = useState<Set<string>>(() => new Set(rollover.items.map((t) => t.id)))

  const toggle = (id: string): void =>
    setCarry((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const n = rollover.items.length

  return (
    <section className="rollover" aria-label="Unfinished from earlier">
      <p className="rollover-head">
        {n} unfinished {n === 1 ? 'todo' : 'todos'} from earlier. Bring any onto today?
      </p>

      <ul className="rollover-list">
        {rollover.items.map((todo) => (
          <li key={todo.id}>
            <label className="rollover-item">
              <input
                type="checkbox"
                checked={carry.has(todo.id)}
                onChange={() => toggle(todo.id)}
              />
              <span className="rollover-text">{todo.text}</span>
              <span className="chip">{formatDayLabel(todo.day)}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className="rollover-actions">
        <button
          className="btn btn-primary"
          onClick={() => void window.api.rollover.resolve([...carry])}
        >
          {carry.size === 0
            ? 'Archive all'
            : `Carry ${carry.size} over${carry.size < n ? `, archive ${n - carry.size}` : ''}`}
        </button>
        <button className="btn btn-ghost" onClick={() => void window.api.rollover.resolve([])}>
          Archive everything
        </button>
      </div>
    </section>
  )
}
