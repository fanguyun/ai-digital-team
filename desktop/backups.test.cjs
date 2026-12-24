'use strict'

const assert = require('node:assert/strict')
const {
  appendFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const test = require('node:test')

const Database = require('better-sqlite3')

const { createBackups } = require('./backups.cjs')

const makeRoot = (context) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'pdt 测试 100% '))
  context.after(() => rmSync(directory, { recursive: true, force: true }))
  return directory
}

test('rotates only verified snapshots, restores WAL data and excludes credentials', async (context) => {
  const { backup, verifyOrRestore } =
    await import('../scripts/sqlite-snapshot.mjs')
  const { readFileSync } = require('node:fs')
  const directory = makeRoot(context)
  const filename = path.join(directory, 'pdt.sqlite')
  const source = new Database(filename)
  context.after(() => source.close())
  source.pragma('journal_mode = WAL')
  source.exec(
    readFileSync(
      path.resolve(
        'api/db/migrations-sqlite/20261223000000_init/migration.sql'
      ),
      'utf8'
    )
  )
  source.exec(
    "INSERT INTO User (id, username, passwordHash) VALUES ('1','demo','hash')"
  )
  source.exec(
    "INSERT INTO AuthSession (id, userId, tokenHash, expiresAt) VALUES ('1','1','session-token',CURRENT_TIMESTAMP)"
  )
  source.exec(
    "INSERT INTO RagKnowledgeConfig (id, enabled, baseUrl, tokenCipher, updatedAt) VALUES ('default',1,'','secret-cipher',CURRENT_TIMESTAMP)"
  )
  const { storeText, readText } = require('../api/db/sqlite-content.cjs')
  const reference = storeText(filename, '知识库快照正文')
  source
    .prepare(
      "INSERT INTO KnowledgePublication (id, requestKey, targetKey, createdBy, title, markdown, contentHash, sourceFingerprint, notebookId, documentPath, updatedAt) VALUES ('1', 'r', 't', '1', 'demo', ?, 'h', 's', 'n', 'd', CURRENT_TIMESTAMP)"
    )
    .run(reference)
  const other = path.join(directory, 'pdt-other.sqlite')
  writeFileSync(other, '')
  const first = await backup(filename, directory, 2)
  const second = await backup(filename, directory, 2)
  const latest = await backup(filename, directory, 2)
  assert.equal(existsSync(first), false)
  assert.equal(existsSync(second), true)
  assert.equal(existsSync(other), true)
  assert.equal(
    source.prepare('SELECT count(*) FROM AuthSession').pluck().get(),
    1
  )
  const target = path.join(directory, 'restored', 'pdt.sqlite')
  const restored = await verifyOrRestore(latest, target)
  assert.equal(restored.counts.User, 1)
  assert.equal(readText(target, reference), '知识库快照正文')
  assert.equal(readFileSync(target).includes('知识库快照正文'), false)
  assert.equal(restored.counts.AuthSession, 0)
  assert.equal(readFileSync(target).includes('secret-cipher'), false)
  await assert.rejects(verifyOrRestore(latest, target), /EEXIST/)
  appendFileSync(latest, 'damaged')
  await assert.rejects(verifyOrRestore(latest), /checksum/)
  await assert.rejects(
    backup(filename, path.join(directory, 'unmounted')),
    /ENOENT/
  )
  assert.equal(existsSync(second), true)
})

test('coalesces overlapping backups and retries a disconnected share', async (context) => {
  const dataRoot = makeRoot(context)
  let calls = 0
  writeFileSync(
    path.join(dataRoot, 'backup.json'),
    JSON.stringify({ directory: dataRoot })
  )
  const scheduler = createBackups({
    runtime: { dataRoot, node: process.execPath, runtimeRoot: process.cwd() },
    log: () => {},
    run: async () => {
      calls += 1
      if (calls === 1) throw new Error('offline')
      return { stdout: 'snapshot' }
    },
  })
  await Promise.all([scheduler.check(), scheduler.check()])
  assert.equal(calls, 1)
  await scheduler.check()
  await scheduler.check()
  assert.equal(calls, 2)
  await scheduler.stop()
})
