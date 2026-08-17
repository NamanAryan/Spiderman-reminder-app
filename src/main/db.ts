import { randomUUID } from 'node:crypto'
import Store from 'electron-store'
import type {
  AppState,
  HistoryAction,
  HistoryEntry,
  NewReminderInput,
  Reminder,
  Rollover,
  Settings,
  Todo
} from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import { advanceRecurring, dayKey, MINUTE } from '../shared/time'

/**
 * Every read/write of persisted state goes through this module. It is the only
 * place that knows the storage engine, so swapping electron-store for SQL later
 * means rewriting this file and nothing else.
 *
 * Reminders and todos are kept in separate collections on purpose — they share
 * no fields beyond an id and some text, and conflating them would mean one of
 * them carrying columns that never apply.
 */
const store = new Store<AppState>({
  name: 'spider-reminders',
  defaults: { reminders: [], todos: [], history: [], settings: DEFAULT_SETTINGS },
  clearInvalidConfig: true
})

const MAX_HISTORY = 500

export function getStorePath(): string {
  return store.path
}

// --- reminders --------------------------------------------------------------

export function listReminders(): Reminder[] {
  return store.get('reminders')
}

function saveReminders(reminders: Reminder[]): void {
  store.set('reminders', reminders)
}

export function createReminder(input: NewReminderInput): Reminder {
  const reminder: Reminder = {
    id: randomUUID(),
    text: input.text.trim(),
    dueAt: input.dueAt,
    repeat: input.repeat,
    completed: false,
    snoozedUntil: null,
    lastFiredAt: null,
    createdAt: Date.now()
  }
  saveReminders([...listReminders(), reminder])
  return reminder
}

export function updateReminder(id: string, patch: Partial<Reminder>): Reminder | null {
  const reminders = listReminders()
  const i = reminders.findIndex((r) => r.id === id)
  if (i === -1) return null
  const next: Reminder = { ...reminders[i], ...patch, id, createdAt: reminders[i].createdAt }
  reminders[i] = next
  saveReminders(reminders)
  return next
}

export function deleteReminder(id: string): boolean {
  const reminders = listReminders()
  const next = reminders.filter((r) => r.id !== id)
  if (next.length === reminders.length) return false
  saveReminders(next)
  return true
}

export function getReminder(id: string): Reminder | undefined {
  return listReminders().find((r) => r.id === id)
}

/** Called when the scheduler pushes a reminder to the popup. */
export function markFired(id: string): void {
  updateReminder(id, { lastFiredAt: Date.now() })
}

/**
 * "Done". One-off reminders are marked complete; recurring ones roll forward to
 * their next occurrence. Either way the snooze is cleared and history is logged.
 */
export function completeReminder(id: string): Reminder | null {
  const reminder = getReminder(id)
  if (!reminder) return null

  addHistory(reminder, 'done')

  if (reminder.repeat === 'none') {
    return updateReminder(id, { completed: true, snoozedUntil: null })
  }
  return updateReminder(id, {
    dueAt: advanceRecurring(reminder.dueAt, reminder.repeat),
    snoozedUntil: null,
    completed: false
  })
}

/** "Snooze". Pushes the next fire out without touching the underlying schedule. */
export function snoozeReminder(id: string, minutes: number): Reminder | null {
  const reminder = getReminder(id)
  if (!reminder) return null
  addHistory(reminder, 'snoozed')
  return updateReminder(id, { snoozedUntil: Date.now() + minutes * MINUTE })
}

/** Un-complete a one-off reminder from the history view. */
export function reopenReminder(id: string, dueAt: number): Reminder | null {
  return updateReminder(id, { completed: false, dueAt, snoozedUntil: null })
}

// --- todos ------------------------------------------------------------------

export function listTodos(): Todo[] {
  // Fields added in later versions are backfilled on read, the same way settings
  // merge over defaults. Without this a todo written before snoozing existed has
  // `snoozedUntil: undefined`, which fails both branches of the nudge filter and
  // would quietly drop that todo out of nudges for good.
  return (store.get('todos') ?? []).map((t) => ({ ...t, snoozedUntil: t.snoozedUntil ?? null }))
}

function saveTodos(todos: Todo[]): void {
  store.set('todos', todos)
}

export function listTodosForDay(day: string = dayKey()): Todo[] {
  return listTodos()
    .filter((t) => t.day === day)
    .sort((a, b) => a.createdAt - b.createdAt)
}

export function createTodo(text: string, day: string = dayKey()): Todo {
  const todo: Todo = {
    id: randomUUID(),
    text: text.trim(),
    day,
    completed: false,
    completedAt: null,
    createdAt: Date.now(),
    carriedFrom: null,
    lastNudgedAt: null,
    snoozedUntil: null
  }
  saveTodos([...listTodos(), todo])
  return todo
}

