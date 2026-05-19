import { ipcMain, app, dialog, shell } from 'electron'
import { getDatabase } from './database'
import log from 'electron-log'
import { v4 as uuidv4 } from 'uuid'

export function setupIpcHandlers(): void {
  ipcMain.handle('db:query', async (_, sql: string, params?: unknown[]) => {
    try {
      const db = getDatabase()
      const result = db.exec(sql)
      if (result.length > 0) {
        const columns = result[0].columns || []
        const values = result[0].values || []
        return values.map((row: unknown[]) => {
          const obj: Record<string, unknown> = {}
          columns.forEach((col: string, index: number) => {
            obj[col] = row[index]
          })
          return obj
        })
      }
      return []
    } catch (error) {
      log.error('数据库查询错误:', error)
      throw error
    }
  })

  ipcMain.handle('db:run', async (_, sql: string, params?: unknown[]) => {
    try {
      const db = getDatabase()
      db.run(sql, params as unknown[])
      return { changes: db.getRowsModified(), lastInsertRowid: 0 }
    } catch (error) {
      log.error('数据库执行错误:', error)
      throw error
    }
  })

  ipcMain.handle('db:get', async (_, sql: string, params?: unknown[]) => {
    try {
      const db = getDatabase()
      const result = db.exec(sql)
      if (result.length > 0 && result[0].values.length > 0) {
        const columns = result[0].columns || []
        const row = result[0].values[0]
        const obj: Record<string, unknown> = {}
        columns.forEach((col: string, index: number) => {
          obj[col] = row[index]
        })
        return obj
      }
      return undefined
    } catch (error) {
      log.error('数据库获取错误:', error)
      throw error
    }
  })

  ipcMain.handle('settings:get', async (_, key: string) => {
    try {
      const db = getDatabase()
      const result = db.exec(`SELECT value FROM settings WHERE key = '${key}'`)
      if (result.length > 0 && result[0].values.length > 0) {
        return JSON.parse(result[0].values[0][0] as string)
      }
      return null
    } catch (error) {
      log.error('获取设置错误:', error)
      throw error
    }
  })

  ipcMain.handle('settings:set', async (_, key: string, value: unknown) => {
    try {
      const db = getDatabase()
      const jsonValue = JSON.stringify(value)
      db.run(`
        INSERT INTO settings (key, value, updated_at)
        VALUES ('${key}', '${jsonValue}', datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `)
      return true
    } catch (error) {
      log.error('保存设置错误:', error)
      throw error
    }
  })

  ipcMain.handle('app:getPath', async (_, name: string) => {
    return app.getPath(name as Parameters<typeof app.getPath>[0])
  })

  ipcMain.handle('dialog:showOpenDialog', async (_, options: Electron.OpenDialogOptions) => {
    return dialog.showOpenDialog(options)
  })

  ipcMain.handle('dialog:showSaveDialog', async (_, options: Electron.SaveDialogOptions) => {
    return dialog.showSaveDialog(options)
  })

  ipcMain.handle('shell:openExternal', async (_, url: string) => {
    return shell.openExternal(url)
  })

  ipcMain.handle('utils:uuid', () => {
    return uuidv4()
  })

  log.info('IPC 处理器设置完成')
}
