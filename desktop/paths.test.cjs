'use strict'

const assert = require('node:assert/strict')
const {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const test = require('node:test')

const {
  chooseWorkspace,
  DEFAULT_API_PORT,
  DEFAULT_WEB_PORT,
  prepareWorkspace,
  resolveDataRoot,
  resolveDevServerConfig,
  resolveLogPath,
  resolvePorts,
  resolveRuntimeRoot,
  resolveSharedDesktopDataRoot,
} = require('./paths.cjs')

const workspaceFixture = (context) => {
  const homeDir = mkdtempSync(path.join(tmpdir(), '团队 测试-'))
  context.after(() => rmSync(homeDir, { recursive: true, force: true }))
  const dataRoot = path.join(homeDir, 'data')
  mkdirSync(dataRoot)
  const saved = path.join(dataRoot, 'workspace.txt')
  const createRepo = (name) => {
    const root = path.join(homeDir, name)
    mkdirSync(path.join(root, 'agents'), { recursive: true })
    mkdirSync(path.join(root, 'scripts'))
    writeFileSync(path.join(root, 'agents/manifest.json'), '{}')
    writeFileSync(path.join(root, 'scripts/capability-health.mjs'), '')
    return root
  }
  const choose = (options = {}) =>
    chooseWorkspace({ homeDir, dataRoot, ...options })
  return { choose, createRepo, homeDir, saved }
}

test('remembers the home checkout without opening a picker', (context) => {
  const { choose, createRepo, saved } = workspaceFixture(context)
  const repo = createRepo('ai-digital-team')
  assert.equal(choose(), repo)
  assert.equal(readFileSync(saved, 'utf8'), repo)
})

test('keeps an existing choice ahead of the default checkout', (context) => {
  const { choose, createRepo, saved } = workspaceFixture(context)
  const repo = createRepo('自选仓库')
  createRepo('ai-digital-team')
  writeFileSync(saved, repo + '\n')
  assert.equal(choose(), repo)
})

test('replaces a stale path with the checkout containing the app', (context) => {
  const { choose, createRepo, homeDir, saved } = workspaceFixture(context)
  const repo = createRepo('本机项目')
  writeFileSync(saved, path.join(homeDir, 'moved'))
  const resourcesPath = path.join(
    repo,
    'dist-desktop/mac-arm64/个人数字团队.app/Contents/Resources'
  )
  assert.equal(choose({ resourcesPath }), repo)
  assert.equal(readFileSync(saved, 'utf8'), repo)
})

test('shows the missing file and accepts a second selection', (context) => {
  const { choose, createRepo, homeDir, saved } = workspaceFixture(context)
  const repo = createRepo('其他位置')
  const invalid = path.join(homeDir, 'incomplete')
  mkdirSync(path.join(invalid, 'agents'), { recursive: true })
  writeFileSync(path.join(invalid, 'agents/manifest.json'), '{}')
  const choices = [[invalid], [repo]]
  const dialog = {
    showOpenDialogSync: () => choices.shift(),
    showMessageBoxSync: ({ detail }) => {
      assert.match(detail, /scripts\/capability-health[.]mjs/)
      assert.equal(existsSync(saved), false)
      return 0
    },
  }
  assert.equal(choose({ dialog }), repo)
  assert.equal(readFileSync(saved, 'utf8'), repo)
})

test('cancels cleanly at either dialog without saving a bad choice', (context) => {
  const { choose, homeDir, saved } = workspaceFixture(context)
  const dialog = {
    showOpenDialogSync: () => [homeDir],
    showMessageBoxSync: () => 1,
  }
  assert.equal(choose({ dialog }), null)
  assert.equal(choose({ dialog: { showOpenDialogSync: () => [] } }), null)
  assert.equal(existsSync(saved), false)
})

test('uses the existing Cedar ports by default', () => {
  assert.deepEqual(resolvePorts({}), {
    web: DEFAULT_WEB_PORT,
    api: DEFAULT_API_PORT,
  })
})

test('initializes a writable local team without a Git checkout', async (context) => {
  const { createRepo, homeDir, saved } = workspaceFixture(context)
  const template = createRepo('pdt-workspace')
  const dataRoot = path.dirname(saved)
  const options = { homeDir, dataRoot, resourcesPath: homeDir }
  const workspace = await prepareWorkspace(options)
  assert.equal(workspace, path.join(dataRoot, 'workspace'))
  assert.equal(readFileSync(saved, 'utf8'), workspace)
  const manifest = path.join(workspace, 'agents/manifest.json')
  writeFileSync(manifest, '{"custom":true}')
  assert.equal(await prepareWorkspace(options), workspace)
  assert.equal(readFileSync(manifest, 'utf8'), '{"custom":true}')
  assert.equal(
    readFileSync(path.join(template, 'agents/manifest.json'), 'utf8'),
    '{}'
  )
})

test('a moved checkout can be reselected before using the bundled team', async (context) => {
  const { createRepo, homeDir, saved } = workspaceFixture(context)
  createRepo('pdt-workspace')
  const repo = createRepo('relocated')
  writeFileSync(saved, path.join(homeDir, 'old'))
  const dialog = {
    showMessageBoxSync: () => 0,
    showOpenDialogSync: () => [repo],
  }
  assert.equal(
    await prepareWorkspace({
      dataRoot: path.dirname(saved),
      homeDir,
      resourcesPath: homeDir,
      dialog,
    }),
    repo
  )
  assert.equal(readFileSync(saved, 'utf8'), repo)
})

test('accepts valid desktop port overrides and ignores invalid values', () => {
  assert.deepEqual(resolvePorts({ PDT_WEB_PORT: '9000', PDT_API_PORT: '0' }), {
    web: 9000,
    api: DEFAULT_API_PORT,
  })
})

test('resolves packaged runtime and user data separately', () => {
  assert.equal(
    resolveRuntimeRoot({
      isPackaged: true,
      resourcesPath: '/Applications/PDT/Resources',
    }),
    '/Applications/PDT/Resources/pdt-runtime'
  )
  const userDataPath = '/test-home/Library/Application Support/PDT'
  assert.equal(resolveDataRoot({ userDataPath }), userDataPath)
  assert.equal(
    resolveLogPath(userDataPath),
    `${userDataPath}/logs/desktop-api.log`
  )
})

test('resolveSharedDesktopDataRoot follows override, sqlite db, legacy dir, and fallback order', () => {
  const appDataPath = '/Users/fan/Library/Application Support'
  assert.equal(
    resolveSharedDesktopDataRoot({
      appDataPath,
      productName: 'Flock',
      env: { PDT_DATA_DIR: '/custom/pdt-data' },
      exists: () => true,
    }),
    path.resolve('/custom/pdt-data')
  )

  assert.equal(
    resolveSharedDesktopDataRoot({
      appDataPath,
      productName: 'Flock',
      env: {},
      exists: (target) =>
        target === path.join(appDataPath, 'WingCrew', 'pdt.sqlite') ||
        target === path.join(appDataPath, '个人数字团队'),
    }),
    path.join(appDataPath, 'WingCrew')
  )

  assert.equal(
    resolveSharedDesktopDataRoot({
      appDataPath,
      productName: 'Flock',
      env: {},
      exists: (target) => target === path.join(appDataPath, '个人数字团队'),
    }),
    path.join(appDataPath, '个人数字团队')
  )

  assert.equal(
    resolveSharedDesktopDataRoot({
      appDataPath,
      productName: 'Flock',
      env: {},
      exists: () => false,
    }),
    path.join(appDataPath, 'Flock')
  )
})

test('resolveDevServerConfig validates local URLs and derives default ports', () => {
  assert.equal(resolveDevServerConfig({}), null)

  assert.deepEqual(
    resolveDevServerConfig({
      FLOCK_DEV_WEB_URL: 'http://127.0.0.1:8900/some-path',
      FLOCK_DEV_API_URL: 'http://localhost:8901/graphql',
    }),
    {
      webUrl: 'http://127.0.0.1:8900',
      apiUrl: 'http://localhost:8901',
      ports: { web: 8900, api: 8901 },
    }
  )

  assert.deepEqual(
    resolveDevServerConfig({
      FLOCK_DEV_WEB_URL: 'http://127.0.0.1:8900',
    }),
    {
      webUrl: 'http://127.0.0.1:8900',
      apiUrl: 'http://127.0.0.1:8901',
      ports: { web: 8900, api: 8901 },
    }
  )

  assert.throws(
    () =>
      resolveDevServerConfig({
        FLOCK_DEV_WEB_URL: 'https://example.com:8900',
      }),
    /仅允许连接本机地址/
  )
  assert.throws(
    () =>
      resolveDevServerConfig({
        FLOCK_DEV_WEB_URL: 'http://127.0.0.1:8900',
        FLOCK_DEV_API_URL: 'http://10.0.0.1:8901',
      }),
    /仅允许连接本机地址/
  )
})
