'use strict'

const assert = require('node:assert/strict')
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const test = require('node:test')

const {
  buildMacUpdateScript,
  checkForLocalUpdate,
  compareSemver,
  resolveInstallTarget,
  scanLocalReleases,
  validateInstallSource,
} = require('./updater.cjs')

const createFakeApp = (baseDir, version, productName = 'Flock') => {
  const appPath = path.join(baseDir, version, 'mac-arm64', `${productName}.app`)
  mkdirSync(path.join(appPath, 'Contents', 'MacOS'), { recursive: true })
  writeFileSync(path.join(appPath, 'Contents', 'Info.plist'), '<plist/>')
  writeFileSync(path.join(appPath, 'Contents', 'MacOS', productName), 'bin')
  return appPath
}

test('compares semver strings numerically', () => {
  assert.ok(compareSemver('0.1.19', '0.1.9') > 0)
  assert.ok(compareSemver('1.0.0', '0.99.99') > 0)
  assert.equal(compareSemver('0.1.18', '0.1.18'), 0)
  assert.ok(compareSemver('0.1.17', '0.1.18') < 0)
  assert.equal(compareSemver('invalid', '0.1.18'), 0)
})

test('scans valid local release bundles sorted descending by version', (ctx) => {
  const root = mkdtempSync(path.join(tmpdir(), 'flock-updater-'))
  ctx.after(() => rmSync(root, { recursive: true, force: true }))

  createFakeApp(root, '0.1.9')
  createFakeApp(root, '0.1.19')
  createFakeApp(root, '0.1.18')
  mkdirSync(path.join(root, '0.2.0', 'mac-arm64', 'Flock.app'), {
    recursive: true,
  })
  mkdirSync(path.join(root, 'not-a-version'), { recursive: true })

  const releases = scanLocalReleases(root, 'Flock')
  assert.deepEqual(
    releases.map((item) => item.version),
    ['0.1.19', '0.1.18', '0.1.9']
  )
})

test('resolves install target for /Applications, dist-desktop, and dev mode', () => {
  const dev = resolveInstallTarget({
    isPackaged: false,
    execPath: '/usr/local/bin/electron',
    platform: 'darwin',
  })
  assert.equal(dev.canAutoReplace, false)
  assert.equal(dev.targetAppPath, null)

  const inApps = resolveInstallTarget({
    isPackaged: true,
    execPath: '/Applications/Flock.app/Contents/MacOS/Flock',
    platform: 'darwin',
  })
  assert.equal(inApps.currentAppPath, '/Applications/Flock.app')
  assert.equal(inApps.targetAppPath, '/Applications/Flock.app')

  const fromDist = resolveInstallTarget({
    isPackaged: true,
    execPath:
      '/Users/fan/ai-digital-team/dist-desktop/0.1.18/mac-arm64/Flock.app/Contents/MacOS/Flock',
    platform: 'darwin',
  })
  assert.equal(fromDist.targetAppPath, '/Applications/Flock.app')
})

test('detects newer local release via checkForLocalUpdate', (ctx) => {
  const workspace = mkdtempSync(path.join(tmpdir(), 'flock-ws-'))
  const dataRoot = mkdtempSync(path.join(tmpdir(), 'flock-data-'))
  ctx.after(() => {
    rmSync(workspace, { recursive: true, force: true })
    rmSync(dataRoot, { recursive: true, force: true })
  })
  const releasesDir = path.join(workspace, 'dist-desktop')
  createFakeApp(releasesDir, '0.1.18')
  createFakeApp(releasesDir, '0.1.19')

  const status = checkForLocalUpdate({
    currentVersion: '0.1.18',
    isPackaged: false,
    dataRoot,
    workspace,
    productName: 'Flock',
    platform: 'darwin',
  })
  assert.equal(status.hasUpdate, true)
  assert.equal(status.latestVersion, '0.1.19')
  assert.equal(status.availableVersions.length, 2)
})

test('rejects install sources outside releasesDir and builds safe update script', (ctx) => {
  const releasesDir = mkdtempSync(path.join(tmpdir(), 'flock-rel-'))
  const outsideDir = mkdtempSync(path.join(tmpdir(), 'flock-out-'))
  ctx.after(() => {
    rmSync(releasesDir, { recursive: true, force: true })
    rmSync(outsideDir, { recursive: true, force: true })
  })

  const validApp = createFakeApp(releasesDir, '0.1.19')
  const outsideApp = createFakeApp(outsideDir, '0.1.99')

  assert.throws(
    () =>
      validateInstallSource({
        sourceAppPath: outsideApp,
        releasesDir,
        targetAppPath: '/Applications/Flock.app',
      }),
    /不在允许的构建产物目录内/
  )

  const verified = validateInstallSource({
    sourceAppPath: validApp,
    releasesDir,
    targetAppPath: '/Applications/Flock.app',
  })
  assert.ok(verified.sourceAppPath.endsWith('Flock.app'))

  const script = buildMacUpdateScript({
    pid: 12345,
    sourceAppPath: "/tmp/it's a test/Flock.app",
    targetAppPath: '/Applications/Flock App.app',
  })
  assert.match(script, /ditto /)
  assert.match(script, /mv "\$BACKUP_APP" "\$TARGET_APP"/)
  assert.match(script, /open -n "\$TARGET_APP"/)
  assert.ok(script.includes("'/tmp/it'\\''s a test/Flock.app'"))
})
