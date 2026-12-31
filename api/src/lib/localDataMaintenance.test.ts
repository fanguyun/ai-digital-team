import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

jest.mock('src/lib/db', () => ({
  db: {
    scenarioMessage: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}))

import { db } from 'src/lib/db'

import {
  cleanupLegacySyncedMessages,
  inspectLocalDataMaintenance,
  isLegacySyncedJunkMessage,
  resolveSqliteDbPath,
} from './localDataMaintenance'

describe('localDataMaintenance', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('resolves SQLite file paths and returns null for non-SQLite URLs', () => {
    expect(resolveSqliteDbPath('file:/tmp/pdt.sqlite')).toBe('/tmp/pdt.sqlite')
    expect(resolveSqliteDbPath('postgresql://localhost:5432/db')).toBeNull()
    expect(resolveSqliteDbPath('')).toBeNull()
  })

  it('only flags synced:* injected/reminder/meta messages as legacy junk', () => {
    expect(
      isLegacySyncedJunkMessage({
        role: 'user',
        content:
          '<system-reminder>\nInstructions from: ~/.dsh/AGENTS.md\n</system-reminder>',
        metaJson: JSON.stringify({ source: 'synced:deepseek-harness' }),
      })
    ).toBe(true)
    expect(
      isLegacySyncedJunkMessage({
        role: 'user',
        content: '<system-reminder>\nTruncated instructions...',
        metaJson: JSON.stringify({ source: 'synced:deepseek-harness' }),
      })
    ).toBe(true)
    expect(
      isLegacySyncedJunkMessage({
        role: 'user',
        content: '<system-reminder>\nManual user message',
        metaJson: JSON.stringify({ tool: 'deepseek-harness' }),
      })
    ).toBe(false)
    expect(
      isLegacySyncedJunkMessage({
        role: 'user',
        content: '这是正常的同步提问',
        metaJson: JSON.stringify({ source: 'synced:codex' }),
      })
    ).toBe(false)
  })

  it('inspects DB size/backups and creates a .bak backup before deleting junk IDs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdt-maint-test-'))
    const dbFile = path.join(dir, 'pdt.sqlite')
    fs.writeFileSync(dbFile, 'sqlite-dummy-bytes', 'utf8')
    fs.writeFileSync(`${dbFile}.old.bak`, 'bak', 'utf8')

    try {
      const sampleRows = [
        {
          id: 'junk-1',
          role: 'user',
          content: '<system-reminder>\nAGENTS.md...',
          metaJson: JSON.stringify({ source: 'synced:deepseek-harness' }),
        },
        {
          id: 'keep-1',
          role: 'assistant',
          content: '正常回答',
          metaJson: JSON.stringify({ source: 'synced:deepseek-harness' }),
        },
      ]
      ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue(sampleRows)
      ;(db.scenarioMessage.deleteMany as jest.Mock).mockResolvedValue({
        count: 1,
      })

      const info = await inspectLocalDataMaintenance({
        databaseUrl: `file:${dbFile}`,
      })
      expect(info.dbPath).toBe(dbFile)
      expect(info.dbSizeBytes).toBeGreaterThan(0)
      expect(info.backupCount).toBe(1)
      expect(info.totalScenarioMessages).toBe(2)
      expect(info.legacySyncedJunkCount).toBe(1)
      expect(info.ticker).toHaveProperty('status')

      const cleaned = await cleanupLegacySyncedMessages({
        databaseUrl: `file:${dbFile}`,
      })
      expect(cleaned.deletedCount).toBe(1)
      expect(cleaned.backupPath).toBeTruthy()
      expect(fs.existsSync(cleaned.backupPath!)).toBe(true)
      expect(db.scenarioMessage.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['junk-1'] } },
      })
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
