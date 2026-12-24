'use strict'

const { randomBytes } = require('node:crypto')
const {
  existsSync,
  readFileSync,
  renameSync,
  writeFileSync,
} = require('node:fs')
const path = require('node:path')

const required = ['TASK_RUNTIME_WRITE_TOKEN', 'SETTINGS_SECRET']
const optional = [
  'AUTH_USERNAME',
  'AUTH_PASSWORD',
  'DEEPSEEK_API_KEY',
  'OPENAI_API_KEY',
  'KNOWLEDGE_BRIDGE_TOKEN',
  'TEAM_READ_TOKEN',
]

const loadDesktopSecrets = ({ dataRoot, safeStorage, env = process.env }) => {
  if (!safeStorage?.isEncryptionAvailable()) {
    throw new Error('请解锁 macOS Keychain 后重新打开应用')
  }
  const file = path.join(dataRoot, 'secrets.json')
  const encrypted = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : {}
  const secrets = {}
  let changed = false
  const fresh = !existsSync(path.join(dataRoot, 'pdt.sqlite'))
  for (const name of [...required, ...optional]) {
    const previous = encrypted[name]
      ? safeStorage.decryptString(Buffer.from(encrypted[name], 'base64'))
      : undefined
    let value = env[name] || previous
    if (
      !value &&
      (required.includes(name) || (fresh && name === 'AUTH_PASSWORD'))
    ) {
      value = randomBytes(32).toString('base64url')
    }
    if (!value) continue
    secrets[name] = value
    if (value !== previous) {
      encrypted[name] = safeStorage.encryptString(value).toString('base64')
      changed = true
    }
  }
  if (changed) {
    const temporary = file + '.new'
    writeFileSync(temporary, JSON.stringify(encrypted), { mode: 0o600 })
    renameSync(temporary, file)
  }
  return secrets
}

module.exports = { loadDesktopSecrets }
