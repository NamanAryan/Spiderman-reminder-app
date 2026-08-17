import type {
  AppInfo,
  HistoryEntry,
  NewReminderInput,
  PopupAction,
  PopupKind,
  PopupPayload,
  Reminder,
  Rollover,
  Settings,
  SettingsResult,
  Todo
} from './types'

/**
 * The contract between the main process and every renderer. It lives in
 * `shared/` rather than in the preload so the windows can depend on the shape
 * of the bridge without importing its implementation.
 *
 * Subscription methods return an unsubscribe function.
 */
export interface RendererApi {
  reminders: {
    list: () => Promise<Reminder[]>
    create: (input: NewReminderInput) => Promise<Reminder>
    update: (id: string, patch: Partial<Reminder>) => Promise<Reminder | null>
    remove: (id: string) => Promise<boolean>
    complete: (id: string) => Promise<Reminder | null>
    reopen: (id: string, dueAt: number) => Promise<Reminder | null>
  }
  todos: {
    list: () => Promise<Todo[]>
    create: (text: string, day?: string) => Promise<Todo>
    update: (id: string, patch: Partial<Todo>) => Promise<Todo | null>
    remove: (id: string) => Promise<boolean>
    setCompleted: (id: string, completed: boolean) => Promise<Todo | null>
  }
  rollover: {
    get: () => Promise<Rollover | null>
    /** Ids to move onto today; anything omitted stays archived on its own day. */
    resolve: (carryIds: string[]) => Promise<void>
  }
  history: {
    list: () => Promise<HistoryEntry[]>
    clear: () => Promise<void>
  }
  settings: {
    get: () => Promise<Settings>
    set: (patch: Partial<Settings>) => Promise<SettingsResult>
  }
  app: {
    info: () => Promise<AppInfo>
    showMain: () => Promise<void>
    /** Flip Do Not Disturb; resolves to the new state. */
    toggleDnd: () => Promise<boolean>
  }
  popup: {
    onShow: (cb: (payload: PopupPayload) => void) => () => void
    /** `minutes` overrides the configured snooze length; ignored by other actions. */
    action: (kind: PopupKind, id: string, action: PopupAction, minutes?: number) => Promise<void>
    setInteractive: (interactive: boolean) => void
  }
  quickAdd: {
    onOpen: (cb: () => void) => () => void
    submit: (input: NewReminderInput) => Promise<Reminder>
    submitTodo: (text: string) => Promise<Todo>
    cancel: () => void
  }
  onRemindersChanged: (cb: () => void) => () => void
}
