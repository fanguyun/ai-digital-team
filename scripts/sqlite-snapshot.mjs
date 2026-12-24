import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { constants, createReadStream } from 'node:fs'
import {
  copyFile,
  link,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'

import { fileId, readText, storeText } from '../api/db/sqlite-content.cjs'

const tables = [
  'Task',
  'TaskRun',
  'TaskEvent',
  'User',
  'AuthSession',
  'WorkspaceProject',
  'TaskArtifact',
  'TaskImage',
  'RemoteApp',
  'RoleEvaluation',
  'RagKnowledgeConfig',
  'KnowledgePublication',
  'TaskTemplate',
  'TaskWorkflow',
  'WorkflowStep',
  'WorkflowAttempt',
]

const digest = async (filename) => {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filename)) hash.update(chunk)
  return hash.digest('hex')
}

const contentFiles = (database) => {
  const ids = new Set()
  for (const row of database
    .prepare('SELECT markdown FROM KnowledgePublication')
    .iterate()) {
    const id = fileId(row.markdown)
    if (id) ids.add(id)
  }
  for (const row of database
    .prepare('SELECT input, output FROM WorkflowAttempt')
    .iterate()) {
    for (const raw of [row.input, row.output]) {
      const id = fileId(raw && JSON.parse(raw))
      if (id) ids.add(id)
    }
  }
  return [...ids].sort()
}

const copyContents = (source, destination, files) => {
  for (const id of files) {
    const value = readText(source, 'pdt-file:' + id)
    if (destination) {
      const reference = storeText(destination, value)
      readText(destination, reference)
    }
  }
}

const inspect = (filename) => {
  const database = new Database(filename, {
    readonly: true,
    fileMustExist: true,
  })
  try {
    const integrity = database.pragma('integrity_check', { simple: true })
    if (integrity !== 'ok') throw new Error('SQLite integrity check failed')
    if (database.pragma('foreign_key_check').length)
      throw new Error('Invalid SQLite foreign keys')
    const counts = {}
    for (const table of tables) {
      counts[table] = database
        .prepare('SELECT count(*) FROM "' + table + '"')
        .pluck()
        .get()
    }
    return { integrity, counts, files: contentFiles(database) }
  } finally {
    database.close()
  }
}

const prepareLocalSnapshot = async (filename, local) => {
  const source = new Database(filename, { readonly: true, fileMustExist: true })
  try {
    await source.backup(local)
  } finally {
    source.close()
  }
  const snapshot = new Database(local, { fileMustExist: true })
  try {
    snapshot.pragma('journal_mode = DELETE')
    snapshot.pragma('secure_delete = ON')
    snapshot.exec(
      'UPDATE "RagKnowledgeConfig" SET "enabled" = 0, "tokenCipher" = NULL, "tokenHint" = NULL WHERE "tokenCipher" IS NOT NULL'
    )
    snapshot.exec('DELETE FROM "AuthSession" WHERE "tokenHash" IS NOT NULL')
    snapshot.exec('VACUUM')
  } finally {
    snapshot.close()
  }
  return {
    ...inspect(local),
    sha256: await digest(local),
    createdAt: new Date().toISOString(),
  }
}

const prune = async (directory, keep) => {
  const names = new Set(await readdir(directory))
  const complete = [...names]
    .filter(
      (name) =>
        /^pdt-[0-9T-]+Z-[0-9a-f-]{36}\.sqlite$/.test(name) &&
        names.has(name + '.json')
    )
    .sort()
  for (const name of complete.slice(0, -keep)) {
    await rm(path.join(directory, name))
    await rm(path.join(directory, name + '.json'))
    await rm(path.join(directory, name + '.files'), {
      recursive: true,
      force: true,
    })
  }
}

export const backup = async (filename, directory, keep = 5) => {
  if (!Number.isSafeInteger(keep) || keep < 1)
    throw new Error('Invalid PDT_BACKUP_KEEP')
  const staging = await mkdtemp(path.join(tmpdir(), 'pdt-snapshot-'))
  const local = path.join(staging, 'snapshot.sqlite')
  const stamp = new Date().toISOString().replaceAll(':', '-').replace('.', '-')
  const destination = path.join(
    directory,
    'pdt-' + stamp + '-' + randomUUID() + '.sqlite'
  )
  const partial = destination + '.partial'
  try {
    const manifest = await prepareLocalSnapshot(filename, local)
    await copyFile(local, partial, constants.COPYFILE_EXCL)
    if ((await digest(partial)) !== manifest.sha256)
      throw new Error('Snapshot upload checksum mismatch')
    copyContents(filename, partial, manifest.files)
    if (manifest.files.length)
      await rename(partial + '.files', destination + '.files')
    await writeFile(partial + '.json', JSON.stringify(manifest, null, 2), {
      flag: 'wx',
      mode: 0o600,
    })
    await rename(partial + '.json', destination + '.json')
    await rename(partial, destination)
    await prune(directory, keep)
    return destination
  } finally {
    await rm(staging, { recursive: true, force: true })
    await rm(partial, { force: true })
    await rm(partial + '.json', { force: true })
    await rm(partial + '.files', { recursive: true, force: true })
  }
}

export const verifyOrRestore = async (snapshot, destination) => {
  if (destination && existsSync(destination))
    throw new Error('EEXIST: restore destination already exists')
  const manifest = JSON.parse(await readFile(snapshot + '.json', 'utf8'))
  if (!manifest.sha256 || manifest.integrity !== 'ok')
    throw new Error('Invalid snapshot manifest')
  const parent = destination
    ? path.dirname(path.resolve(destination))
    : tmpdir()
  if (destination) await mkdir(parent, { recursive: true })
  const staging = await mkdtemp(path.join(parent, '.pdt-restore-'))
  const local = path.join(staging, 'snapshot.sqlite')
  try {
    await copyFile(snapshot, local, constants.COPYFILE_EXCL)
    if ((await digest(local)) !== manifest.sha256)
      throw new Error('Snapshot checksum mismatch')
    const result = inspect(local)
    for (const table of tables) {
      if (result.counts[table] !== manifest.counts?.[table])
        throw new Error('Count mismatch: ' + table)
    }
    copyContents(snapshot, destination, result.files)
    if (destination) await link(local, destination)
    return { snapshot, destination, ...result }
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}
