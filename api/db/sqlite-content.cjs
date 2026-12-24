'use strict'

const { createHash, randomUUID } = require('node:crypto')
const {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} = require('node:fs')
const path = require('node:path')

const hash = (value) => createHash('sha256').update(value).digest('hex')
const fileId = (value) =>
  typeof value === 'string' && /^pdt-file:[0-9a-f]{64}$/.test(value)
    ? value.slice('pdt-file:'.length)
    : null

const readText = (database, value) => {
  const id = fileId(value)
  if (!database || !id) return value
  const text = readFileSync(path.join(database + '.files', id), 'utf8')
  if (hash(text) !== id) throw new Error('内容文件校验失败 ' + id)
  return text
}

const storeText = (database, value) => {
  if (!database) return value
  const id = hash(value)
  const reference = 'pdt-file:' + id
  const folder = database + '.files'
  const file = path.join(folder, id)
  if (existsSync(file)) {
    readText(database, reference)
    return reference
  }
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const temporary = file + '.' + randomUUID()
  writeFileSync(temporary, value, { flag: 'wx', mode: 0o600 })
  renameSync(temporary, file)
  return reference
}

const storeWorkflowJson = (database, value) => {
  if (!database || value == null) return value
  const json = JSON.stringify(value)
  return json.length > 4096 || json.includes('"markdown":')
    ? storeText(database, json)
    : value
}

const readWorkflowJson = (database, value) =>
  database && fileId(value) ? JSON.parse(readText(database, value)) : value

module.exports = {
  fileId,
  storeText,
  readText,
  storeWorkflowJson,
  readWorkflowJson,
}
