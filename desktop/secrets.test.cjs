'use strict'

const assert = require('node:assert/strict')
const { mkdtempSync, readFileSync, rmSync } = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const { loadDesktopSecrets } = require('./secrets.cjs')

const fakeSafeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: (value) => Buffer.from('encrypted:' + value),
  decryptString: (value) => String(value).replace(/^encrypted:/, ''),
}

test('generates a stable login and writer token and encrypts all values on updates', () => {
  const dataRoot = mkdtempSync(path.join(os.tmpdir(), 'pdt-desktop-secret-'))
  try {
    const load = (env) =>
      loadDesktopSecrets({ dataRoot, safeStorage: fakeSafeStorage, env })
    const first = load({})
    assert.ok(first.TASK_RUNTIME_WRITE_TOKEN.length >= 32)
    assert.ok(first.AUTH_PASSWORD)
    assert.deepEqual(load({}), first)
    const next = load({ DEEPSEEK_API_KEY: 'example-value' })
    assert.deepEqual(load({}), { ...first, DEEPSEEK_API_KEY: 'example-value' })
    const saved = readFileSync(path.join(dataRoot, 'secrets.json'), 'utf8')
    for (const secret of Object.values(next))
      assert.equal(saved.includes(secret), false)
    assert.throws(
      () => loadDesktopSecrets({ dataRoot, safeStorage: null }),
      /Keychain/
    )
  } finally {
    rmSync(dataRoot, { recursive: true, force: true })
  }
})
