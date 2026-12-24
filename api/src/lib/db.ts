// See https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/constructor
// for options.

import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from 'api/db/generated/prisma/client.mts'
import { PrismaClient as SqlitePrismaClient } from 'api/db/generated/prisma-sqlite/client.mts'

import { emitLogLevels, handlePrismaLogging } from '@cedarjs/api/logger'

import { logger } from './logger.js'
import { ensureSqliteSchema } from './sqliteMigrations.js'
import { resolveStorageConfig } from './storageConfig.js'

export * from 'api/db/generated/prisma/client.mts'

type Queryable = {
  $queryRaw: <T = unknown>(
    query: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<T>
}

const storage = resolveStorageConfig()
const logLevels = emitLogLevels(['info', 'warn', 'error'])
const prismaClient: InstanceType<typeof PrismaClient> =
  storage.provider === 'sqlite'
    ? (() => {
        ensureSqliteSchema(storage.path)
        const adapter = new PrismaBetterSqlite3({ url: storage.url })
        return new SqlitePrismaClient({
          log: logLevels,
          adapter,
        }) as unknown as InstanceType<typeof PrismaClient>
      })()
    : new PrismaClient({
        log: logLevels,
        adapter: new PrismaPg({ connectionString: storage.url }),
      })

handlePrismaLogging({
  db: prismaClient,
  logger,
  logLevels: ['info', 'warn', 'error'],
})

/**
 * Global Prisma client extensions should be added here, as $extend
 * returns a new instance.
 * export const db = prismaClient.$extend(...)
 * Add any .$on hooks before using $extend
 */
export const db = prismaClient

export const storageProvider = storage.provider
export const sqliteFile =
  storage.provider === 'sqlite' ? storage.path : undefined

export const lockTaskRun = async (
  transaction: Queryable,
  taskRunId: string
) => {
  if (storage.provider === 'sqlite') {
    await transaction.$queryRaw`UPDATE "TaskRun" SET "version" = "version" WHERE "id" = ${taskRunId}`
    return
  }

  await transaction.$queryRaw`SELECT "id" FROM "TaskRun" WHERE "id" = ${taskRunId}::uuid FOR UPDATE`
}

export const lockTaskRuns = async (
  transaction: Queryable,
  taskRunIds: string[]
) => {
  for (const taskRunId of [...new Set(taskRunIds)].sort()) {
    await lockTaskRun(transaction, taskRunId)
  }
}

export const acquireMutationLock = async (
  transaction: Queryable,
  lockKey: string
) => {
  if (storage.provider === 'sqlite') {
    await transaction.$queryRaw`INSERT INTO "_pdt_mutation_locks" ("key") VALUES (${lockKey}) ON CONFLICT ("key") DO UPDATE SET "touchedAt" = CURRENT_TIMESTAMP`
    return
  }

  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))::text`
}
