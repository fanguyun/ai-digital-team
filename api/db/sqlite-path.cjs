'use strict'

const path = require('node:path')
const { fileURLToPath } = require('node:url')

const sqlitePathFromUrl = (value) => {
  const input = value?.trim()
  if (
    !input ||
    input === 'file:' ||
    input === 'file::memory:' ||
    input === ':memory:'
  ) {
    throw new Error('SQLite requires a persistent database file')
  }
  if (!input.startsWith('file:')) return path.resolve(input)
  const filename = input.slice('file:'.length)
  return filename.startsWith('/')
    ? fileURLToPath(input)
    : path.resolve(decodeURIComponent(filename))
}

const resolveSqlitePath = (env) => {
  const configured = env.PDT_SQLITE_URL?.trim()
  if (configured) return sqlitePathFromUrl(configured)
  const directory = env.PDT_DATA_DIR?.trim()
  if (!directory) throw new Error('PDT_DATA_DIR or PDT_SQLITE_URL is required')
  return path.resolve(directory, 'pdt.sqlite')
}

module.exports = { sqlitePathFromUrl, resolveSqlitePath }
