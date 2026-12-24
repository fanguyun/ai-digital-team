import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import Database from 'better-sqlite3'

const resolveMigrationRoot = () => {
  const candidates = [
    path.resolve(__dirname, '../../db/migrations-sqlite'),
    path.resolve(process.cwd(), 'api/db/migrations-sqlite'),
    path.resolve(process.cwd(), 'db/migrations-sqlite'),
  ]
  const root = candidates.find((candidate) => existsSync(candidate))
  if (!root) throw new Error('SQLite migrations directory was not found')
  return root
}

const migrationDirectories = () =>
  readdirSync(resolveMigrationRoot(), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

export const ensureSqliteSchema = (databasePath: string) => {
  mkdirSync(path.dirname(databasePath), { recursive: true, mode: 0o700 })

  const database = new Database(databasePath)
  try {
    database.pragma('journal_mode = WAL')
    database.pragma('foreign_keys = ON')
    database.pragma('busy_timeout = 5000')
    database.exec(
      'CREATE TABLE IF NOT EXISTS "_pdt_schema_migrations" (' +
        '"name" TEXT NOT NULL PRIMARY KEY, ' +
        '"appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP' +
        ')'
    )
    database.exec(
      'CREATE TABLE IF NOT EXISTS "_pdt_mutation_locks" (' +
        '"key" TEXT NOT NULL PRIMARY KEY, ' +
        '"touchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP' +
        ')'
    )

    const migrationsRoot = resolveMigrationRoot()
    const applied = new Set(
      database
        .prepare('SELECT "name" FROM "_pdt_schema_migrations"')
        .all()
        .map((row: { name: string }) => row.name)
    )
    for (const name of migrationDirectories()) {
      if (applied.has(name)) continue

      const migrationPath = path.join(migrationsRoot, name, 'migration.sql')
      const migration = readFileSync(migrationPath, 'utf8')
      database.transaction(() => {
        database.exec(migration)
        database
          .prepare('INSERT INTO "_pdt_schema_migrations" ("name") VALUES (?)')
          .run(name)
      })()
    }
  } finally {
    database.close()
  }
}
