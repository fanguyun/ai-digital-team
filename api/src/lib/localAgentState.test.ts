import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'

import {
  findNativeLocalProjectById,
  formatSyntheticSessionRunId,
  loadAntigravityNativeState,
  loadCodexNativeState,
  loadDshNativeState,
  parseSyntheticSessionRunId,
} from './localAgentState'

describe('localAgentState', () => {
  const tempDirs: string[] = []
  const makeTmp = (prefix: string) => {
    const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
    tempDirs.push(dir)
    return dir
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()
      if (dir) rmSync(dir, { recursive: true, force: true })
    }
  })

  it('formats and parses synthetic session run IDs safely', () => {
    expect(formatSyntheticSessionRunId('codex', 'abc-123')).toBe(
      'codex-session:abc-123'
    )
    expect(
      formatSyntheticSessionRunId('deepseek-harness', 'session-xyz-789')
    ).toBe('dsh-session:xyz-789')
    expect(formatSyntheticSessionRunId('antigravity', 'conv-456')).toBe(
      'agy-session:conv-456'
    )

    expect(parseSyntheticSessionRunId('codex-session:abc-123')).toEqual({
      platform: 'codex',
      sessionId: 'abc-123',
    })
    expect(parseSyntheticSessionRunId('dsh-session:session-xyz-789')).toEqual({
      platform: 'deepseek-harness',
      sessionId: 'xyz-789',
    })
    expect(parseSyntheticSessionRunId('agy-session:conv-456')).toEqual({
      platform: 'antigravity',
      sessionId: 'conv-456',
    })
    expect(parseSyntheticSessionRunId('codex-session:../etc/passwd')).toBeNull()
    expect(parseSyntheticSessionRunId('regular-uuid-123')).toBeNull()
  })

  it('loads Codex native projects and threads from read-only state sqlite', () => {
    const dir = makeTmp('codex-state-')
    const dbPath = path.join(dir, 'state_5.sqlite')
    const db = new Database(dbPath)
    db.exec(`
      CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, position INTEGER NOT NULL);
      CREATE TABLE project_roots (project_id TEXT NOT NULL, position INTEGER NOT NULL, path TEXT NOT NULL);
      CREATE TABLE threads (
        id TEXT PRIMARY KEY,
        name TEXT,
        title TEXT,
        first_user_message TEXT,
        preview TEXT,
        cwd TEXT,
        source TEXT,
        archived INTEGER,
        tokens_used INTEGER,
        created_at INTEGER,
        created_at_ms INTEGER,
        updated_at INTEGER,
        updated_at_ms INTEGER,
        recency_at_ms INTEGER
      );
    `)
    db.prepare(
      'INSERT INTO projects (id, name, position) VALUES (?, ?, ?)'
    ).run('p-1', 'gitops', 0)
    db.prepare(
      'INSERT INTO projects (id, name, position) VALUES (?, ?, ?)'
    ).run('p-dup', 'gitops', 1)
    db.prepare(
      'INSERT INTO projects (id, name, position) VALUES (?, ?, ?)'
    ).run('p-2', 'account', 2)
    db.prepare(
      'INSERT INTO projects (id, name, position) VALUES (?, ?, ?)'
    ).run('p-empty', 'python-app', 3)
    db.prepare(
      'INSERT INTO project_roots (project_id, position, path) VALUES (?, ?, ?)'
    ).run('p-1', 0, '/Users/fan/gitops')
    db.prepare(
      'INSERT INTO project_roots (project_id, position, path) VALUES (?, ?, ?)'
    ).run('p-dup', 0, '/Users/fan/gitops')
    db.prepare(
      'INSERT INTO project_roots (project_id, position, path) VALUES (?, ?, ?)'
    ).run('p-2', 0, '/Users/fan/account')
    db.prepare(
      'INSERT INTO project_roots (project_id, position, path) VALUES (?, ?, ?)'
    ).run('p-empty', 0, '/Users/fan/python-app')

    const insertThread = db.prepare(
      `INSERT INTO threads (id, name, title, first_user_message, preview, cwd, source, archived, tokens_used, created_at, created_at_ms, updated_at, updated_at_ms, recency_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    const nowMs = Date.UTC(2026, 11, 29, 2, 0, 0)
    // Project thread
    insertThread.run(
      't-account',
      '修复登录态失效',
      '修复登录态失效',
      '请排查登录态失效',
      '请排查登录态失效',
      '/Users/fan/account/packages/web',
      'vscode',
      0,
      12345,
      Math.floor(nowMs / 1000),
      nowMs,
      Math.floor(nowMs / 1000),
      nowMs,
      nowMs
    )
    // Standalone Codex scratch dir thread (like wo-x / qinz)
    insertThread.run(
      't-scratch',
      null,
      '独立提问',
      '独立提问',
      '独立提问',
      path.join(os.homedir(), 'Documents', 'Codex', '2026-11-19', 'wo-x'),
      'vscode',
      0,
      400,
      Math.floor(nowMs / 1000),
      nowMs - 1000,
      Math.floor(nowMs / 1000),
      nowMs - 1000,
      nowMs - 1000
    )
    // Archived thread (should be skipped)
    insertThread.run(
      't-arch',
      '已归档',
      '已归档',
      '已归档',
      '已归档',
      '/Users/fan/account',
      'vscode',
      1,
      100,
      Math.floor(nowMs / 1000),
      nowMs,
      Math.floor(nowMs / 1000),
      nowMs,
      nowMs
    )
    // Subagent thread (should be skipped)
    insertThread.run(
      't-sub',
      'Guardian review',
      'Guardian review',
      'Guardian review',
      'Guardian review',
      '/Users/fan/account',
      '{"subagent":{"other":"guardian"}}',
      0,
      100,
      Math.floor(nowMs / 1000),
      nowMs,
      Math.floor(nowMs / 1000),
      nowMs,
      nowMs
    )
    db.close()

    const state = loadCodexNativeState({ stateDbPath: dbPath })
    expect(state.projects.map((p) => p.name)).toEqual([
      'gitops',
      'account',
      'python-app',
    ])
    expect(state.threads).toHaveLength(2)
    expect(state.threads[0]).toMatchObject({
      sessionId: 't-account',
      projectPath: '/Users/fan/account',
      projectName: 'account',
      totalTokens: 12345,
    })
    expect(state.threads[1]).toMatchObject({
      sessionId: 't-scratch',
      projectPath: null,
      projectName: null,
    })
  })

  it('loads DSH native workspaces and projcache sessions while filtering archived and blank', () => {
    const dshHome = makeTmp('dsh-state-')
    const storagesDir = path.join(dshHome, 'storages')
    const cacheDir = path.join(storagesDir, 'session_projcache', 'sessions')
    mkdirSync(cacheDir, { recursive: true })

    writeFileSync(
      path.join(storagesDir, 'workspace.json'),
      JSON.stringify({
        global: {
          workspaceIds: ['ws-2', 'ws-1'],
          archivedSessionIds: ['session-arch-1'],
        },
        tables: {
          workspaces: {
            'ws-1': {
              title: 'AI-skills',
              defaultEnvironmentId: 'env-1',
              sessionIds: ['session-arch-1', 'session-blank-1'],
            },
            'ws-2': {
              title: 'Account',
              defaultEnvironmentId: 'env-2',
              sessionIds: ['session-active-1', 'session-older-order'],
            },
          },
          environments: {
            'env-1': {
              resources: [{ kind: 'dir', path: '/Users/fan/ai-skills' }],
            },
            'env-2': {
              resources: [{ kind: 'dir', path: '/Users/fan/account' }],
            },
          },
        },
      })
    )

    const nowMs = Date.UTC(2026, 11, 29, 2, 0, 0)
    writeFileSync(
      path.join(cacheDir, 'session-active-1.json'),
      JSON.stringify({
        record: {
          identity: { createdAt: nowMs - 60000, cwd: '/Users/fan/account' },
          rows: {
            title: { val: '梳理账号迁移' },
            sessionListMetadata: {
              val: { blank: false, lastPromptAt: nowMs },
            },
            turnBoundary: { val: { openTurnStartSeq: null, lastTurn: 3 } },
            tokenUsage: {
              val: {
                totals: {
                  uncachedInputTokens: 1000,
                  outputTokens: 200,
                  cacheReadTokens: 3000,
                },
              },
            },
          },
        },
      })
    )
    writeFileSync(
      path.join(cacheDir, 'session-older-order.json'),
      JSON.stringify({
        record: {
          identity: {
            createdAt: nowMs - 86400000,
            cwd: '/Users/fan/account',
          },
          rows: {
            title: { val: '较早创建无lastPromptAt' },
            sessionListMetadata: {
              val: { blank: false, lastPromptAt: null },
            },
          },
        },
      })
    )
    writeFileSync(
      path.join(cacheDir, 'session-blank-1.json'),
      JSON.stringify({
        record: {
          identity: { createdAt: nowMs, cwd: '/Users/fan/ai-skills' },
          rows: { sessionListMetadata: { val: { blank: true } } },
        },
      })
    )
    writeFileSync(
      path.join(cacheDir, 'session-11111111-2222-3333-4444-555555555555.json'),
      JSON.stringify({
        record: {
          identity: { createdAt: nowMs - 120000, cwd: '/tmp/scratch' },
          rows: {
            titleSnapshot: { val: { title: 'DSH 独立问答' } },
            sessionListMetadata: {
              val: { blank: false, lastPromptAt: nowMs - 10000 },
            },
          },
        },
      })
    )
    // Subagent file without session- prefix should be skipped
    writeFileSync(
      path.join(cacheDir, '09f31d55-b68f-4305-b56c-aca6d16ff1e8.json'),
      JSON.stringify({
        record: {
          identity: { createdAt: nowMs, cwd: '/Users/fan/account' },
          rows: { title: { val: 'teammate' } },
        },
      })
    )

    const state = loadDshNativeState({ dshHome })
    expect(state.projects.map((p) => p.name)).toEqual(['Account', 'AI-skills'])
    expect(state.threads).toHaveLength(3)
    expect(state.threads[0]).toMatchObject({
      sessionId: 'active-1',
      title: '梳理账号迁移',
      projectPath: '/Users/fan/account',
      projectName: 'Account',
      turnCount: 3,
      inputTokens: 1000,
      outputTokens: 200,
      cachedTokens: 3000,
      totalTokens: 4200,
      nativeOrder: 0,
    })
    // Missing lastPromptAt falls back to createdAt, NOT file mtime
    expect(state.threads[1]).toMatchObject({
      sessionId: 'older-order',
      title: '较早创建无lastPromptAt',
      updatedAt: new Date(nowMs - 86400000),
      nativeOrder: 1,
    })
    expect(state.threads[2]).toMatchObject({
      sessionId: '11111111-2222-3333-4444-555555555555',
      title: 'DSH 独立问答',
      projectPath: null,
      projectName: null,
    })
  })

  it('loads Antigravity native conversations from read-only summaries sqlite', () => {
    const dir = makeTmp('agy-state-')
    const dbPath = path.join(dir, 'conversation_summaries.db')
    const db = new Database(dbPath)
    db.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id TEXT PRIMARY KEY,
        title TEXT,
        preview TEXT,
        step_count INTEGER,
        last_modified_time TEXT,
        last_user_input_time TEXT,
        workspace_uris TEXT,
        status TEXT,
        project_id TEXT,
        non_top_level INTEGER,
        killed INTEGER
      );
    `)
    const insert = db.prepare(
      `INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    insert.run(
      'agy-1',
      '优化侧边栏',
      '正在优化侧边栏',
      12,
      '2026-12-29T03:00:00.000Z',
      '2026-12-29T02:50:00.000Z',
      JSON.stringify(['file:///Users/fan/ai-digital-team']),
      'CASCADE_RUN_STATUS_RUNNING',
      'proj-1',
      0,
      0
    )
    insert.run(
      'agy-2',
      '每日早报',
      '早报正文',
      4,
      '2026-12-29T02:00:00.000Z',
      '2026-12-29T02:00:00.000Z',
      '',
      'CASCADE_RUN_STATUS_IDLE',
      'outside-of-project',
      0,
      0
    )
    insert.run(
      'agy-sub',
      '子代理',
      '子代理',
      2,
      '2026-12-29T03:00:00.000Z',
      '2026-12-29T03:00:00.000Z',
      '',
      'CASCADE_RUN_STATUS_IDLE',
      'proj-1',
      1,
      0
    )
    insert.run(
      'agy-killed',
      '已终止',
      '已终止',
      1,
      '2026-12-29T03:00:00.000Z',
      '2026-12-29T03:00:00.000Z',
      '',
      'CASCADE_RUN_STATUS_IDLE',
      'proj-1',
      0,
      1
    )
    db.close()

    const state = loadAntigravityNativeState({ summariesDbPath: dbPath })
    expect(state.projects).toEqual([
      {
        platform: 'antigravity',
        name: 'ai-digital-team',
        rootPath: '/Users/fan/ai-digital-team',
        position: 0,
      },
    ])
    expect(state.threads).toHaveLength(2)
    expect(state.threads[0]).toMatchObject({
      sessionId: 'agy-1',
      status: 'RUNNING',
      projectPath: '/Users/fan/ai-digital-team',
      projectName: 'ai-digital-team',
      turnCount: 12,
    })
    expect(state.threads[1]).toMatchObject({
      sessionId: 'agy-2',
      status: 'COMPLETED',
      projectPath: null,
      projectName: null,
    })
  })

  it('resolves native local projects by ID with collision suffixes and registered fallback', () => {
    const now = new Date('2026-12-29T10:00:00.000Z')
    const nativeStates = {
      codex: {
        projects: [
          {
            platform: 'codex' as const,
            name: 'app',
            rootPath: '/Users/fan/work/app',
            position: 0,
          },
          {
            platform: 'codex' as const,
            name: 'app',
            rootPath: '/Users/fan/personal/app',
            position: 1,
          },
        ],
        threads: [],
      },
      dsh: { projects: [], threads: [] },
      antigravity: {
        projects: [],
        threads: [
          {
            platform: 'antigravity' as const,
            sessionId: 'agy-1',
            title: 'thread',
            summary: null,
            cwdPath: '/Users/fan/registered-repo',
            projectPath: '/Users/fan/registered-repo',
            projectName: 'registered-repo',
            status: 'COMPLETED' as const,
            startedAt: now,
            updatedAt: now,
            turnCount: 1,
            inputTokens: null,
            outputTokens: null,
            cachedTokens: null,
            totalTokens: null,
            nativeOrder: 0,
          },
        ],
      },
    }

    expect(
      findNativeLocalProjectById('local:app', [], nativeStates)
    ).toMatchObject({
      projectId: 'local:app',
      projectKey: 'app',
      rootPath: '/Users/fan/work/app',
      platforms: ['codex'],
    })
    expect(
      findNativeLocalProjectById('local:app-2', [], nativeStates)
    ).toMatchObject({
      projectId: 'local:app-2',
      rootPath: '/Users/fan/personal/app',
    })
    // Falls back to unfiltered list if already registered
    expect(
      findNativeLocalProjectById(
        'local:registered-repo',
        ['/Users/fan/registered-repo'],
        nativeStates
      )
    ).toMatchObject({
      projectId: 'local:registered-repo',
      rootPath: '/Users/fan/registered-repo',
      platforms: ['antigravity'],
    })
    expect(
      findNativeLocalProjectById('non-local-uuid', [], nativeStates)
    ).toBeNull()
  })
})
