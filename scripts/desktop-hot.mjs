import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import net from 'node:net'
import { homedir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const { productName } = require('../desktop/package.json')
const {
  DEFAULT_API_PORT,
  DEFAULT_WEB_PORT,
  resolveSharedDesktopDataRoot,
} = require('../desktop/paths.cjs')

const parsePortFlag = (value, flagName) => {
  const port = Number(value)
  if (!Number.isInteger(port) || port <= 0 || port >= 65536) {
    throw new Error(`${flagName} 参数无效：${value}（预期 1-65535 的整数）`)
  }
  return port
}

export const parseHotArgs = (argv = []) => {
  let dataDir = null
  let webPort = DEFAULT_WEB_PORT
  let apiPort = DEFAULT_API_PORT
  let allowConcurrent = false

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--allow-concurrent') {
      allowConcurrent = true
    } else if (arg === '--data-dir' && argv[i + 1]) {
      dataDir = argv[i + 1]
      i += 1
    } else if (arg.startsWith('--data-dir=')) {
      dataDir = arg.slice('--data-dir='.length)
    } else if (arg === '--web-port' && argv[i + 1]) {
      webPort = parsePortFlag(argv[i + 1], '--web-port')
      i += 1
    } else if (arg.startsWith('--web-port=')) {
      webPort = parsePortFlag(arg.slice('--web-port='.length), '--web-port')
    } else if (arg === '--api-port' && argv[i + 1]) {
      apiPort = parsePortFlag(argv[i + 1], '--api-port')
      i += 1
    } else if (arg.startsWith('--api-port=')) {
      apiPort = parsePortFlag(arg.slice('--api-port='.length), '--api-port')
    }
  }

  return { dataDir, webPort, apiPort, allowConcurrent }
}

export const defaultAppDataDir = (
  platform = process.platform,
  homeDir = homedir(),
  env = process.env
) => {
  if (platform === 'darwin') {
    return path.join(homeDir, 'Library', 'Application Support')
  }
  if (platform === 'win32') {
    return env.APPDATA || path.join(homeDir, 'AppData', 'Roaming')
  }
  return env.XDG_CONFIG_HOME || path.join(homeDir, '.config')
}

const PACKAGED_APP_PATTERNS = [
  /Flock\.app\/Contents\/MacOS\//,
  /个人数字团队\.app\/Contents\/MacOS\//,
  /WingCrew\.app\/Contents\/MacOS\//,
]

export const detectPackagedFlockRunning = (psOutput = '') => {
  const lines = String(psOutput || '').split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    if (PACKAGED_APP_PATTERNS.some((pattern) => pattern.test(line))) {
      return line
    }
  }
  return null
}

export const readDotEnv = (envPath) => {
  if (!envPath || !existsSync(envPath)) return {}
  const result = {}
  const content = readFileSync(envPath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx <= 0) continue
    const key = line.slice(0, eqIdx).trim()
    if (!key) continue
    let value = line.slice(eqIdx + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

export const buildHotEnvs = ({
  dataRoot,
  webPort,
  apiPort,
  baseEnv = process.env,
  dotEnv = {},
  fallbackToken = randomBytes(32).toString('base64url'),
}) => {
  const runtimeToken =
    baseEnv.TASK_RUNTIME_WRITE_TOKEN ||
    dotEnv.TASK_RUNTIME_WRITE_TOKEN ||
    fallbackToken
  const authUsername = baseEnv.AUTH_USERNAME || dotEnv.AUTH_USERNAME || ''
  const authPassword = baseEnv.AUTH_PASSWORD || dotEnv.AUTH_PASSWORD || ''
  const sqlitePath = path.join(dataRoot, 'pdt.sqlite')

  const cedarEnv = {
    ...baseEnv,
    PDT_STORAGE: 'sqlite',
    PDT_DATA_DIR: dataRoot,
    PDT_SQLITE_URL: pathToFileURL(sqlitePath).href,
    PDT_DESKTOP_MODE: '1',
    TASK_RUNTIME_API_URL: `http://127.0.0.1:${apiPort}/graphql`,
    TASK_RUNTIME_WRITE_TOKEN: runtimeToken,
    ...(authUsername ? { AUTH_USERNAME: authUsername } : {}),
    ...(authPassword ? { AUTH_PASSWORD: authPassword } : {}),
  }

  const electronEnv = {
    ...cedarEnv,
    FLOCK_DEV_WEB_URL: `http://127.0.0.1:${webPort}`,
    FLOCK_DEV_API_URL: `http://127.0.0.1:${apiPort}`,
  }

  return { cedarEnv, electronEnv }
}

const isPortFree = (port, host = '127.0.0.1') =>
  new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen(port, host)
  })

const waitForHttp = async (url, timeoutMs, isExited) => {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (isExited()) {
      throw new Error(`cedar dev 在就绪前已退出（等待 ${url}）`)
    }
    try {
      await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(1500),
      })
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 400))
    }
  }
  throw new Error(`等待本地开发服务就绪超时：${url}`)
}

