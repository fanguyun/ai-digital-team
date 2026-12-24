import { resolveSqlitePath } from '../../db/sqlite-path.cjs'

export { sqlitePathFromUrl } from '../../db/sqlite-path.cjs'

export type StorageConfig =
  | { provider: 'postgresql'; url: string }
  | { provider: 'sqlite'; url: string; path: string }

export const resolveSqliteUrl = (env: NodeJS.ProcessEnv = process.env) =>
  'file:' + resolveSqlitePath(env)

export const resolveStorageConfig = (
  env: NodeJS.ProcessEnv = process.env
): StorageConfig => {
  const provider = env.PDT_STORAGE?.trim().toLowerCase()
  if (provider === 'sqlite' || (!provider && env.PDT_SQLITE_URL?.trim())) {
    const databasePath = resolveSqlitePath(env)
    return {
      provider: 'sqlite',
      url: 'file:' + databasePath,
      path: databasePath,
    }
  }

  const databaseUrl = env.DATABASE_URL?.trim()
  if (
    provider === 'postgres' ||
    provider === 'postgresql' ||
    (!provider && databaseUrl)
  ) {
    if (!databaseUrl) {
      throw new Error(
        'DATABASE_URL is required when PostgreSQL storage is enabled'
      )
    }
    return { provider: 'postgresql', url: databaseUrl }
  }

  throw new Error(
    'Configure DATABASE_URL for PostgreSQL or PDT_STORAGE=sqlite with PDT_DATA_DIR'
  )
}
