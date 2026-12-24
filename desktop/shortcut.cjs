'use strict'

const {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} = require('node:fs')
const path = require('node:path')

const DEFAULT_SHORTCUT = 'Option+Space'

const SHORTCUT_OPTIONS = [
  {
    id: 'Option+Space',
    label: 'Option + Space（默认）',
    accelerator: 'Option+Space',
  },
  {
    id: 'CommandOrControl+Shift+Space',
    label: 'Cmd/Ctrl + Shift + Space',
    accelerator: 'CommandOrControl+Shift+Space',
  },
  {
    id: 'Control+Space',
    label: 'Control + Space',
    accelerator: 'Control+Space',
  },
  {
    id: 'disabled',
    label: '关闭全局快捷键',
    accelerator: '',
  },
]

const SHORTCUT_LABELS = {
  'Option+Space': '⌥Space',
  'CommandOrControl+Shift+Space': '⌘⇧Space',
  'Control+Space': '⌃Space',
  disabled: '已关闭',
}

const SHORTCUT_IDS = new Set(SHORTCUT_OPTIONS.map((option) => option.id))

const normalizeShortcut = (value) =>
  typeof value === 'string' && SHORTCUT_IDS.has(value.trim())
    ? value.trim()
    : DEFAULT_SHORTCUT

const formatShortcutLabel = (id) =>
  SHORTCUT_LABELS[normalizeShortcut(id)] || SHORTCUT_LABELS[DEFAULT_SHORTCUT]

const shortcutFilePath = (dataRoot) =>
  path.join(dataRoot, 'launcher-shortcut.txt')

const readShortcut = (dataRoot) => {
  if (!dataRoot) return DEFAULT_SHORTCUT
  try {
    const file = shortcutFilePath(dataRoot)
    if (!existsSync(file)) return DEFAULT_SHORTCUT
    return normalizeShortcut(readFileSync(file, 'utf8'))
  } catch {
    return DEFAULT_SHORTCUT
  }
}

const saveShortcut = (dataRoot, value) => {
  const normalized = normalizeShortcut(value)
  if (!dataRoot) return normalized
  mkdirSync(dataRoot, { recursive: true })
  const file = shortcutFilePath(dataRoot)
  writeFileSync(file + '.new', normalized, { mode: 0o600 })
  renameSync(file + '.new', file)
  return normalized
}

const registerLauncherShortcut = ({
  globalShortcut,
  accelerator,
  onTrigger,
}) => {
  if (!globalShortcut) {
    return {
      ok: false,
      accelerator: accelerator || 'disabled',
      registered: false,
      error: '当前环境不支持全局快捷键',
    }
  }
  if (typeof globalShortcut.unregisterAll === 'function') {
    globalShortcut.unregisterAll()
  }
  if (!accelerator || accelerator === 'disabled') {
    return { ok: true, accelerator: 'disabled', registered: false, error: '' }
  }
  try {
    const registered = Boolean(globalShortcut.register(accelerator, onTrigger))
    return {
      ok: registered,
      accelerator,
      registered,
      error: registered ? '' : '快捷键可能被其他应用占用',
    }
  } catch (error) {
    return {
      ok: false,
      accelerator,
      registered: false,
      error: error.message || '注册全局快捷键失败',
    }
  }
}

module.exports = {
  DEFAULT_SHORTCUT,
  SHORTCUT_OPTIONS,
  formatShortcutLabel,
  normalizeShortcut,
  readShortcut,
  registerLauncherShortcut,
  saveShortcut,
}
