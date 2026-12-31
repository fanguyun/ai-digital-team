'use strict'

const { appendFileSync, existsSync, mkdirSync } = require('node:fs')
const path = require('node:path')

const {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Notification,
  powerMonitor,
  safeStorage,
  screen,
  shell,
} = require('electron')

const { buildCedarEnv, startCedar } = require('./api-server.cjs')
const { createBackups } = require('./backups.cjs')
const {
  availablePorts,
  checkDataRoot,
  checkTools,
  environmentReport,
} = require('./diagnostics.cjs')
const { createRunNotifier, formatDockBadge } = require('./notifications.cjs')
const { productName, version: pkgVersion } = require('./package.json')
const {
  localWorkspace,
  missingWorkspaceFiles,
  pickWorkspace,
  prepareWorkspace,
  rememberWorkspace,
  resolveDataRoot,
  resolveDevServerConfig,
  resolveLogPath,
  resolvePorts,
  resolveRuntimeRoot,
  resolveSharedDesktopDataRoot,
} = require('./paths.cjs')
const {
  quitWarning,
  readRecentRuns,
  readTaskStatus,
} = require('./preflight.cjs')
const { loadDesktopSecrets } = require('./secrets.cjs')
const { createService } = require('./service.cjs')
const {
  DEFAULT_SHORTCUT,
  SHORTCUT_OPTIONS,
  formatShortcutLabel,
  readShortcut,
  registerLauncherShortcut,
  saveShortcut,
} = require('./shortcut.cjs')
const { createTray, sectionForTaskStatus } = require('./tray.cjs')
const {
  checkForLocalUpdate,
  launchMacUpdateInstaller,
  saveReleasesDirOverride,
  validateInstallSource,
} = require('./updater.cjs')

if (app.isPackaged && process.platform === 'darwin') {
  const appData = app.getPath('appData')
  const legacyName = ['个人数字团队', 'WingCrew'].find((name) =>
    existsSync(path.join(appData, name))
  )
  if (legacyName) {
    const legacyData = path.join(appData, legacyName)
    app.setName(legacyName)
    app.setPath('userData', legacyData)
    app.setPath('sessionData', legacyData)
  }
}

