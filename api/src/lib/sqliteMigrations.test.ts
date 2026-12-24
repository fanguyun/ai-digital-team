import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'

import { ensureSqliteSchema } from './sqliteMigrations'

describe('SQLite migrations', () => {
  it('creates the schema with WAL and can be applied twice', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'pdt-sqlite-migration-'))
    const databasePath = path.join(root, 'pdt.sqlite')
    try {
      ensureSqliteSchema(databasePath)
      ensureSqliteSchema(databasePath)
      const database = new Database(databasePath, { readonly: true })
      try {
        expect(database.pragma('journal_mode', { simple: true })).toBe('wal')
        const tables = database
          .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('Task', 'TaskRun', 'TaskEvent', 'WorkflowTemplate', 'OpsPreset', 'RunbookRun', '_pdt_schema_migrations', '_pdt_mutation_locks') ORDER BY name"
          )
          .all() as Array<{ name: string }>
        expect(tables.map((row) => row.name)).toEqual([
          'OpsPreset',
          'RunbookRun',
          'Task',
          'TaskEvent',
          'TaskRun',
          'WorkflowTemplate',
          '_pdt_mutation_locks',
          '_pdt_schema_migrations',
        ])
      } finally {
        database.close()
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
