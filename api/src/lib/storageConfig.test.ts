import {
  resolveSqliteUrl,
  resolveStorageConfig,
  sqlitePathFromUrl,
} from './storageConfig'

describe('storage configuration', () => {
  it('derives the application database from PDT_DATA_DIR', () => {
    expect(
      resolveStorageConfig({ PDT_STORAGE: 'sqlite', PDT_DATA_DIR: '/app/data' })
    ).toEqual({
      provider: 'sqlite',
      url: 'file:/app/data/pdt.sqlite',
      path: '/app/data/pdt.sqlite',
    })
  })

  it('keeps PostgreSQL as the default when DATABASE_URL is configured', () => {
    expect(
      resolveStorageConfig({ DATABASE_URL: 'postgresql://localhost/pdt' })
    ).toEqual({
      provider: 'postgresql',
      url: 'postgresql://localhost/pdt',
    })
  })

  it('supports an explicit SQLite URL and decodes its path', () => {
    expect(
      resolveSqliteUrl({ PDT_SQLITE_URL: 'file:/app/data/my%20db.sqlite' })
    ).toBe('file:/app/data/my db.sqlite')
    expect(sqlitePathFromUrl('file:/app/data/my%20db.sqlite')).toBe(
      '/app/data/my db.sqlite'
    )
  })

  it('normalizes file URLs with a triple slash and preserves spaces', () => {
    expect(
      resolveSqliteUrl({ PDT_SQLITE_URL: 'file:///app/data/my db.sqlite' })
    ).toBe('file:/app/data/my db.sqlite')
    expect(sqlitePathFromUrl('file:///app/data/my db.sqlite')).toBe(
      '/app/data/my db.sqlite'
    )
  })

  it('decodes only file URLs, exactly once', () => {
    for (const input of ['file:///app/100%25%2520/db', '/app/100%%20/db']) {
      expect(resolveStorageConfig({ PDT_SQLITE_URL: input })).toEqual({
        provider: 'sqlite',
        path: '/app/100%%20/db',
        url: 'file:/app/100%%20/db',
      })
    }
  })
})