const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  app.quit()
} else {
  let mainWindow
  let launcherWindow
  let trayPopoverWindow
  let tray
  let service
  let pollTimer
  let lastTasks
  let pendingTasks = []
  let tools = []
  let checking
  let restarting = false
  let isQuitting = false
  let quitInProgress = false
  let launcherShortcut = DEFAULT_SHORTCUT
  let shortcutStatus = { ok: true, registered: false, error: '' }
  let ipcRegistered = false
  let desktopAuthed = false
  let rendererBadgeSynced = false
  let lastLauncherShownAt = 0
  let lastTrayShownAt = 0
  let runtime
  const runNotifier = createRunNotifier()

  const setDockBadge = (count) => {
    if (
      process.platform !== 'darwin' ||
      !app.dock ||
      typeof app.dock.setBadge !== 'function'
    ) {
      return
    }
    try {
      app.dock.setBadge(formatDockBadge(count))
    } catch (error) {
      log('设置 Dock 角标失败 ' + error.message)
    }
  }

  const dispatchDesktopNotifications = (items) => {
    if (!Array.isArray(items) || !items.length) return
    if (
      typeof Notification !== 'function' ||
      (typeof Notification.isSupported === 'function' &&
        !Notification.isSupported())
    ) {
      return
    }
    for (const item of items) {
      try {
        const notice = new Notification({
          title: productName + ' · ' + item.title,
          body: item.body,
        })
        notice.on('click', () => void openMainTarget(item.target))
        notice.show()
      } catch (error) {
        log('系统通知发送失败 ' + error.message)
      }
    }
  }

  const focusWindow = () => {
    if (!mainWindow || isQuitting) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    if (typeof app.focus === 'function') app.focus({ steal: true })
    mainWindow.show()
    mainWindow.focus()
  }

  const log = (message) => {
    if (!runtime || !runtime.logPath) return
    try {
      mkdirSync(path.dirname(runtime.logPath), { recursive: true })
      appendFileSync(
        runtime.logPath,
        new Date().toISOString() + ' ' + message + '\n'
      )
    } catch (error) {
      console.error('日志目录不可写', error.message)
    }
  }

  const createMainWindow = () => {
    mainWindow = new BrowserWindow({
      title: productName,
      width: 1440,
      height: 960,
      minWidth: 1100,
      minHeight: 720,
      show: false,
      ...(process.platform === 'darwin'
        ? {
            titleBarStyle: 'hiddenInset',
            trafficLightPosition: { x: 16, y: 15 },
          }
        : {}),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        webviewTag: true,
        preload: path.join(__dirname, 'main-preload.cjs'),
      },
    })

    mainWindow.webContents.on(
      'will-attach-webview',
      (event, webPreferences, params) => {
        delete webPreferences.preload
        webPreferences.nodeIntegration = false
        webPreferences.contextIsolation = true
        webPreferences.sandbox = true
        const src = String(params?.src || '').trim()
        if (src && !/^https?:\/\//i.test(src)) {
          event.preventDefault()
        }
      }
    )

    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== runtime.webUrl) event.preventDefault()
    })
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    mainWindow.once('ready-to-show', focusWindow)
    mainWindow.on('close', (event) => {
      if (isQuitting) return
      event.preventDefault()
      mainWindow.hide()
    })
    mainWindow.on('closed', () => {
      mainWindow = undefined
    })
    return mainWindow
  }

  const openLogs = async () => {
    const error = await shell.openPath(path.dirname(runtime.logPath))
    if (error) dialog.showErrorBox('无法打开日志目录', error)
  }

  const openArtifacts = async () => {
    const artifactsDir = path.join(runtime.dataRoot, 'artifacts')
    try {
      mkdirSync(artifactsDir, { recursive: true })
    } catch {
      // Fall through to shell.openPath error dialog if creation fails.
    }
    const error = await shell.openPath(artifactsDir)
    if (error) dialog.showErrorBox('无法打开产物目录', error)
  }

  const buildTrayStatePayload = () => ({
    state: service?.state || 'stopped',
    tasks: lastTasks,
    pendingTasks,
    missing: tools.filter((tool) => !tool.ok).length,
    shortcut: launcherShortcut,
    productName,
  })

  const updateTray = () => {
    if (isQuitting) return
    const payload = buildTrayStatePayload()
    if (tray) tray.update(payload)
    if (trayPopoverWindow && !trayPopoverWindow.isDestroyed()) {
      trayPopoverWindow.webContents.send('tray:state', payload)
    }
  }

  const checkDesktopAuth = async () => {
    if (
      !mainWindow ||
      mainWindow.isDestroyed() ||
      !runtime?.webUrl ||
      isQuitting
    ) {
      return false
    }
    try {
      const authRes = await mainWindow.webContents.session.fetch(
        runtime.webUrl + '/.api/functions/auth',
        {
          method: 'GET',
          credentials: 'include',
          signal: AbortSignal.timeout(3000),
        }
      )
      desktopAuthed = authRes.ok
      return authRes.ok
    } catch {
      desktopAuthed = false
      return false
    }
  }

  const readPendingTasks = async () => {
    if (
      !mainWindow ||
      mainWindow.isDestroyed() ||
      !runtime?.webUrl ||
      isQuitting
    ) {
      return pendingTasks
    }
    if (!desktopAuthed && !(await checkDesktopAuth())) {
      return []
    }
    try {
      const response = await mainWindow.webContents.session.fetch(
        runtime.webUrl + '/.api/functions/graphql',
        {
          method: 'POST',
          credentials: 'include',
          signal: AbortSignal.timeout(4000),
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            query: [
              'query DesktopPendingTasks {',
              '  tasks(statuses: ["AWAITING_APPROVAL", "AWAITING_REVIEW", "WAITING_CONFIRMATION", "ENVIRONMENT_BLOCKED"]) {',
              '    id',
              '    title',
              '    status',
              '    updatedAt',
              '  }',
              '  automations {',
              '    id',
              '    name',
              '    alertKind',
              '    expectedLastRunAt',
              '    lastRunAt',
              '  }',
              '}',
            ].join('\n'),
          }),
        }
      )
      if (response.status === 401) {
        desktopAuthed = false
        return []
      }
      if (!response.ok) return pendingTasks
      const payload = await response.json()
      if (Array.isArray(payload?.errors) && payload.errors.length) {
        const hasAuthErr = payload.errors.some(
          (err) =>
            err?.extensions?.code === 'UNAUTHENTICATED' ||
            /请先登录/.test(String(err?.message || ''))
        )
        if (hasAuthErr) {
          desktopAuthed = false
          return []
        }
        return pendingTasks
      }
      const list = Array.isArray(payload?.data?.tasks) ? payload.data.tasks : []
      const automationAlerts = Array.isArray(payload?.data?.automations)
        ? payload.data.automations
            .filter(
              (item) =>
                item &&
                (item.alertKind === 'FAILED' || item.alertKind === 'MISSED')
            )
            .map((item) => ({
              id: `automation:${item.id}`,
              automationId: item.id,
              title: `定时 · ${item.name}`,
              status:
                item.alertKind === 'FAILED'
                  ? 'AUTOMATION_FAILED'
                  : 'AUTOMATION_MISSED',
              updatedAt: item.expectedLastRunAt || item.lastRunAt || null,
            }))
        : []
      pendingTasks = [...list, ...automationAlerts]
        .sort(
          (a, b) =>
            new Date(b.updatedAt || 0).getTime() -
            new Date(a.updatedAt || 0).getTime()
        )
        .slice(0, 10)
    } catch (error) {
      log('待处理任务查询失败 ' + error.message)
    }
    return pendingTasks
  }

  const openMainTarget = async (target = {}) => {
    if (!mainWindow || mainWindow.isDestroyed() || !runtime?.webUrl) return
    const nextUrl = new URL(runtime.webUrl)
    if (target.view && target.view !== 'overview') {
      nextUrl.searchParams.set('view', String(target.view))
    }
    if (target.taskId) {
      nextUrl.searchParams.set('taskId', String(target.taskId))
    }
    if (target.runbookId) {
      nextUrl.searchParams.set('runbookId', String(target.runbookId))
    }
    if (target.automationId) {
      nextUrl.searchParams.set('automationId', String(target.automationId))
    }
    if (target.section) {
      nextUrl.searchParams.set('section', String(target.section))
    }
    if (target.tab) {
      nextUrl.searchParams.set('tab', String(target.tab))
    }
    focusWindow()
    if (
      target.view ||
      target.taskId ||
      target.runbookId ||
      target.automationId ||
      target.tab
    ) {
      await mainWindow.loadURL(nextUrl.toString())
    }
  }

  const ensureLauncherWindow = () => {
    if (launcherWindow && !launcherWindow.isDestroyed()) return launcherWindow
    launcherWindow = new BrowserWindow({
      title: productName + ' · 快速命令条',
      width: 680,
      height: 440,
      show: false,
      frame: false,
      resizable: false,
      movable: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
      backgroundColor: '#191917',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, 'launcher-preload.cjs'),
      },
    })
    if (typeof launcherWindow.setVisibleOnAllWorkspaces === 'function') {
      launcherWindow.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true,
      })
    }
    launcherWindow.setAlwaysOnTop(true, 'screen-saver', 1)
    if (typeof launcherWindow.setFullScreenable === 'function') {
      launcherWindow.setFullScreenable(false)
    }
    launcherWindow.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== runtime.webUrl) event.preventDefault()
    })
    launcherWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    launcherWindow.on('blur', () => {
      if (Date.now() - lastLauncherShownAt < 150) return
      if (launcherWindow && !launcherWindow.isDestroyed()) {
        launcherWindow.hide()
      }
    })
    launcherWindow.on('close', (event) => {
      if (isQuitting) return
      event.preventDefault()
      launcherWindow.hide()
    })
    launcherWindow.on('closed', () => {
      launcherWindow = undefined
    })
    const launcherUrl = new URL(runtime.webUrl)
    launcherUrl.searchParams.set('surface', 'launcher')
    void launcherWindow.loadURL(launcherUrl.toString())
    return launcherWindow
  }

  const showLauncherWindow = () => {
    if (isQuitting || !runtime?.ready) return
    const win = ensureLauncherWindow()
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const { x, y, width, height } = display.workArea
    const [winW] = win.getSize()
    const posX = Math.round(x + (width - winW) / 2)
    const posY = Math.round(y + Math.max(48, height * 0.16))
    lastLauncherShownAt = Date.now()
    if (typeof win.setVisibleOnAllWorkspaces === 'function') {
      win.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true,
      })
    }
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    win.setPosition(posX, posY, false)
    if (typeof app.focus === 'function') app.focus({ steal: true })
    win.show()
    if (typeof win.moveTop === 'function') win.moveTop()
    win.focus()
    win.webContents.send('launcher:shown')
  }

  const ensureTrayPopoverWindow = () => {
    if (trayPopoverWindow && !trayPopoverWindow.isDestroyed()) {
      return trayPopoverWindow
    }
    trayPopoverWindow = new BrowserWindow({
      title: productName + ' · 菜单栏面板',
      width: 288,
      height: 484,
      show: false,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
      backgroundColor: '#191917',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, 'launcher-preload.cjs'),
      },
    })
    if (typeof trayPopoverWindow.setVisibleOnAllWorkspaces === 'function') {
      trayPopoverWindow.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true,
      })
    }
    trayPopoverWindow.setAlwaysOnTop(true, 'screen-saver', 1)
    if (typeof trayPopoverWindow.setFullScreenable === 'function') {
      trayPopoverWindow.setFullScreenable(false)
    }
    trayPopoverWindow.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== runtime.webUrl) event.preventDefault()
    })
    trayPopoverWindow.webContents.setWindowOpenHandler(() => ({
      action: 'deny',
    }))
    trayPopoverWindow.on('blur', () => {
      if (Date.now() - lastTrayShownAt < 150) return
      if (trayPopoverWindow && !trayPopoverWindow.isDestroyed()) {
        trayPopoverWindow.hide()
      }
    })
    trayPopoverWindow.on('close', (event) => {
      if (isQuitting) return
      event.preventDefault()
      trayPopoverWindow.hide()
    })
    trayPopoverWindow.on('closed', () => {
      trayPopoverWindow = undefined
    })
    const popoverUrl = new URL(runtime.webUrl)
    popoverUrl.searchParams.set('surface', 'tray')
    void trayPopoverWindow.loadURL(popoverUrl.toString())
    return trayPopoverWindow
  }

  const showTrayPopoverWindow = (bounds) => {
    if (isQuitting || !runtime?.ready) return
    if (launcherWindow && !launcherWindow.isDestroyed()) {
      launcherWindow.hide()
    }
    const win = ensureTrayPopoverWindow()
    const anchor =
      bounds && Number.isFinite(bounds.x) && Number.isFinite(bounds.y)
        ? { x: Math.round(bounds.x + (bounds.width || 0) / 2), y: bounds.y }
        : screen.getCursorScreenPoint()
    const display = screen.getDisplayNearestPoint(anchor)
    const { workArea } = display
    const [winW] = win.getSize()
    const posX = Math.max(
      workArea.x + 8,
      Math.min(
        Math.round(anchor.x - winW / 2),
        workArea.x + workArea.width - winW - 8
      )
    )
    const posY =
      bounds && bounds.height
        ? Math.round(bounds.y + bounds.height + 4)
        : workArea.y + 4
    lastTrayShownAt = Date.now()
    if (typeof win.setVisibleOnAllWorkspaces === 'function') {
      win.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true,
      })
    }
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    win.setPosition(posX, posY, false)
    if (typeof app.focus === 'function') app.focus({ steal: true })
    win.show()
    if (typeof win.moveTop === 'function') win.moveTop()
    win.focus()
    win.webContents.send('tray:state', buildTrayStatePayload())
  }

  const toggleTrayPopoverWindow = (bounds) => {
    if (
      trayPopoverWindow &&
      !trayPopoverWindow.isDestroyed() &&
      trayPopoverWindow.isVisible()
    ) {
      trayPopoverWindow.hide()
      return
    }
    showTrayPopoverWindow(bounds)
  }

  const toggleLauncherWindow = () => {
    if (
      launcherWindow &&
      !launcherWindow.isDestroyed() &&
      launcherWindow.isVisible()
    ) {
      launcherWindow.hide()
      return
    }
    showLauncherWindow()
  }

  const applyLauncherShortcut = (nextShortcut) => {
    launcherShortcut = nextShortcut
    shortcutStatus = registerLauncherShortcut({
      globalShortcut,
      accelerator: launcherShortcut === 'disabled' ? '' : launcherShortcut,
      onTrigger: toggleLauncherWindow,
    })
    if (!shortcutStatus.ok) {
      log(
        '全局快捷键注册失败（' +
          launcherShortcut +
          '）：' +
          shortcutStatus.error
      )
    }
    updateTray()
  }

  const configureShortcut = async () => {
    const { response } = await dialog.showMessageBox({
      message: '全局命令条快捷键',
      detail:
        '当前：' +
        formatShortcutLabel(launcherShortcut) +
        (shortcutStatus.ok ? '' : '（' + shortcutStatus.error + '）'),
      buttons: [...SHORTCUT_OPTIONS.map((item) => item.label), '取消'],
      cancelId: SHORTCUT_OPTIONS.length,
    })
    const picked = SHORTCUT_OPTIONS[response]
    if (!picked) return
    const saved = saveShortcut(runtime.dataRoot, picked.id)
    applyLauncherShortcut(saved)
  }

  const registerIpcHandlers = () => {
    if (ipcRegistered) return
    ipcRegistered = true
    ipcMain.on('launcher:hide', () => {
      if (launcherWindow && !launcherWindow.isDestroyed()) {
        launcherWindow.hide()
      }
    })
    ipcMain.on('launcher:open-main', (_event, target) => {
      if (launcherWindow && !launcherWindow.isDestroyed()) {
        launcherWindow.hide()
      }
      void openMainTarget(target)
    })
    ipcMain.handle('launcher:read-clipboard', () => clipboard.readText())
    ipcMain.handle('tray:get-state', () => buildTrayStatePayload())
    ipcMain.on('tray:resize', (_event, rawHeight) => {
      if (!trayPopoverWindow || trayPopoverWindow.isDestroyed()) return
      const parsed = Number(rawHeight)
      if (!Number.isFinite(parsed) || parsed <= 0) return
      let maxHeight = 680
      try {
        const display = screen.getDisplayMatching(trayPopoverWindow.getBounds())
        if (display?.workArea?.height) {
          maxHeight = Math.min(680, Math.max(320, display.workArea.height - 24))
        }
      } catch {
        // Fallback to default cap when display metrics are unavailable.
      }
      const nextHeight = Math.ceil(Math.max(260, Math.min(maxHeight, parsed)))
      trayPopoverWindow.setContentSize(288, nextHeight)
    })
    const getUpdateStatus = () =>
      checkForLocalUpdate({
        currentVersion: app.isPackaged ? app.getVersion() : pkgVersion,
        isPackaged: app.isPackaged,
        execPath: process.execPath,
        dataRoot: runtime?.dataRoot,
        workspace: runtime?.workspace,
        productName,
      })
    const quitForUpdate = async () => {
      isQuitting = true
      quitInProgress = true
      try {
        await runtime?.backups?.stop()
      } catch (error) {
        log('升级退出前停止备份失败 ' + error.message)
      }
      try {
        await stopApi()
      } catch (error) {
        log('升级退出前停止服务失败 ' + error.message)
      }
      app.quit()
    }
    ipcMain.handle('desktop:check-update', () => getUpdateStatus())
    ipcMain.on('desktop:set-badge', (_event, count) => {
      rendererBadgeSynced = true
      setDockBadge(count)
    })
    ipcMain.handle('desktop:open-external', async (_event, targetUrl) => {
      const raw = String(targetUrl || '').trim()
      if (!/^https?:\/\//i.test(raw)) {
        return { ok: false, error: '仅支持打开 http/https 链接' }
      }
      await shell.openExternal(raw)
      return { ok: true }
    })
    ipcMain.handle('desktop:pick-files', async () => {
      const result = await dialog.showOpenDialog({
        title: '选择本地文件',
        properties: ['openFile', 'multiSelections'],
        defaultPath: runtime?.workspace || undefined,
      })
      if (result.canceled || !Array.isArray(result.filePaths)) return []
      return result.filePaths.map((filePath) => ({
        path: filePath,
        name: path.basename(filePath),
      }))
    })
    ipcMain.handle('desktop:pick-directory', async (_event, options) => {
      const opts = options && typeof options === 'object' ? options : {}
      const result = await dialog.showOpenDialog({
        title:
          typeof opts.title === 'string' && opts.title.trim()
            ? opts.title.trim()
            : '选择本地目录',
        properties: ['openDirectory'],
        defaultPath:
          typeof opts.defaultPath === 'string' && opts.defaultPath.trim()
            ? opts.defaultPath.trim()
            : runtime?.workspace || undefined,
      })
      if (result.canceled || !Array.isArray(result.filePaths)) return null
      return result.filePaths[0] || null
    })
    ipcMain.handle('desktop:choose-releases-dir', async () => {
      const result = await dialog.showOpenDialog({
        title: '选择桌面端构建产物目录（dist-desktop）',
        properties: ['openDirectory'],
        defaultPath: runtime?.workspace || undefined,
      })
      if (!result.canceled && result.filePaths?.[0] && runtime?.dataRoot) {
        saveReleasesDirOverride(runtime.dataRoot, result.filePaths[0])
      }
      return getUpdateStatus()
    })
    ipcMain.handle('desktop:reveal-release', (_event, appPath) => {
      const status = getUpdateStatus()
      if (!status.releasesDir || typeof appPath !== 'string') {
        throw new Error('构建产物目录不可用')
      }
      const checked = validateInstallSource({
        sourceAppPath: appPath,
        releasesDir: status.releasesDir,
        targetAppPath: path.join('/Applications', `${productName}.app`),
        productName,
      })
      shell.showItemInFolder(checked.sourceAppPath)
      return true
    })
    ipcMain.handle('desktop:install-update', (_event, options = {}) => {
      const status = getUpdateStatus()
      if (!status.canAutoReplace || !status.targetAppPath) {
        throw new Error(
          status.reason || '当前运行环境不支持一键替换安装，请在访达中手动覆盖'
        )
      }
      const targetVersion = options?.version || status.latestVersion
      const picked = status.availableVersions.find(
        (item) => item.version === targetVersion
      )
      if (!picked) {
        throw new Error(`未找到可安装的版本：${targetVersion || '未知'}`)
      }
      const result = launchMacUpdateInstaller({
        pid: process.pid,
        sourceAppPath: picked.appPath,
        targetAppPath: status.targetAppPath,
        releasesDir: status.releasesDir,
        productName,
      })
      log(
        `启动应用升级：${status.currentVersion} -> ${picked.version}（${result.sourceAppPath} -> ${result.targetAppPath}）`
      )
      setTimeout(() => {
        void quitForUpdate()
      }, 250)
      return {
        ok: true,
        targetVersion: picked.version,
        targetAppPath: result.targetAppPath,
      }
    })
    ipcMain.on('tray:action', (_event, message = {}) => {
      if (trayPopoverWindow && !trayPopoverWindow.isDestroyed()) {
        trayPopoverWindow.hide()
      }
      const { action, payload } = message || {}
      switch (action) {
        case 'hide':
          break
        case 'open-launcher':
          toggleLauncherWindow()
          break
        case 'open-main':
          focusWindow()
          break
        case 'open-task':
          if (payload?.automationId) {
            void openMainTarget({
              view: 'calendar',
              automationId: payload.automationId,
            })
          } else if (payload?.id) {
            void openMainTarget({
              view: 'tasks',
              taskId: payload.id,
              section: sectionForTaskStatus(payload.status),
            })
          }
          break
        case 'open-actions':
          void openMainTarget({ view: 'actions' })
          break
        case 'check':
          void diagnose(true)
          break
        case 'settings':
          void settings().catch((error) =>
            dialog.showErrorBox('应用设置', error.message)
          )
          break
        case 'backup':
          void runtime?.backups?.manual()
          break
        case 'configure-backup':
          runtime?.backups?.configure()
          break
        case 'logs':
          void openLogs()
          break
        case 'open-artifacts':
          void openArtifacts()
          break
        case 'restart':
          void restart()
          break
        case 'quit':
          void requestQuit()
          break
        default:
          break
      }
    })
  }

  const refresh = async () => {
    const child = service.current
    if (!child || isQuitting) return null
    if (checking?.child === child) return checking.result
    const result = Promise.all([
      readTaskStatus({
        apiUrl: 'http://127.0.0.1:' + runtime.ports.api,
        token: runtime.runtimeToken,
      }).catch((error) => {
        log('任务状态查询失败 ' + error.message)
        return null
      }),
      readRecentRuns({
        apiUrl: 'http://127.0.0.1:' + runtime.ports.api,
        token: runtime.runtimeToken,
      }).catch((error) => {
        log('近期运行记录查询失败 ' + error.message)
        return null
      }),
      readPendingTasks(),
    ]).then(([tasks, recentRuns]) => {
      if (checking?.child === child) checking = undefined
      if (child !== service.current || isQuitting) return null
      lastTasks = tasks
      if (Array.isArray(recentRuns)) {
        dispatchDesktopNotifications(runNotifier.diff(recentRuns))
        if (!rendererBadgeSynced) {
          const badgeCount = recentRuns.filter(
            (run) =>
              run &&
              (run.status === 'WAITING_CONFIRMATION' || run.status === 'FAILED')
          ).length
          setDockBadge(badgeCount)
        }
      }
      updateTray()
      return tasks
    })
    checking = { child, result }
    return result
  }

  const diagnose = async (interactive) => {
    do {
      const env = buildCedarEnv({ ...runtime, env: process.env })
      const [tasks, detected] = await Promise.all([refresh(), checkTools(env)])
      tools = detected
      const detail = await environmentReport(runtime, tasks, tools)
      if (isQuitting) return
      updateTray()
      if (!interactive && tasks) return
      const { response } = await dialog.showMessageBox({
        message: productName + ' · 环境检测',
        detail,
        buttons: ['进入应用', '重新检测', '打开日志目录'],
        cancelId: 0,
      })
      if (response === 0) return focusWindow()
      if (response === 2) await openLogs()
      interactive = true
    } while (!isQuitting)
  }

  const selectPorts = async () => {
    let ports = runtime.ports
    while (!isQuitting) {
      try {
        runtime.ports = await availablePorts(ports)
        runtime.webUrl = 'http://127.0.0.1:' + runtime.ports.web
        return true
      } catch (error) {
        if (error.code !== 'EADDRINUSE' && ports.api !== ports.web) throw error
        const choice = dialog.showMessageBoxSync({
          type: 'warning',
          message:
            error.code === 'EADDRINUSE'
              ? '本机端口 ' + error.port + ' 已被占用'
              : error.message,
          detail: '可为本次运行选择空闲端口，或者在关闭冲突的服务后重试。',
          buttons: ['使用空闲端口', '重试', '取消'],
          cancelId: 2,
        })
        if (choice === 2) return false
        if (choice === 0) ports = { web: 0, api: 0 }
      }
    }
    return false
  }

  const handleFailure = async (error) => {
    if (isQuitting) return
    log('[service-error] ' + error.message)
    const { response } = await dialog.showMessageBox({
      type: 'error',
      message: '本地服务已停止',
      detail: error.message,
      buttons: ['重新启动', '打开日志目录', '稍后处理'],
      cancelId: 2,
    })
    if (response === 0) await restart()
    if (response === 1) await openLogs()
  }

  const restart = async (workspace = runtime.workspace) => {
    if (isQuitting || quitInProgress || restarting) return
    if (runtime?.isExternalDev) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.reloadIgnoringCache()
      }
      return
    }
    restarting = true
    try {
      const current = service.current
      if (current) {
        const tasks = await refresh()
        if (current !== service.current || isQuitting) return
        if (
          tasks?.total !== 0 &&
          dialog.showMessageBoxSync({
            type: 'warning',
            message: tasks
              ? '当前有 ' + tasks.total + ' 个活动任务'
              : '无法确认当前任务状态',
            detail: '重启本地服务可能中断任务。',
            buttons: ['取消', '继续重启'],
            cancelId: 0,
          }) !== 1
        )
          return
      } else if (!(await selectPorts())) return
      if (missingWorkspaceFiles(workspace).length) {
        workspace = pickWorkspace(dialog)
        if (!workspace) return
      }
      const previous = runtime.workspace
      runtime.workspace = workspace
      try {
        await service.start()
      } catch (error) {
        runtime.workspace = previous
        throw error
      }
      if (isQuitting || !service.current) return
      if (previous !== workspace) rememberWorkspace(runtime.dataRoot, workspace)
      await mainWindow.loadURL(runtime.webUrl)
    } catch (error) {
      void handleFailure(error)
    } finally {
      restarting = false
    }
  }

  const settings = async () => {
    const choice = dialog.showMessageBoxSync({
      message: '应用设置 · ' + app.getVersion(),
      detail: [
        '当前团队目录',
        runtime.workspace,
        '本地数据目录',
        runtime.dataRoot,
        '全局命令条快捷键：' +
          formatShortcutLabel(launcherShortcut) +
          (shortcutStatus.ok ? '' : '（' + shortcutStatus.error + '）'),
        '网页端口 ' + runtime.ports.web + '    API 端口 ' + runtime.ports.api,
        '切换工作区会重启本地服务，任务数据仍保存在本机。',
      ].join('\n'),
      buttons: ['完成', '关联 Git 仓库…', '使用内置工作区', '全局快捷键…'],
      cancelId: 0,
    })
    if (choice === 0) return
    if (choice === 3) {
      await configureShortcut()
      return
    }
    const folder =
      choice === 1 ? pickWorkspace(dialog) : await localWorkspace(runtime)
    if (folder && folder !== runtime.workspace) await restart(folder)
  }

  const onResume = async () => {
    if (!service.current || isQuitting) return
    const tasks = await refresh()
    if (!tasks && service.current && !isQuitting) {
      log('唤醒后本地服务未响应')
      await diagnose(false)
    }
  }

  const stopApi = async () => {
    clearInterval(pollTimer)
    globalShortcut.unregisterAll()
    powerMonitor.off('resume', onResume)
    await service?.stop()
  }

  const requestQuit = async () => {
    if (quitInProgress) return
    if (!runtime?.ready) {
      isQuitting = true
      await stopApi()
      app.quit()
      return
    }
    quitInProgress = true
    const activeCount = (await refresh())?.total ?? null
    const warning = quitWarning(activeCount)
    if (warning) {
      const result = dialog.showMessageBoxSync({
        type: 'warning',
        title: '退出 ' + productName,
        message: warning,
        buttons: ['取消', '退出'],
        defaultId: 0,
        cancelId: 0,
      })
      if (result !== 1) {
        quitInProgress = false
        return
      }
    }
    isQuitting = true
    await runtime.backups?.stop()
    await stopApi()
    app.quit()
  }

  const start = async () => {
    app.setName(productName)
    if (!app.isPackaged && app.dock) {
      app.dock.setIcon(path.join(__dirname, '../web/public/flock.png'))
    }
    const devServer = !app.isPackaged
      ? resolveDevServerConfig(process.env)
      : null
    runtime = devServer
      ? {
          isExternalDev: true,
          ports: devServer.ports,
          webUrl: devServer.webUrl,
          runtimeRoot: resolveRuntimeRoot({
            isPackaged: false,
            resourcesPath: process.resourcesPath,
          }),
          dataRoot: resolveSharedDesktopDataRoot({
            appDataPath: app.getPath('appData'),
            productName,
            env: process.env,
          }),
        }
      : {
          ports: resolvePorts(),
          runtimeRoot: resolveRuntimeRoot({
            isPackaged: app.isPackaged,
            resourcesPath: process.resourcesPath,
          }),
          dataRoot: resolveDataRoot({ userDataPath: app.getPath('userData') }),
        }
    runtime.logPath = resolveLogPath(runtime.dataRoot)
    mkdirSync(runtime.dataRoot, { recursive: true })
    await checkDataRoot(runtime.dataRoot)
    runtime.node = app.isPackaged
      ? path.join(runtime.runtimeRoot, 'bin', 'node')
      : process.env.npm_node_execpath || 'node'
    runtime.workspace = app.isPackaged
      ? await prepareWorkspace({ dataRoot: runtime.dataRoot, dialog })
      : runtime.runtimeRoot
    if (
      !runtime.workspace ||
      (!runtime.isExternalDev && !(await selectPorts()))
    ) {
      isQuitting = true
      app.quit()
      return
    }
    const fresh = !existsSync(path.join(runtime.dataRoot, 'pdt.sqlite'))
    const secrets = runtime.isExternalDev
      ? {
          ...(process.env.TASK_RUNTIME_WRITE_TOKEN
            ? { TASK_RUNTIME_WRITE_TOKEN: process.env.TASK_RUNTIME_WRITE_TOKEN }
            : {}),
          ...(process.env.AUTH_USERNAME
            ? { AUTH_USERNAME: process.env.AUTH_USERNAME }
            : {}),
          ...(process.env.AUTH_PASSWORD
            ? { AUTH_PASSWORD: process.env.AUTH_PASSWORD }
            : {}),
        }
      : loadDesktopSecrets({
          dataRoot: runtime.dataRoot,
          safeStorage,
        })
    runtime.runtimeToken = secrets.TASK_RUNTIME_WRITE_TOKEN

    if (runtime.isExternalDev) {
      const externalServiceToken = { external: true }
      service = {
        state: 'ready',
        current: externalServiceToken,
        start: async () => undefined,
        stop: async () => undefined,
      }
      log(
        '启动桌面热更新模式，连接 ' +
          runtime.webUrl +
          '，共享数据目录 ' +
          runtime.dataRoot
      )
    } else {
      log('启动桌面壳，运行目录 ' + runtime.runtimeRoot)

      service = createService({
        launch: () =>
          startCedar({
            ...runtime,
            env: { ...process.env, ...secrets },
            onLog: (stream, message) =>
              log('[' + stream + '] ' + message.trimEnd()),
          }),
        log,
        onChange: (state) => {
          lastTasks = null
          if (state !== 'ready') {
            pendingTasks = []
            runNotifier.reset()
          }
          updateTray()
          if (state === 'ready' && runtime.ready) void refresh()
        },
        onFailure: handleFailure,
      })

      await service.start()
      if (isQuitting) return
      if (!service.current) {
        throw new Error('Cedar 本地服务启动后立即退出')
      }
    }

    registerIpcHandlers()
    const window = createMainWindow()
    if (secrets.AUTH_PASSWORD) {
      const response = await window.webContents.session.fetch(
        runtime.webUrl + '/.api/functions/auth',
        {
          method: 'POST',
          credentials: 'include',
          signal: AbortSignal.timeout(15000),
          redirect: 'error',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            username: secrets.AUTH_USERNAME || 'fan',
            password: secrets.AUTH_PASSWORD,
          }),
        }
      )
      if (!response.ok && response.status !== 401) {
        throw new Error('本地登录服务异常，HTTP ' + response.status)
      }
      desktopAuthed = response.ok
      if (response.ok && fresh && !process.env.AUTH_PASSWORD) {
        const choice = dialog.showMessageBoxSync({
          message: '本机账号已创建',
          detail:
            '日常打开应用会自动登录。在新 Mac 恢复快照时需要本机账号和密码，请单独保管。',
          buttons: ['查看账号和密码', '跳过'],
          cancelId: 1,
        })
        if (choice === 0) {
          dialog.showMessageBoxSync({
            message: '请保存本机账号和密码',
            detail: [
              secrets.AUTH_USERNAME || 'fan',
              secrets.AUTH_PASSWORD,
            ].join('\n'),
            buttons: ['完成'],
          })
        }
      }
    }
    await window.loadURL(runtime.webUrl)
    runtime.ready = true
    ensureLauncherWindow()
    ensureTrayPopoverWindow()
    launcherShortcut = readShortcut(runtime.dataRoot)
    runtime.backups = createBackups({ runtime, dialog, log })
    if (!runtime.isExternalDev) {
      void runtime.backups.check()
    }
    tray = createTray({
      backups: runtime.backups,
      iconPath: path.join(__dirname, 'FlockTemplate.png'),
      onOpen: focusWindow,
      onTogglePopover: (bounds) => toggleTrayPopoverWindow(bounds),
      onOpenLauncher: () => toggleLauncherWindow(),
      onOpenTask: (task) =>
        void openMainTarget({
          view: 'tasks',
          taskId: task.id,
          section: sectionForTaskStatus(task.status),
        }),
      onOpenActions: () => void openMainTarget({ view: 'actions' }),
      onCheck: () => void diagnose(true),
      onSettings: () =>
        void settings().catch((error) =>
          dialog.showErrorBox('应用设置', error.message)
        ),
      onLogs: () => void openLogs(),
      onArtifacts: () => void openArtifacts(),
      onRestart: () => void restart(),
      onQuit: () => void requestQuit(),
    })
    applyLauncherShortcut(launcherShortcut)
    updateTray()
    pollTimer = setInterval(() => void refresh(), 15000)
    powerMonitor.on('resume', onResume)
    void diagnose(false)
    log('桌面壳已就绪')
  }

  app.on('second-instance', focusWindow)
  app.on('before-quit', (event) => {
    if (isQuitting) return
    event.preventDefault()
    void requestQuit()
  })
  app.on('window-all-closed', () => undefined)
  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    if (tray) tray.destroy()
  })
  app.on('activate', focusWindow)
  app
    .whenReady()
    .then(start)
    .catch(async (error) => {
      if (isQuitting) return
      isQuitting = true
      log('[startup-error] ' + (error.stack || error.message))
      await stopApi()
      const choice = dialog.showMessageBoxSync({
        type: 'error',
        message: productName + ' 启动失败',
        detail: error.message,
        buttons: ['退出', '打开日志目录'],
        cancelId: 0,
      })
      if (choice === 1) await openLogs()
      app.quit()
    })
}
