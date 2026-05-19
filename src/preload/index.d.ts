import { ElectronAPI } from '@electron-toolkit/preload'

interface Api {
  db: {
    query: (sql: string, params?: unknown[]) => Promise<unknown[]>
    run: (sql: string, params?: unknown[]) => Promise<{ changes: number; lastInsertRowid: number }>
    get: (sql: string, params?: unknown[]) => Promise<unknown | undefined>
  }
  settings: {
    get: (key: string) => Promise<unknown>
    set: (key: string, value: unknown) => Promise<boolean>
  }
  app: {
    getPath: (name: string) => Promise<string>
  }
  dialog: {
    showOpenDialog: (options: Electron.OpenDialogOptions) => Promise<Electron.OpenDialogReturnValue>
    showSaveDialog: (options: Electron.SaveDialogOptions) => Promise<Electron.SaveDialogReturnValue>
  }
  shell: {
    openExternal: (url: string) => Promise<void>
  }
  utils: {
    uuid: () => Promise<string>
  }
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
