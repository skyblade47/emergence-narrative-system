import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import log from 'electron-log'
import { setupIpcHandlers } from './ipc'
import { initDatabase } from './database'

log.initialize()
log.info('应用启动...')

const userDataPath = join(app.getAppPath(), 'data')
app.setPath('userData', userDataPath)
log.info(`设置用户数据目录: ${userDataPath}`)

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    show: false,
    backgroundColor: '#1a1815',
    autoHideMenuBar: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    log.info('主窗口已显示')
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  const isDevelopment = process.env.NODE_ENV === 'development' || process.env.ELECTRON_RENDERER_URL
  if (isDevelopment) {
    const rendererUrl = process.env['ELECTRON_RENDERER_URL'] || 'http://localhost:5173'
    mainWindow.loadURL(rendererUrl)
    log.info(`加载开发服务器: ${rendererUrl}`)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  log.info('应用准备就绪')

  electronApp.setAppUserModelId('com.emergence.narrative')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  try {
    await initDatabase()
    log.info('数据库初始化成功')
  } catch (error) {
    log.error('数据库初始化失败:', error)
  }

  setupIpcHandlers()
  log.info('IPC 处理器已注册')

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  log.info('所有窗口已关闭')
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

process.on('uncaughtException', (error) => {
  log.error('未捕获的异常:', error)
})

process.on('unhandledRejection', (reason) => {
  log.error('未处理的 Promise 拒绝:', reason)
})