const killProcessGroup = (child, signal) => {
  if (!child?.pid || child.exitCode !== null || child.signalCode) return
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, signal)
    } else {
      child.kill(signal)
    }
  } catch {
    // process may have already exited
  }
}

const stopCedar = async (child) => {
  if (!child?.pid || child.exitCode !== null || child.signalCode) return
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      killProcessGroup(child, 'SIGKILL')
      resolve()
    }, 3000)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
    killProcessGroup(child, 'SIGTERM')
  })
}

const main = async () => {
  const options = parseHotArgs(process.argv.slice(2))
  const dataRoot = resolveSharedDesktopDataRoot({
    appDataPath: defaultAppDataDir(),
    productName,
    env: options.dataDir
      ? { ...process.env, PDT_DATA_DIR: options.dataDir }
      : process.env,
  })
  const sqlitePath = path.join(dataRoot, 'pdt.sqlite')
  const dbStatus = existsSync(sqlitePath)
    ? '已命中正式桌面库'
    : '未发现现有库文件，启动时将新建'
  console.log(`[desktop:hot] 共享数据目录：${dataRoot}（${dbStatus}）`)

  if (process.platform === 'darwin' && !options.allowConcurrent) {
    try {
      const psOutput = execFileSync('ps', ['-axo', 'command'], {
        encoding: 'utf8',
      })
      const running = detectPackagedFlockRunning(psOutput)
      if (running) {
        console.error(
          `[desktop:hot] 检测到打包版桌面应用正在运行：\n  ${running}\n请先退出 Flock.app 再启动热更新模式，避免并发写入同一份 pdt.sqlite。`
        )
        process.exit(1)
      }
    } catch {
      // ignore ps failure and continue with port checks
    }
  }

  for (const [label, port] of [
    ['Web', options.webPort],
    ['API', options.apiPort],
  ]) {
    if (!(await isPortFree(port))) {
      console.error(
        `[desktop:hot] ${label} 端口 ${port} 已被占用，请先关闭占用进程或使用 --web-port / --api-port 指定空闲端口。`
      )
      process.exit(1)
    }
  }

  const dotEnv = readDotEnv(path.resolve('.env'))
  const { cedarEnv, electronEnv } = buildHotEnvs({
    dataRoot,
    webPort: options.webPort,
    apiPort: options.apiPort,
    baseEnv: process.env,
    dotEnv,
  })

  console.log('[desktop:hot] 生成 SQLite Prisma Client...')
  const prismaBin = path.resolve('node_modules/.bin/prisma')
  const genResult = spawnSync(
    prismaBin,
    ['generate', '--config', 'api/prisma.sqlite.config.cjs'],
    {
      stdio: 'inherit',
      env: cedarEnv,
      shell: process.platform === 'win32',
    }
  )
  if (genResult.status !== 0) {
    process.exit(genResult.status ?? 1)
  }

  const cedarBin = path.resolve('node_modules/.bin/cedar')
  const electronBin = path.resolve('node_modules/.bin/electron')
  console.log(
    `[desktop:hot] 启动 cedar dev（Web http://127.0.0.1:${options.webPort}，API http://127.0.0.1:${options.apiPort}）...`
  )
  const cedarChild = spawn(cedarBin, ['dev'], {
    stdio: 'inherit',
    env: cedarEnv,
    detached: process.platform !== 'win32',
    shell: process.platform === 'win32',
  })

  let electronChild = null
  let shuttingDown = false
  const shutdown = async (exitCode = 0) => {
    if (shuttingDown) return
    shuttingDown = true
    if (
      electronChild?.pid &&
      electronChild.exitCode === null &&
      !electronChild.signalCode
    ) {
      electronChild.kill('SIGTERM')
    }
    await stopCedar(cedarChild)
    process.exit(exitCode)
  }

  process.on('SIGINT', () => void shutdown(0))
  process.on('SIGTERM', () => void shutdown(0))

  const cedarExited = () =>
    cedarChild.exitCode !== null || Boolean(cedarChild.signalCode)

  try {
    await Promise.all([
      waitForHttp(`http://127.0.0.1:${options.webPort}/`, 90000, cedarExited),
      waitForHttp(
        `http://127.0.0.1:${options.apiPort}/graphql`,
        90000,
        cedarExited
      ),
    ])
  } catch (error) {
    console.error(`[desktop:hot] ${error.message}`)
    await shutdown(1)
    return
  }

  console.log('[desktop:hot] 开发服务已就绪，启动 Electron 桌面壳...')
  electronChild = spawn(electronBin, ['.'], {
    stdio: 'inherit',
    env: electronEnv,
    shell: process.platform === 'win32',
  })
  electronChild.once('exit', (code) => {
    void shutdown(code ?? 0)
  })
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  void main()
}
