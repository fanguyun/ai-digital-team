'use strict'

const { spawn } = require('node:child_process')
const {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  writeFileSync,
} = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/
const RELEASES_DIR_FILE = 'releases-dir.txt'

const parseSemver = (version) => {
  const match = String(version || '')
    .trim()
    .match(SEMVER_RE)
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

const compareSemver = (a, b) => {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

const readReleasesDirOverride = (dataRoot) => {
  if (!dataRoot) return ''
  const file = path.join(dataRoot, RELEASES_DIR_FILE)
  if (!existsSync(file)) return ''
  try {
    return readFileSync(file, 'utf8').trim()
  } catch {
    return ''
  }
}

const saveReleasesDirOverride = (dataRoot, dir) => {
  if (!dataRoot) throw new Error('缺少数据目录')
  const trimmed = String(dir || '').trim()
  mkdirSync(dataRoot, { recursive: true })
  const file = path.join(dataRoot, RELEASES_DIR_FILE)
  const temp = file + '.new'
  writeFileSync(temp, trimmed, { mode: 0o600 })
  renameSync(temp, file)
  return trimmed
}

const resolveReleasesDir = ({ dataRoot, workspace } = {}) => {
  const override = readReleasesDirOverride(dataRoot)
  if (override && path.isAbsolute(override) && existsSync(override)) {
    return override
  }
  return workspace ? path.join(workspace, 'dist-desktop') : ''
}

const isValidMacAppBundle = (appPath, productName = 'Flock') => {
  if (!appPath || !appPath.endsWith('.app')) return false
  const infoPlist = path.join(appPath, 'Contents', 'Info.plist')
  const binary = path.join(appPath, 'Contents', 'MacOS', productName)
  return existsSync(infoPlist) && existsSync(binary)
}

const scanLocalReleases = (releasesDir, productName = 'Flock') => {
  if (!releasesDir || !existsSync(releasesDir)) return []
  let entries
  try {
    if (!statSync(releasesDir).isDirectory()) return []
    entries = readdirSync(releasesDir, { withFileTypes: true })
  } catch {
    return []
  }

  const found = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const version = entry.name
    if (!parseSemver(version)) continue
    const versionDir = path.join(releasesDir, version)
    const candidates = [
      path.join(versionDir, 'mac-arm64', `${productName}.app`),
      path.join(versionDir, 'mac-universal', `${productName}.app`),
      path.join(versionDir, 'mac', `${productName}.app`),
    ]
    const appPath = candidates.find((candidate) =>
      isValidMacAppBundle(candidate, productName)
    )
    if (!appPath) continue
    let builtAt = null
    try {
      builtAt = new Date(statSync(appPath).mtimeMs).toISOString()
    } catch {
      builtAt = null
    }
    found.push({ version, appPath, builtAt })
  }

  found.sort((a, b) => compareSemver(b.version, a.version))
  return found.slice(0, 10)
}

const isDirWritable = (dirPath) => {
  if (!dirPath) return false
  try {
    accessSync(dirPath, constants.W_OK)
    return true
  } catch {
    return false
  }
}

const resolveInstallTarget = ({
  isPackaged = false,
  execPath = '',
  productName = 'Flock',
  platform = process.platform,
  homeDir = os.homedir(),
} = {}) => {
  if (!isPackaged || platform !== 'darwin') {
    return {
      canAutoReplace: false,
      currentAppPath: null,
      targetAppPath: null,
      writable: false,
      reason: '仅在已打包的 macOS 桌面应用（.app）中支持一键替换安装',
    }
  }

  const candidateBundle = path.resolve(execPath, '../../..')
  const currentAppPath = candidateBundle.endsWith('.app')
    ? candidateBundle
    : null

  const appDirs = ['/Applications', path.join(homeDir, 'Applications')].map(
    (dir) => path.resolve(dir) + path.sep
  )
  const inApplications =
    currentAppPath && appDirs.some((dir) => currentAppPath.startsWith(dir))

  const targetAppPath = inApplications
    ? currentAppPath
    : path.join('/Applications', `${productName}.app`)

  const writable = isDirWritable(path.dirname(targetAppPath))
  return {
    canAutoReplace: writable,
    currentAppPath,
    targetAppPath,
    writable,
    reason: writable ? '' : '目标安装目录缺少写入权限，请在访达中手动拖入覆盖',
  }
}

const checkForLocalUpdate = ({
  currentVersion,
  isPackaged = false,
  execPath = process.execPath,
  dataRoot,
  workspace,
  productName = 'Flock',
  platform = process.platform,
  homeDir = os.homedir(),
} = {}) => {
  const releasesDir = resolveReleasesDir({ dataRoot, workspace })
  const availableVersions = scanLocalReleases(releasesDir, productName)
  const latest = availableVersions[0] || null
  const hasUpdate = Boolean(
    latest && compareSemver(latest.version, currentVersion) > 0
  )
  const install = resolveInstallTarget({
    isPackaged,
    execPath,
    productName,
    platform,
    homeDir,
  })

  return {
    currentVersion: String(currentVersion || ''),
    latestVersion: latest?.version || null,
    latestAppPath: latest?.appPath || null,
    latestBuiltAt: latest?.builtAt || null,
    hasUpdate,
    releasesDir,
    availableVersions,
    checkedAt: new Date().toISOString(),
    ...install,
  }
}

const shellQuote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`

const validateInstallSource = ({
  sourceAppPath,
  releasesDir,
  targetAppPath,
  productName = 'Flock',
} = {}) => {
  if (!sourceAppPath || !isValidMacAppBundle(sourceAppPath, productName)) {
    throw new Error('安装包无效或缺少 macOS 应用结构')
  }
  if (!releasesDir || !existsSync(releasesDir)) {
    throw new Error('构建产物目录不存在')
  }
  const canonicalReleases = realpathSync(releasesDir)
  const canonicalSource = realpathSync(sourceAppPath)
  const rel = path.relative(canonicalReleases, canonicalSource)
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('安装包路径不在允许的构建产物目录内')
  }
  if (!targetAppPath || !targetAppPath.endsWith('.app')) {
    throw new Error('目标安装路径必须为 .app 目录')
  }
  if (canonicalSource === path.resolve(targetAppPath)) {
    throw new Error('源安装包与目标安装路径相同，无需替换')
  }
  return {
    sourceAppPath: canonicalSource,
    targetAppPath: path.resolve(targetAppPath),
  }
}

const buildMacUpdateScript = ({ pid, sourceAppPath, targetAppPath }) => {
  const safePid = Number(pid)
  if (!Number.isInteger(safePid) || safePid <= 0) {
    throw new Error('无效的进程 PID')
  }
  const targetDir = path.dirname(targetAppPath)
  const appBaseName = path.basename(targetAppPath)
  const stageApp = path.join(targetDir, `.${appBaseName}.staging.${safePid}`)
  const backupApp = path.join(targetDir, `.${appBaseName}.backup.${safePid}`)

  return [
    '#!/bin/sh',
    'set -eu',
    `PID=${safePid}`,
    `SOURCE_APP=${shellQuote(sourceAppPath)}`,
    `TARGET_APP=${shellQuote(targetAppPath)}`,
    `STAGE_APP=${shellQuote(stageApp)}`,
    `BACKUP_APP=${shellQuote(backupApp)}`,
    'i=0',
    'while [ "$i" -lt 60 ]; do',
    '  if ! kill -0 "$PID" 2>/dev/null; then',
    '    break',
    '  fi',
    '  sleep 0.5',
    '  i=$((i + 1))',
    'done',
    'if kill -0 "$PID" 2>/dev/null; then',
    '  exit 1',
    'fi',
    'rm -rf "$STAGE_APP" "$BACKUP_APP"',
    'ditto "$SOURCE_APP" "$STAGE_APP"',
    'if [ -e "$TARGET_APP" ]; then',
    '  mv "$TARGET_APP" "$BACKUP_APP"',
    'fi',
    'if mv "$STAGE_APP" "$TARGET_APP"; then',
    '  rm -rf "$BACKUP_APP"',
    'else',
    '  if [ -e "$BACKUP_APP" ]; then',
    '    mv "$BACKUP_APP" "$TARGET_APP"',
    '  fi',
    '  rm -rf "$STAGE_APP"',
    '  exit 1',
    'fi',
    'xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true',
    'open -n "$TARGET_APP"',
    'rm -f "$0"',
    '',
  ].join('\n')
}

const launchMacUpdateInstaller = ({
  pid = process.pid,
  sourceAppPath,
  targetAppPath,
  releasesDir,
  productName = 'Flock',
  tmpDir = os.tmpdir(),
  spawnFn = spawn,
} = {}) => {
  const verified = validateInstallSource({
    sourceAppPath,
    releasesDir,
    targetAppPath,
    productName,
  })
  if (!isDirWritable(path.dirname(verified.targetAppPath))) {
    throw new Error('目标安装目录缺少写入权限，请在访达中手动拖入覆盖')
  }
  const script = buildMacUpdateScript({
    pid,
    sourceAppPath: verified.sourceAppPath,
    targetAppPath: verified.targetAppPath,
  })
  const scriptPath = path.join(tmpDir, `flock-update-${pid}-${Date.now()}.sh`)
  writeFileSync(scriptPath, script, { mode: 0o700 })
  const child = spawnFn('/bin/sh', [scriptPath], {
    detached: true,
    stdio: 'ignore',
  })
  if (typeof child?.unref === 'function') child.unref()
  return {
    ok: true,
    scriptPath,
    sourceAppPath: verified.sourceAppPath,
    targetAppPath: verified.targetAppPath,
  }
}

module.exports = {
  buildMacUpdateScript,
  checkForLocalUpdate,
  compareSemver,
  isValidMacAppBundle,
  launchMacUpdateInstaller,
  parseSemver,
  readReleasesDirOverride,
  resolveInstallTarget,
  resolveReleasesDir,
  saveReleasesDirOverride,
  scanLocalReleases,
  shellQuote,
  validateInstallSource,
}
