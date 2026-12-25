#!/usr/bin/env node

import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaPg } from '@prisma/adapter-pg'

import { storeText, storeWorkflowJson } from '../api/db/sqlite-content.cjs'
import { resolveSqlitePath } from '../api/db/sqlite-path.cjs'

const models = [
  'user',
  'workspaceProject',
  'task',
  'taskRun',
  'authSession',
  'taskEvent',
  'taskArtifact',
  'taskImage',
  'remoteApp',
  'roleEvaluation',
  'ragKnowledgeConfig',
  'knowledgePublication',
  'taskTemplate',
  'taskWorkflow',
  'workflowStep',
  'workflowAttempt',
  'workflowTemplate',
  'opsPreset',
  'runbookRun',
  'calendarTodo',
  'calendarEventBinding',
  'scenario',
  'scenarioMessage',
]
const arrays = new Set([
  'agentSlugs',
  'notebooks',
  'pathPrefixes',
  'skills',
  'symlinkPaths',
])
const nullableJson = new Set([
  'baselineFiles',
  'baselineDiff',
  'diffStat',
  'dispatchContext',
  'evidence',
  'pendingDispatch',
  'output',
])

const copyRow = (model, row, prisma, filename) => {
  const copy = { ...row }
  if (model === 'knowledgePublication')
    copy.markdown = storeText(filename, row.markdown)
  if (model === 'workflowAttempt') {
    copy.input = storeWorkflowJson(filename, row.input)
    copy.output = storeWorkflowJson(filename, row.output)
  }
  for (const [field, value] of Object.entries(copy)) {
    if (arrays.has(field)) copy[field] = value ?? []
    if (nullableJson.has(field) && value === null) copy[field] = prisma.DbNull
    if ((field === 'input' || field === 'definition') && value === null)
      copy[field] = prisma.JsonNull
  }
  if (model === 'ragKnowledgeConfig' && copy.tokenCipher) {
    copy.enabled = false
    copy.tokenCipher = null
    copy.tokenHint = null
  }
  return copy
}

export const importRows = async (source, destination, prisma, filename) => {
  const expected = {}
  for (const model of models) {
    if (await destination[model].count())
      throw new Error('SQLite destination is not empty: ' + model)
    expected[model] = await source[model].count()
    let cursor
    for (;;) {
      const rows = await source[model].findMany({
        take: 250,
        orderBy: { id: 'asc' },
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      })
      if (!rows.length) break
      await destination[model].createMany({
        data: rows.map((row) => copyRow(model, row, prisma, filename)),
      })
      cursor = rows.at(-1).id
    }
    if ((await destination[model].count()) !== expected[model]) {
      throw new Error('SQLite row count mismatch: ' + model)
    }
  }
  const invalid = await destination.$queryRaw`PRAGMA foreign_key_check`
  if (invalid.length) throw new Error('SQLite foreign key check failed')
  const gaps = await destination.$queryRaw`
    SELECT "taskRunId" FROM "TaskEvent" GROUP BY "taskRunId"
    HAVING MIN("sequence") <> 1 OR MAX("sequence") <> COUNT(*) LIMIT 1
  `
  if (gaps.length)
    throw new Error(
      'TaskEvent sequence is not continuous for ' + gaps[0].taskRunId
    )
  return expected
}

const main = async () => {
  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl)
    throw new Error('DATABASE_URL is required for PostgreSQL import')
  const filename = resolveSqlitePath(process.env)
  const migrations = new URL(
    '../api/dist/lib/sqliteMigrations.js',
    import.meta.url
  )
  if (!existsSync(migrations)) throw new Error('Build the API first')
  const { ensureSqliteSchema } = await import(migrations)
  const { PrismaClient: PostgresClient } =
    await import('../api/db/generated/prisma/client.mts')
  const { PrismaClient: SqliteClient, Prisma } =
    await import('../api/db/generated/prisma-sqlite/client.mts')
  ensureSqliteSchema(filename)
  const source = new PostgresClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  })
  const destination = new SqliteClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
  const timeout = 15 * 60 * 1000
  try {
    const counts = await source.$transaction(
      async (snapshot) => {
        await snapshot.$executeRaw`SET TRANSACTION READ ONLY`
        return destination.$transaction(
          (target) => importRows(snapshot, target, Prisma, filename),
          { timeout }
        )
      },
      { isolationLevel: 'RepeatableRead', timeout }
    )
    console.log(
      JSON.stringify(
        { imported: counts, foreignKeys: 'ok', eventSequences: 'ok' },
        null,
        2
      )
    )
  } finally {
    await Promise.all([destination.$disconnect(), source.$disconnect()])
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main()
