import { useCallback, useEffect, useState } from 'react'
import type { AppInfo, HistoryEntry, Reminder, Rollover, Settings, Todo } from '@shared/types'
import { dayKey } from '@shared/time'

export interface AppData {
  reminders: Reminder[]
  todos: Todo[]
  history: HistoryEntry[]
  settings: Settings | null
  info: AppInfo | null
  /** Unfinished todos from earlier days, until the once-a-day prompt is answered. */
  rollover: Rollover | null
  /** Local day key; changes at midnight, which re-renders Today as a fresh list. */
  today: string
  /** Ticks every 15s so relative times ("in 3 minutes") stay honest. */
  now: number
  reload: () => Promise<void>
}

export function useAppData(): AppData {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [todos, setTodos] = useState<Todo[]>([])
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [rollover, setRollover] = useState<Rollover | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const reload = useCallback(async () => {
    const [r, t, h, s, ro] = await Promise.all([
      window.api.reminders.list(),
      window.api.todos.list(),
      window.api.history.list(),
      window.api.settings.get(),
      window.api.rollover.get()
    ])
    setReminders(r)
    setTodos(t)
    setHistory(h)
    setSettings(s)
    setRollover(ro)
    setNow(Date.now())
  }, [])

  useEffect(() => {
    void reload()
    void window.api.app.info().then(setInfo)
    // The main process owns the data; it tells us whenever anything changes,
    // including writes that came from the popup or the quick-add bar.
    return window.api.onRemindersChanged(() => void reload())
  }, [reload])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(id)
  }, [])

  const today = dayKey(now)

  // Crossing midnight with the window open must roll the day over too, not just
  // relaunching the app.
  useEffect(() => {
    void reload()
  }, [today, reload])

  return { reminders, todos, history, settings, info, rollover, today, now, reload }
}
