import { AnimatePresence } from 'framer-motion'
import { ReminderRow } from './ReminderRow'
import { groupUpcoming } from './grouping'
import type { Reminder, Settings } from '@shared/types'
import { dayKey } from '@shared/time'
import { idleLine } from '@shared/voice'

interface Props {
  reminders: Reminder[]
  now: number
  settings: Settings | null
  onAdd: () => void
}

export function UpcomingView({ reminders, now, settings, onAdd }: Props): React.JSX.Element {
  const groups = groupUpcoming(reminders, now)
  const total = groups.reduce((n, g) => n + g.items.length, 0)

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Upcoming</h1>
          {total > 0 && (
            <p className="page-sub">
              {total} scheduled {total === 1 ? 'reminder' : 'reminders'}
            </p>
          )}
        </div>
        <button className="btn btn-primary" onClick={onAdd}>
          Add
        </button>
      </header>

      {groups.length === 0 && (
        <p className="empty-quote">
          {idleLine('upcoming', dayKey(now), settings?.heroId, settings?.tone)}
        </p>
      )}

      {groups.map((group) => (
          <section key={group.key} className="group">
            <h2 className={`group-label${group.key === 'overdue' ? ' is-overdue' : ''}`}>
              {group.label}
              <span className="group-count">{group.items.length}</span>
            </h2>
            <ul className="list">
              <AnimatePresence initial={false}>
                {group.items.map((r) => (
                  <ReminderRow key={r.id} reminder={r} now={now} />
                ))}
              </AnimatePresence>
            </ul>
        </section>
      ))}
    </div>
  )
}
