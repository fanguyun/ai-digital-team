import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

import {
  buildHotEnvs,
  defaultAppDataDir,
  detectPackagedFlockRunning,
  parseHotArgs,
  readDotEnv,
} from '../scripts/desktop-hot.mjs'

test('parseHotArgs supports defaults and custom flags', () => {
  assert.deepEqual(parseHotArgs([]), {
    dataDir: null,
    webPort: 8900,
    apiPort: 8901,
    allowConcurrent: false,
  })
  assert.deepEqual(
    parseHotArgs([
      '--data-dir=/tmp/pdt-dev',
      '--web-port',
      '8920',
      '--api-port=8921',
      '--allow-concurrent',
    ]),
    {
      dataDir: '/tmp/pdt-dev',
      webPort: 8920,
      apiPort: 8921,
      allowConcurrent: true,
    }
  )
  assert.throws(() => parseHotArgs(['--web-port=0']), /--web-port 参数无效/)
})

test('defaultAppDataDir resolves platform standard locations', () => {
  assert.equal(
    defaultAppDataDir('darwin', '/Users/fan', {}),
    '/Users/fan/Library/Application Support'
  )
  assert.equal(
    defaultAppDataDir('linux', '/home/fan', { XDG_CONFIG_HOME: '/cfg' }),
    '/cfg'
  )
  assert.equal(
    defaultAppDataDir('win32', 'C:\\Users\\fan', { APPDATA: 'C:\\AppData' }),
    'C:\\AppData'
  )
})

test('detectPackagedFlockRunning detects packaged macOS desktop binaries only', () => {
  const sample = [
    '/usr/local/bin/node scripts/desktop-hot.mjs',
    '/Users/fan/ai-digital-team/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron .',
    '/Users/fan/ai-digital-team/dist-desktop/0.1.49/mac-arm64/Flock.app/Contents/MacOS/Flock',
  ].join('\n')
  assert.equal(
    detectPackagedFlockRunning(sample),
    '/Users/fan/ai-digital-team/dist-desktop/0.1.49/mac-arm64/Flock.app/Contents/MacOS/Flock'
  )
  assert.equal(
    detectPackagedFlockRunning(
      '/Users/fan/ai-digital-team/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron .'
    ),
    null
  )
})

test('readDotEnv parses simple KEY=VALUE entries with optional quotes', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pdt-hot-env-'))
  try {
    const file = path.join(dir, '.env')
    writeFileSync(
      file,
      [
        '# comment',
        '',
        'AUTH_USERNAME=fan',
        'AUTH_PASSWORD="secret-password"',
        "TASK_RUNTIME_WRITE_TOKEN='tok-123'",
      ].join('\n')
    )
    assert.deepEqual(readDotEnv(file), {
      AUTH_USERNAME: 'fan',
      AUTH_PASSWORD: 'secret-password',
      TASK_RUNTIME_WRITE_TOKEN: 'tok-123',
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('buildHotEnvs aligns sqlite, dev URLs, and credentials across cedar and electron', () => {
  const dataRoot = '/Users/fan/Library/Application Support/Flock'
  const { cedarEnv, electronEnv } = buildHotEnvs({
    dataRoot,
    webPort: 8900,
    apiPort: 8901,
    baseEnv: { PATH: '/usr/bin', AUTH_USERNAME: 'override-user' },
    dotEnv: {
      AUTH_USERNAME: 'dotenv-user',
      AUTH_PASSWORD: 'dotenv-password',
      TASK_RUNTIME_WRITE_TOKEN: 'dotenv-token',
    },
    fallbackToken: 'fallback-token',
  })

  assert.equal(cedarEnv.PDT_STORAGE, 'sqlite')
  assert.equal(cedarEnv.PDT_DATA_DIR, dataRoot)
  assert.equal(
    cedarEnv.PDT_SQLITE_URL,
    pathToFileURL(path.join(dataRoot, 'pdt.sqlite')).href
  )
  assert.equal(cedarEnv.PDT_DESKTOP_MODE, '1')
  assert.equal(cedarEnv.TASK_RUNTIME_API_URL, 'http://127.0.0.1:8901/graphql')
  assert.equal(cedarEnv.TASK_RUNTIME_WRITE_TOKEN, 'dotenv-token')
  assert.equal(cedarEnv.AUTH_USERNAME, 'override-user')
  assert.equal(cedarEnv.AUTH_PASSWORD, 'dotenv-password')
  assert.equal(cedarEnv.FLOCK_DEV_WEB_URL, undefined)

  assert.equal(electronEnv.FLOCK_DEV_WEB_URL, 'http://127.0.0.1:8900')
  assert.equal(electronEnv.FLOCK_DEV_API_URL, 'http://127.0.0.1:8901')
  assert.equal(electronEnv.TASK_RUNTIME_WRITE_TOKEN, 'dotenv-token')
  assert.equal(electronEnv.PDT_DATA_DIR, dataRoot)
})
