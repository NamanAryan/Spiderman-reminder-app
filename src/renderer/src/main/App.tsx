import { useState } from 'react'
import { AddView } from './AddView'
import { HistoryView } from './HistoryView'
import { SettingsView } from './SettingsView'
import { TodayView } from './TodayView'
import { UpcomingView } from './UpcomingView'
import { useAppData } from './useAppData'
import { useHeroTheme } from '@renderer/shared/useHeroTheme'

type Page = 'today' | 'upcoming' | 'history' | 'settings' | 'add'

const NAV: { id: Page; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' }
]

export function App(): React.JSX.Element {
  // Add is a page rather than a tab: you go to it, add, and come back to
  // wherever you were.
  const [page, setPage] = useState<Page>('today')
  const [returnTo, setReturnTo] = useState<Page>('today')
  const { reminders, todos, history, settings, info, rollover, today, now } = useAppData()

  // Retints the whole window — nav, buttons, focus rings, toggles — whenever the
  // default hero changes. Applied at the document root rather than on a wrapper,
  // so nothing is left on the old palette.
  useHeroTheme(settings?.heroId)

  const openAdd = (): void => {
    setReturnTo(page === 'add' ? returnTo : page)
    setPage('add')
  }

  return (
    <div className="app">
      <nav className="nav" aria-label="Sections">
        <div className="nav-links">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-link${page === item.id ? ' is-active' : ''}`}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => setPage(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* The only persistent indicator in the app, and only while it's on. */}
        {settings?.dnd && (
          <button
            className="dnd-marker"
            title="Turn off Do Not Disturb"
            onClick={() => void window.api.app.toggleDnd()}
          >
            Do not disturb
          </button>
        )}
      </nav>

      <main className="content">
        {page === 'today' && (
          <TodayView
            todos={todos}
            history={history}
            today={today}
            rollover={rollover}
            settings={settings}
            onAdd={openAdd}
          />
        )}
        {page === 'upcoming' && (
          <UpcomingView reminders={reminders} now={now} settings={settings} onAdd={openAdd} />
        )}
        {page === 'history' && (
          <HistoryView
            history={history}
            reminders={reminders}
            todos={todos}
            today={today}
            settings={settings}
          />
        )}
        {page === 'settings' && settings && <SettingsView settings={settings} info={info} />}
        {page === 'add' && <AddView onDone={() => setPage(returnTo)} />}
      </main>
    </div>
  )
}
