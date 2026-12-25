'use strict'

const assert = require('node:assert/strict')
const { mkdtempSync, readdirSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const test = require('node:test')

const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3')
const Database = require('better-sqlite3')

test('rolls back event gaps and imports all tables into an empty SQLite database', async (context) => {
  const { importRows } =
    await import('../scripts/import-postgres-to-sqlite.mjs')
  const { PrismaClient, Prisma } =
    await import('../api/db/generated/prisma-sqlite/client.mts')
  const directory = mkdtempSync(path.join(tmpdir(), 'pdt-import-'))
  const filename = path.join(directory, 'pdt.sqlite')
  const database = new Database(filename)
  const migrationsRoot = path.resolve('api/db/migrations-sqlite')
  const migrationDirs = readdirSync(migrationsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  for (const dir of migrationDirs) {
    database.exec(
      readFileSync(path.join(migrationsRoot, dir, 'migration.sql'), 'utf8')
    )
  }
  database.close()
  const target = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
  context.after(async () => {
    await target.$disconnect()
    rmSync(directory, { recursive: true, force: true })
  })
  const rows = {
    taskRun: [
      {
        id: 'run',
        title: 'example',
        platform: 'codex',
        primaryAgent: 'main-agent',
        baselineDiff: null,
      },
    ],
    taskEvent: [
      {
        id: 'event',
        taskRunId: 'run',
        sequence: 2,
        eventType: 'created',
        stage: 'INTAKE',
        agent: 'main-agent',
        summary: 'example',
        skills: ['one', 'two'],
        idempotencyKey: 'create',
      },
    ],
    ragKnowledgeConfig: [
      {
        id: 'default',
        baseUrl: '',
        enabled: true,
        tokenCipher: 'old',
        agentSlugs: ['main-agent'],
      },
    ],
  }
  const schema = readFileSync(path.resolve('api/db/schema.prisma'), 'utf8')
  const names = [...schema.matchAll(/^model ([a-zA-Z]+)/gm)]
  const source = Object.fromEntries(
    names.map(([, name]) => {
      const model = name[0].toLowerCase() + name.slice(1)
      const records = rows[model] || []
      return [
        model,
        {
          count: async () => records.length,
          findMany: async ({ cursor }) => (cursor ? [] : records),
        },
      ]
    })
  )
  const copy = () =>
    target.$transaction((transaction) =>
      importRows(source, transaction, Prisma)
    )
  await assert.rejects(copy(), /not continuous/)
  assert.equal(await target.taskRun.count(), 0)
  rows.taskEvent[0].sequence = 1
  const counts = await copy()
  assert.equal(Object.keys(counts).length, Object.keys(source).length)
  assert.deepEqual((await target.taskEvent.findFirst()).skills, ['one', 'two'])
  assert.equal((await target.ragKnowledgeConfig.findFirst()).tokenCipher, null)
  await assert.rejects(copy(), /not empty/)
  assert.equal(await target.taskEvent.count(), 1)
})
