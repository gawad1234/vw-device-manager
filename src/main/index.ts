import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { openStartupProject } from './projects'
import { ensureLibrary } from './library'
import { getDataVersion, reopenIfReplaced } from './db'
import { initUpdater } from './updater'
import { registerIpcHandlers } from './ipc'
import { setServerWindow, initServer, stopServer, getServerStatus } from './server'
import { setRemoteWindow } from './remote'
import { bumpChange } from './rpc-registry'
import { setLightingWindow, startLightingSync } from './lightwright-sync'

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1100,
    height: 740,
    minWidth: 720,
    minHeight: 520,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      // keep timers running when hidden/covered so Timecode cues still fire
      backgroundThrottling: false
    }
  })

  // navigator.serial.requestPort() (switch USB console): Electron has no picker of its own.
  const onSelectSerialPort = (
    event: Electron.Event,
    portList: Electron.SerialPort[],
    _wc: Electron.WebContents,
    callback: (portId: string) => void
  ): void => {
    event.preventDefault()
    if (portList.length === 0) {
      void dialog
        .showMessageBox(mainWindow, {
          type: 'warning',
          message: 'No serial ports found',
          detail:
            "Plug in the switch's USB console cable. A NETGEAR M4350 also needs the Silicon Labs CP210x USB console driver, from NETGEAR's support site for that model."
        })
        .catch(() => {})
      return callback('')
    }
    const labels = portList.map((p) =>
      p.displayName && p.displayName !== p.portName
        ? `${p.displayName} (${p.portName})`
        : p.portName
    )
    void dialog
      .showMessageBox(mainWindow, {
        message: "Pick the switch's console port",
        buttons: [...labels, 'Cancel'],
        cancelId: labels.length
      })
      .then(({ response }) => callback(portList[response]?.portId ?? ''))
      .catch(() => callback('')) // never leave requestPort() hanging
  }
  // The session outlives this window (macOS reopens one on activate): one listener per window.
  const ses = mainWindow.webContents.session
  ses.on('select-serial-port', onSelectSerialPort)
  mainWindow.on('closed', () => ses.off('select-serial-port', onSelectSerialPort))

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // Links only ever leave for the browser. The app window must never load another
  // page: it would keep the preload's full access to the app.
  const openInBrowser = (url: string): void => {
    if (url.startsWith('https://')) void shell.openExternal(url)
  }
  mainWindow.webContents.setWindowOpenHandler((details) => {
    openInBrowser(details.url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (url === mainWindow.webContents.getURL()) return // a reload of the app itself
    e.preventDefault()
    openInBrowser(url)
  })

  // Auto-refresh: `PRAGMA data_version` bumps only when ANOTHER connection (a
  // Vectorworks script) commits — never for our own writes — so this detects
  // external edits without a self-refresh loop. Poll while focused, and re-check
  // whenever the window regains focus (e.g. switching back from Vectorworks).
  let lastDataVersion = -1
  const checkExternalChanges = (): void => {
    try {
      if (reopenIfReplaced()) {
        // Dropbox swapped the file underneath us; the old handle would serve stale rows.
        lastDataVersion = -1
        bumpChange()
        mainWindow.webContents.send('data-changed')
      }
      const v = getDataVersion()
      if (lastDataVersion !== -1 && v !== lastDataVersion && !mainWindow.isDestroyed()) {
        bumpChange() // computers that joined this show refresh too
        mainWindow.webContents.send('data-changed')
      }
      lastDataVersion = v
    } catch {
      /* db not ready or mid project-switch */
    }
  }
  const poll = setInterval(() => {
    // Also while other computers have joined: they need Vectorworks edits made
    // while this window sits in the background.
    if (mainWindow.isFocused() || getServerStatus().appClients > 0) checkExternalChanges()
  }, 1500)
  mainWindow.on('focus', checkExternalChanges)
  mainWindow.on('closed', () => clearInterval(poll))

  // Check GitHub Releases for a newer version (packaged builds only).
  initUpdater(mainWindow)

  // Let the LAN Show Server push 'data-changed' here after crew check-ins.
  setServerWindow(mainWindow)
  // Joined to a show on another computer: its changes refresh this window.
  setRemoteWindow(mainWindow)
  // Live lighting sync with Vectorworks pushes its status + data changes here.
  setLightingWindow(mainWindow)

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  await ensureLibrary() // first: opening a project can move old kits into it
  await openStartupProject()
  registerIpcHandlers()

  createWindow()
  startLightingSync()

  // Auto-start the LAN Show Server if this machine has it enabled.
  await initServer()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// Stop the LAN Show Server cleanly on quit (releases the listening socket).
app.on('before-quit', () => {
  void stopServer()
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
