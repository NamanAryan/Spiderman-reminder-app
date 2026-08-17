import { contextBridge, ipcRenderer } from 'electron'
import type { RendererApi } from '../shared/api'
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
} from '../shared/types'

/**
 * The single surface the renderers are allowed to touch: explicit, narrowly
 * typed methods over IPC. No raw ipcRenderer, no node integration.
 */
const api: RendererApi = {
  reminders: {
    list: (): Promise<Reminder[]> => ipcRenderer.invoke('reminders:list'),
    create: (input: NewReminderInput): Promise<Reminder> =>
      ipcRenderer.invoke('reminders:create', input),
    update: (id: string, patch: Partial<Reminder>): Promise<Reminder | null> =>
      ipcRenderer.invoke('reminders:update', id, patch),
    remove: (id: string): Promise<boolean> => ipcRenderer.invoke('reminders:delete', id),
    complete: (id: string): Promise<Reminder | null> => ipcRenderer.invoke('reminders:complete', id),
    reopen: (id: string, dueAt: number): Promise<Reminder | null> =>
      ipcRenderer.invoke('reminders:reopen', id, dueAt)
  },

  todos: {
    list: (): Promise<Todo[]> => ipcRenderer.invoke('todos:list'),
    create: (text: string, day?: string): Promise<Todo> =>
      ipcRenderer.invoke('todos:create', text, day),
    update: (id: string, patch: Partial<Todo>): Promise<Todo | null> =>
      ipcRenderer.invoke('todos:update', id, patch),
    remove: (id: string): Promise<boolean> => ipcRenderer.invoke('todos:delete', id),
    setCompleted: (id: string, completed: boolean): Promise<Todo | null> =>
      ipcRenderer.invoke('todos:set-completed', id, completed)
  },

  rollover: {
    get: (): Promise<Rollover | null> => ipcRenderer.invoke('rollover:get'),
    resolve: (carryIds: string[]): Promise<void> => ipcRenderer.invoke('rollover:resolve', carryIds)
  },

  history: {
    list: (): Promise<HistoryEntry[]> => ipcRenderer.invoke('history:list'),
    clear: (): Promise<void> => ipcRenderer.invoke('history:clear')
  },

  settings: {
    get: (): Promise<Settings> => ipcRenderer.invoke('settings:get'),
    set: (patch: Partial<Settings>): Promise<SettingsResult> =>
      ipcRenderer.invoke('settings:set', patch)
  },

  app: {
    info: (): Promise<AppInfo> => ipcRenderer.invoke('app:info'),
    showMain: (): Promise<void> => ipcRenderer.invoke('window:show-main'),
    toggleDnd: (): Promise<boolean> => ipcRenderer.invoke('dnd:toggle')
  },

  popup: {
    onShow: (cb: (payload: PopupPayload) => void): (() => void) => {
      const handler = (_e: Electron.IpcRendererEvent, payload: PopupPayload): void => cb(payload)
      ipcRenderer.on('popup:show', handler)
      return () => ipcRenderer.off('popup:show', handler)
    },
    action: (kind: PopupKind, id: string, action: PopupAction, minutes?: number): Promise<void> =>
      ipcRenderer.invoke('popup:action', kind, id, action, minutes),
    // The popup window is mostly empty space; the renderer reports whether the
    // pointer is actually over the card so clicks pass through the rest.
    setInteractive: (interactive: boolean): void =>
      ipcRenderer.send('popup:set-interactive', interactive)
  },

  quickAdd: {
    onOpen: (cb: () => void): (() => void) => {
      const handler = (): void => cb()
      ipcRenderer.on('quickadd:opened', handler)
      return () => ipcRenderer.off('quickadd:opened', handler)
    },
    submit: (input: NewReminderInput): Promise<Reminder> =>
      ipcRenderer.invoke('quickadd:submit', input),
    submitTodo: (text: string): Promise<Todo> => ipcRenderer.invoke('quickadd:submit-todo', text),
    cancel: (): void => ipcRenderer.send('quickadd:cancel')
  },

  /** Main-window notification that persisted state changed. */
  onRemindersChanged: (cb: () => void): (() => void) => {
    const handler = (): void => cb()
    ipcRenderer.on('reminders:changed', handler)
    return () => ipcRenderer.off('reminders:changed', handler)
  }
}

contextBridge.exposeInMainWorld('api', api)
