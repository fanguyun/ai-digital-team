import fs from 'node:fs'
import path from 'node:path'

import { db } from 'src/lib/db'
import { stripSystemReminders } from 'src/lib/roleEvaluationSessions'
import { isInjectedUserMessage } from 'src/lib/sessionTrace'
import { getTaskTickerHealth, type TaskTickerHealth } from 'src/lib/taskTicker'

const HARNESS_META_MESSAGE_RE = /^Time sampled while preparing turn/

export type LocalDataMaintenanceInfo = {
  dbPath: string | null
  dbSizeBytes: number
  backupCount: number
  totalScenarioMessages: number
  legacySyncedJunkCount: number
  ticker: TaskTickerHealth
}

export type CleanupLegacySyncedMessagesResult = {
  deletedCount: number
  backupPath: string | null
  message: string
}

export const resolveSqliteDbPath = (
  databaseUrl = process.env.DATABASE_URL || ''
): string | null => {
  const raw = String(databaseUrl).trim()
  if (!raw.startsWith('file:')) return null
  const withoutScheme = raw.slice('file:'.length).split('?')[0]
  if (!withoutScheme) return null
  return path.isAbsolute(withoutScheme)
    ? withoutScheme
    : path.resolve(process.cwd(), withoutScheme)
}

export const isLegacySyncedJunkMessage = (msg: {
  role: string
  content: string
  metaJson: string | null
}): boolean => {
  if (!msg.metaJson) return false
  let source = ''
  try {
    const parsed = JSON.parse(msg.metaJson) as { source?: unknown }
    source = typeof parsed?.source === 'string' ? parsed.source : ''
  } catch {
    return false
  }
  if (!source.startsWith('synced:')) return false

  const trimmed = String(msg.content || '').trim()
  if (!trimmed) return true
  const cleaned = msg.role === 'user' ? stripSystemReminders(trimmed) : trimmed
  if (!cleaned) return true
  return (
    isInjectedUserMessage(msg.role, cleaned) ||
    HARNESS_META_MESSAGE_RE.test(cleaned)
  )
}

const readDbFileStats = (dbPath: string | null) => {
  if (!dbPath || !fs.existsSync(dbPath)) {
    return { dbSizeBytes: 0, backupCount: 0 }
  }
  let dbSizeBytes = 0
  try {
    dbSizeBytes = fs.statSync(dbPath).size
  } catch {
    dbSizeBytes = 0
  }
  let backupCount = 0
  try {
    const dir = path.dirname(dbPath)
    const base = path.basename(dbPath)
    backupCount = fs
      .readdirSync(dir)
      .filter((name) => name.startsWith(base) && name.endsWith('.bak')).length
  } catch {
    backupCount = 0
  }
  return { dbSizeBytes, backupCount }
}

export const inspectLocalDataMaintenance = async (options?: {
  databaseUrl?: string
}): Promise<LocalDataMaintenanceInfo> => {
  const dbPath = resolveSqliteDbPath(options?.databaseUrl)
  const { dbSizeBytes, backupCount } = readDbFileStats(dbPath)

  const messages =
    (await db.scenarioMessage?.findMany?.({
      select: { id: true, role: true, content: true, metaJson: true },
    })) ?? []

  let legacySyncedJunkCount = 0
  for (const msg of messages) {
    if (isLegacySyncedJunkMessage(msg)) {
      legacySyncedJunkCount += 1
    }
  }

  return {
    dbPath,
    dbSizeBytes,
    backupCount,
    totalScenarioMessages: messages.length,
    legacySyncedJunkCount,
    ticker: getTaskTickerHealth(),
  }
}

export const cleanupLegacySyncedMessages = async (options?: {
  databaseUrl?: string
}): Promise<CleanupLegacySyncedMessagesResult> => {
  const messages =
    (await db.scenarioMessage?.findMany?.({
      select: { id: true, role: true, content: true, metaJson: true },
    })) ?? []
  const junkIds = messages
    .filter((msg) => isLegacySyncedJunkMessage(msg))
    .map((msg) => msg.id)

  if (junkIds.length === 0) {
    return {
      deletedCount: 0,
      backupPath: null,
      message: '未发现需要清理的历史同步脏消息',
    }
  }

  const dbPath = resolveSqliteDbPath(options?.databaseUrl)
  let backupPath: string | null = null
  if (dbPath && fs.existsSync(dbPath)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    backupPath = `${dbPath}.maintenance-${stamp}.bak`
    fs.copyFileSync(dbPath, backupPath)
  }

  const result = await db.scenarioMessage.deleteMany({
    where: { id: { in: junkIds } },
  })
  const deletedCount = result?.count ?? junkIds.length

  return {
    deletedCount,
    backupPath,
    message: backupPath
      ? `已清理 ${deletedCount} 条历史同步脏消息，原库已备份至 ${path.basename(backupPath)}`
      : `已清理 ${deletedCount} 条历史同步脏消息`,
  }
}
