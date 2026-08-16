export type Repeat = 'none' | 'daily' | 'weekly'

// --- scheduled reminders ----------------------------------------------------

export interface Reminder {
  id: string
  text: string
  /** Next scheduled fire time, epoch ms. For recurring reminders this advances on completion. */
  dueAt: number
  repeat: Repeat
  /** Only meaningful for `repeat === 'none'`. Recurring reminders never "complete" permanently. */
  completed: boolean
  /** When set, overrides `dueAt` for the next fire (used by Snooze). Cleared once acted on. */
  snoozedUntil: number | null
  lastFiredAt: number | null
  createdAt: number
}

// --- daily todos ------------------------------------------------------------

/**
 * A task that belongs to one calendar day. Deliberately a separate model from
 * Reminder: todos have no clock time, they're nudged at random instead.
 */
export interface Todo {
  id: string
  text: string
  /** Local day this todo belongs to, as `YYYY-MM-DD`. */
  day: string
  completed: boolean
  completedAt: number | null
  createdAt: number
  /** Day it was originally created on, when it was carried forward. */
  carriedFrom: string | null
  /** Last time a nudge showed this specific todo, so nudges rotate. */
  lastNudgedAt: number | null
}

// --- history ----------------------------------------------------------------

export type HistoryAction = 'done' | 'snoozed'

export interface HistoryEntry {
  id: string
  reminderId: string
  /** Snapshot of the text, so history survives deleting the reminder. */
  text: string
  action: HistoryAction
  at: number
}

// --- settings ---------------------------------------------------------------

export interface Settings {
  soundEnabled: boolean
  autoLaunch: boolean
  shortcut: string
  /** Global chord that toggles Do Not Disturb. */
  dndShortcut: string
  snoozeMinutes: number

  /** While on, nothing pops up at all — reminders or nudges. */
  dnd: boolean

  /** Nudges only fire between these, as minutes from local midnight. */
  workStart: number
  workEnd: number
  /** Random delay between nudges is drawn from this range, in minutes. */
  nudgeMinMinutes: number
  nudgeMaxMinutes: number
  nudgesEnabled: boolean

  /** Day key we last resolved the carry-over prompt for, so we ask once a day. */
  rolloverHandledDay: string | null
}

// --- popup ------------------------------------------------------------------

export type PopupKind = 'reminder' | 'nudge'
export type PopupAction = 'done' | 'snooze' | 'dismiss'

/** Payload sent to the popup window when anything fires. */
export interface PopupPayload {
  kind: PopupKind
  /** Reminder id or todo id, depending on `kind`. */
  id: string
  /** The line Spider-Man says, with the task already woven in. */
  say: string
  /** Small line under the buttons — "+3 more left today", "2 more waiting". */
  note: string | null
  soundEnabled: boolean
  snoozeMinutes: number
  /** Changes on every firing, so the animation replays. */
  firedAt: number
}

// --- inputs -----------------------------------------------------------------

export interface NewReminderInput {
  text: string
  dueAt: number
  repeat: Repeat
}

export interface AppInfo {
  version: string
  platform: string
  storePath: string
  isPackaged: boolean
  autoLaunchActive: boolean
}

export interface SettingsResult {
  settings: Settings
  /** True when the requested shortcut was rejected and the old one was kept. */
  shortcutFailed: boolean
}

/** Unfinished todos from earlier days, waiting on the once-a-day carry-over prompt. */
export interface Rollover {
  /** Todos left unfinished on days before today. */
  items: Todo[]
  /** Day the prompt is for; once handled it is written to settings. */
  today: string
}

export interface AppState {
  reminders: Reminder[]
  todos: Todo[]
  history: HistoryEntry[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  soundEnabled: false,
  autoLaunch: true,
  shortcut: 'Control+Shift+Space',
  dndShortcut: 'Control+Shift+D',
  snoozeMinutes: 10,

  dnd: false,

  workStart: 10 * 60,
  workEnd: 19 * 60,
  nudgeMinMinutes: 45,
  nudgeMaxMinutes: 120,
  nudgesEnabled: true,

  rolloverHandledDay: null
}
