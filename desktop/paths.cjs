'use strict'

const {
  accessSync,
  constants,
  existsSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} = require('node:fs')
const { cp } = require('node:fs/promises')
const { homedir } = require('node:os')
const path = require('node:path')

const DEFAULT_WEB_PORT = 8900
const DEFAULT_API_PORT = 8901
const LEGACY_APP_NAMES = ['个人数字团队', 'WingCrew']
const LOCAL_DEV_HOSTS = new Set(['127.0.0.1', 'localhost'])

const portFrom = (value, fallback) => {
  const port = Number(value)
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : fallback
}

const resolvePorts = (env = process.env) => ({
  web: portFrom(env.PDT_WEB_PORT, DEFAULT_WEB_PORT),
  api: portFrom(env.PDT_API_PORT, DEFAULT_API_PORT),
})

const resolveSharedDesktopDataRoot = ({
  appDataPath,
  productName = 'Flock',
  env = process.env,
  exists = existsSync,
}) => {
  const override = env.PDT_DATA_DIR?.trim()
  if (override) return path.resolve(override)

  const candidates = [...LEGACY_APP_NAMES, productName].map((name) =>
    path.join(appDataPath, name)
  )
  const withDb = candidates.find((dir) => exists(path.join(dir, 'pdt.sqlite')))
  if (withDb) return withDb

  const existingLegacy = LEGACY_APP_NAMES.map((name) =>
    path.join(appDataPath, name)
  ).find((dir) => exists(dir))
  if (existingLegacy) return existingLegacy

  return path.join(appDataPath, productName)
}

const parseLocalDevUrl = (raw, label) => {
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error(`${label} 不是有效的 URL：${raw}`)
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`${label} 仅支持 http/https 协议：${raw}`)
  }
  if (!LOCAL_DEV_HOSTS.has(parsed.hostname)) {
    throw new Error(`${label} 仅允许连接本机地址（127.0.0.1 / localhost）`)
  }
  return parsed
}

const resolveDevServerConfig = (env = process.env) => {
  const rawWebUrl = env.FLOCK_DEV_WEB_URL?.trim()
  if (!rawWebUrl) return null

  const webUrl = parseLocalDevUrl(rawWebUrl, 'FLOCK_DEV_WEB_URL')
  const rawApiUrl =
    env.FLOCK_DEV_API_URL?.trim() || `http://127.0.0.1:${DEFAULT_API_PORT}`
  const apiUrl = parseLocalDevUrl(rawApiUrl, 'FLOCK_DEV_API_URL')

  return {
    webUrl: webUrl.origin,
    apiUrl: apiUrl.origin,
    ports: {
      web: Number(webUrl.port) || DEFAULT_WEB_PORT,
      api: Number(apiUrl.port) || DEFAULT_API_PORT,
    },
  }
}

const resolveRuntimeRoot = ({ isPackaged = false, resourcesPath } = {}) =>
  isPackaged
    ? path.join(resourcesPath, 'pdt-runtime')
    : path.resolve(__dirname, '..')

const resolveDataRoot = ({ userDataPath }) => path.resolve(userDataPath)

const workspaceFiles = ['agents/manifest.json', 'scripts/capability-health.mjs']

const missingWorkspaceFiles = (folder) =>
  workspaceFiles.filter((relative) => {
    const file = path.join(folder, relative)
    try {
      accessSync(file, constants.R_OK)
      return !statSync(file).isFile()
    } catch {
      return true
    }
  })

const rememberWorkspace = (dataRoot, folder) => {
  const file = path.join(dataRoot, 'workspace.txt')
  writeFileSync(file + '.new', folder, { mode: 0o600 })
  renameSync(file + '.new', file)
}

const chooseWorkspace = ({
  dataRoot,
  dialog,
  homeDir = homedir(),
  resourcesPath = process.resourcesPath,
  bundled = false,
}) => {
  const file = path.join(dataRoot, 'workspace.txt')
  const saved = existsSync(file) ? readFileSync(file, 'utf8').trim() : ''
  const candidates = [saved, path.join(homeDir, 'ai-digital-team')]
  if (resourcesPath) {
    let buildDir = path.resolve(resourcesPath, '../../../..')
    if (path.basename(path.dirname(buildDir)) === 'dist-desktop') {
      buildDir = path.dirname(buildDir)
    }
    if (path.basename(buildDir) === 'dist-desktop') {
      candidates.push(path.dirname(buildDir))
    }
  }
  let folder = candidates.find(
    (candidate) =>
      path.isAbsolute(candidate) &&
      missingWorkspaceFiles(candidate).length === 0
  )

  if (!folder && bundled) {
    if (!saved) return undefined
    const choice = dialog.showMessageBoxSync({
      type: 'warning',
      message: '上次使用的团队目录已失效',
      detail: [saved, ...missingWorkspaceFiles(saved)].join('\n'),
      buttons: ['重新选择', '使用内置工作区', '取消'],
      cancelId: 2,
    })
    if (choice === 1) return undefined
    if (choice !== 0) return null
  }
  folder ??= pickWorkspace(dialog)
  if (folder && folder !== saved) rememberWorkspace(dataRoot, folder)
  return folder
}

const pickWorkspace = (dialog) => {
  let choice
  do {
    const [selected] =
      dialog.showOpenDialogSync({
        title: '选择 ai-digital-team 仓库根目录',
        message: '请选择同时包含 agents 和 scripts 两个文件夹的目录。',
        properties: ['openDirectory'],
      }) || []
    if (!selected) return null
    const missing = missingWorkspaceFiles(selected)
    if (!missing.length) return selected
    choice = dialog.showMessageBoxSync({
      type: 'warning',
      message: '请选择完整的团队仓库',
      detail: [selected, '以下文件缺失或无法读取', ...missing].join('\n'),
      buttons: ['重新选择', '取消'],
      defaultId: 0,
      cancelId: 1,
    })
  } while (choice === 0)
  return null
}

const localWorkspace = async ({
  dataRoot,
  resourcesPath = process.resourcesPath,
}) => {
  const template = path.join(resourcesPath, 'pdt-workspace')
  const folder = path.join(dataRoot, 'workspace')
  await cp(template, folder, { recursive: true, force: false })
  const missing = missingWorkspaceFiles(folder)
  if (missing.length) throw new Error('内置工作区缺少 ' + missing.join('、'))
  return folder
}

const prepareWorkspace = async (options) => {
  const selected = chooseWorkspace({ ...options, bundled: true })
  if (selected !== undefined) return selected
  const folder = await localWorkspace(options)
  rememberWorkspace(options.dataRoot, folder)
  return folder
}

const resolveLogPath = (dataRoot) =>
  path.join(dataRoot, 'logs', 'desktop-api.log')

module.exports = {
  chooseWorkspace,
  localWorkspace,
  missingWorkspaceFiles,
  pickWorkspace,
  prepareWorkspace,
  rememberWorkspace,
  DEFAULT_API_PORT,
  DEFAULT_WEB_PORT,
  LEGACY_APP_NAMES,
  resolveDataRoot,
  resolveDevServerConfig,
  resolveLogPath,
  resolvePorts,
  resolveRuntimeRoot,
  resolveSharedDesktopDataRoot,
}
