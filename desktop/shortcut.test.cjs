'use strict'

const assert = require('node:assert/strict')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const test = require('node:test')

const {
  DEFAULT_SHORTCUT,
  formatShortcutLabel,
  normalizeShortcut,
  readShortcut,
  registerLauncherShortcut,
  saveShortcut,
} = require('./shortcut.cjs')

test('normalizes and persists launcher shortcuts', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'flock-shortcut-'))
  try {
    assert.equal(readShortcut(dir), DEFAULT_SHORTCUT)
    assert.equal(normalizeShortcut('invalid'), DEFAULT_SHORTCUT)
    assert.equal(formatShortcutLabel('Option+Space'), '⌥Space')
    assert.equal(formatShortcutLabel('CommandOrControl+Shift+Space'), '⌘⇧Space')
    assert.equal(formatShortcutLabel('disabled'), '已关闭')

    const saved = saveShortcut(dir, 'CommandOrControl+Shift+Space')
    assert.equal(saved, 'CommandOrControl+Shift+Space')
    assert.equal(readShortcut(dir), 'CommandOrControl+Shift+Space')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('registers, handles conflicts, and disables global shortcuts cleanly', () => {
  let unregistered = 0
  let registeredWith = null
  const okResult = registerLauncherShortcut({
    globalShortcut: {
      unregisterAll: () => {
        unregistered += 1
      },
      register: (accelerator) => {
        registeredWith = accelerator
        return true
      },
    },
    accelerator: 'Option+Space',
    onTrigger: () => {},
  })
  assert.deepEqual(okResult, {
    ok: true,
    accelerator: 'Option+Space',
    registered: true,
    error: '',
  })
  assert.equal(unregistered, 1)
  assert.equal(registeredWith, 'Option+Space')

  const conflictResult = registerLauncherShortcut({
    globalShortcut: {
      unregisterAll: () => {
        unregistered += 1
      },
      register: () => false,
    },
    accelerator: 'Option+Space',
    onTrigger: () => {},
  })
  assert.equal(conflictResult.ok, false)
  assert.match(conflictResult.error, /占用/)

  const disabledResult = registerLauncherShortcut({
    globalShortcut: {
      unregisterAll: () => {
        unregistered += 1
      },
      register: () => {
        throw new Error('should not register')
      },
    },
    accelerator: 'disabled',
    onTrigger: () => {},
  })
  assert.deepEqual(disabledResult, {
    ok: true,
    accelerator: 'disabled',
    registered: false,
    error: '',
  })
})