export function updateTodo(id: string, patch: Partial<Todo>): Todo | null {
  const todos = listTodos()
  const i = todos.findIndex((t) => t.id === id)
  if (i === -1) return null
  const next: Todo = { ...todos[i], ...patch, id, createdAt: todos[i].createdAt }
  todos[i] = next
  saveTodos(todos)
  return next
}

export function deleteTodo(id: string): boolean {
  const todos = listTodos()
  const next = todos.filter((t) => t.id !== id)
  if (next.length === todos.length) return false
  saveTodos(next)
  return true
}

export function getTodo(id: string): Todo | undefined {
  return listTodos().find((t) => t.id === id)
}

export function setTodoCompleted(id: string, completed: boolean): Todo | null {
  return updateTodo(id, { completed, completedAt: completed ? Date.now() : null })
}

export function markTodoNudged(id: string): void {
  updateTodo(id, { lastNudgedAt: Date.now() })
}

/**
 * "Snooze" on a nudge popup. The todo stays on today's list — this only holds it
 * back from being nudged again for a while, so quieting the interruption never
 * quietly defers the task itself.
 */
export function snoozeTodo(id: string, minutes: number): Todo | null {
  return updateTodo(id, { snoozedUntil: Date.now() + minutes * MINUTE })
}

/**
 * Today's still-open todos, least recently nudged first so nudges rotate.
 * Anything snoozed is held back until its time is up.
 */
export function pendingTodosForNudge(day: string = dayKey(), now = Date.now()): Todo[] {
  return listTodosForDay(day)
    .filter((t) => !t.completed && (t.snoozedUntil === null || t.snoozedUntil <= now))
    .sort((a, b) => (a.lastNudgedAt ?? 0) - (b.lastNudgedAt ?? 0))
}

/**
 * Open todos regardless of snooze, for the "+N more left today" note and the
 * nudge loop's decision about whether there's anything left to do at all.
 */
export function openTodosForDay(day: string = dayKey()): Todo[] {
  return listTodosForDay(day).filter((t) => !t.completed)
}

// --- day rollover -----------------------------------------------------------

/**
 * Unfinished todos from before today. Returns null once the prompt has been
 * resolved for today, so we ask at most once a day.
 */
export function getRollover(now = Date.now()): Rollover | null {
  const today = dayKey(now)
  if (getSettings().rolloverHandledDay === today) return null

  const items = listTodos()
    .filter((t) => !t.completed && t.day < today)
    .sort((a, b) => a.createdAt - b.createdAt)

  if (items.length === 0) {
    // Nothing to ask about — record it so we don't re-check all day.
    setSettings({ rolloverHandledDay: today })
    return null
  }
  return { items, today }
}

/** Move the given todos onto today; everything else is left in the past. */
export function resolveRollover(carryIds: string[], now = Date.now()): void {
  const today = dayKey(now)
  const carry = new Set(carryIds)
  const todos = listTodos().map((t) =>
    carry.has(t.id) && !t.completed && t.day < today
      ? {
          ...t,
          day: today,
          carriedFrom: t.carriedFrom ?? t.day,
          // A new day is a clean slate: it can be nudged again immediately, and
          // yesterday's snooze doesn't carry across with it.
          lastNudgedAt: null,
          snoozedUntil: null
        }
      : t
  )
  saveTodos(todos)
  setSettings({ rolloverHandledDay: today })
}

// --- history ----------------------------------------------------------------

export function listHistory(): HistoryEntry[] {
  return store.get('history')
}

function addHistory(reminder: Reminder, action: HistoryAction): void {
  const entry: HistoryEntry = {
    id: randomUUID(),
    reminderId: reminder.id,
    text: reminder.text,
    action,
    at: Date.now()
  }
  // Newest first, capped so the JSON file can't grow without bound.
  store.set('history', [entry, ...listHistory()].slice(0, MAX_HISTORY))
}

export function clearHistory(): void {
  store.set('history', [])
}

// --- settings ---------------------------------------------------------------

export function getSettings(): Settings {
  // Merge over defaults so a config written by an older version stays valid.
  return { ...DEFAULT_SETTINGS, ...store.get('settings') }
}

export function setSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch }
  if (patch.snoozePresets !== undefined) next.snoozePresets = normalisePresets(patch.snoozePresets)
  store.set('settings', next)
  return next
}

/**
 * Snooze presets are a menu, so they have to be whole minutes, in range, unique
 * and in order however they were entered. Capped at six because the popup menu
 * is a small floating panel, not a scrolling list.
 */
function normalisePresets(presets: number[]): number[] {
  const clean = presets
    .map((n) => Math.round(n))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 10080)
  return [...new Set(clean)].sort((a, b) => a - b).slice(0, 6)
}
