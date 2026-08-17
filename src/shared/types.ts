import type { HeroId } from './heroes'
import type { Tone } from './voice'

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
  /**
   * Snoozed from a nudge popup: this todo is held back from nudges until then.
   * It stays on today's list throughout — snoozing quiets the interruption, it
   * doesn't defer the task.
   */
  snoozedUntil: number | null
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
  /** The default snooze, used by the popup's main Snooze button. */
  snoozeMinutes: number
  /**
   * The alternatives offered behind the popup's Snooze button, in minutes.
   * Sorted and de-duplicated on write; an empty list hides the menu and leaves
   * just the one-click default.
   */
  snoozePresets: number[]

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

  /** Who appears in the popup, unless the kind that fired has an override. */
  heroId: HeroId
  /**
   * Per-popup-kind overrides. A kind that isn't listed — or is listed as null —
   * falls back to `heroId`, so switching the global default moves everything
   * that hasn't been pinned.
   */
  heroOverrides: Partial<Record<PopupKind, HeroId | null>>
  /** Whether heroes speak in their own voice or in neutral wording. */
  tone: Tone
  /** Show the streak and totals widget at the top of Today. */
  statsWidget: boolean
}

// --- popup ------------------------------------------------------------------

export type PopupKind = 'reminder' | 'nudge'
export type PopupAction = 'done' | 'snooze' | 'dismiss'

/** Payload sent to the popup window when anything fires. */
export interface PopupPayload {
  kind: PopupKind
  /** Reminder id or todo id, depending on `kind`. */
  id: string
  /** The line the hero says, with the task already woven in. */
  say: string
  /** Resolved by the main process from the global default plus any override. */
  heroId: HeroId
  /** Small line under the buttons — "+3 more left today", "2 more waiting". */
  note: string | null
  soundEnabled: boolean
  snoozeMinutes: number
  /** Alternative snooze lengths for the popup's menu; may be empty. */
  snoozePresets: number[]
  /** Current streak in days, so the hero can mention it when it's worth it. */
  streak: number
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
  snoozePresets: [5, 15, 30, 60],

  dnd: false,

  workStart: 10 * 60,
  workEnd: 19 * 60,
  nudgeMinMinutes: 45,
  nudgeMaxMinutes: 120,
  nudgesEnabled: true,

  rolloverHandledDay: null,

  heroId: 'spiderman',
  heroOverrides: {},
  tone: 'in-character',
  statsWidget: true
}
