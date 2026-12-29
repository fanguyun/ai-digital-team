jest.mock('src/lib/db', () => ({
  storageProvider: 'sqlite',
  db: {
    taskRun: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    workspaceProject: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    taskEvent: {
      findMany: jest.fn(),
    },
    scenarioMessage: {
      findMany: jest.fn(),
    },
    taskArtifact: {
      findMany: jest.fn(),
    },
  },
}))

jest.mock('src/lib/deepseekSessionSync', () => ({
  syncDeepSeekSessions: jest.fn().mockResolvedValue(undefined),
  buildLocalProjectIdentity: jest.fn((cwdPath?: string, cwdName?: string) => {
    const raw = (cwdPath ? cwdPath.split('/').pop() : cwdName)?.trim()
    if (!raw) return null
    return {
      projectKey: `local:${raw.toLowerCase()}`,
      projectName: raw,
    }
  }),
}))

jest.mock('src/lib/localKnowledge', () => ({
  listLocalKnowledgeNotes: jest.fn(() => [
    {
      id: 'kb-1',
      path: 'vault://knowledge/flock-app/login.md',
      title: '登录超时排查手册',
      projectKey: 'flock-app',
      tags: ['登录'],
      excerpt: '超时阈值为 10s',
      content: '超时阈值为 10s，排查连接池。',
      sourceType: 'scenario-reply',
      sourceRef: 'scenario:main-chat',
      createdAt: '2026-12-26T00:00:00Z',
    },
  ]),
}))

jest.mock('src/lib/artifactVault', () => ({
  isVaultPath: jest.fn((p: string) => p.startsWith('vault://')),
  resolveVaultFile: jest.fn((p: string) => p),
  readVaultOrRepoText: jest.fn(() => '# 健康简报\n所有服务正常'),
}))

jest.mock('src/lib/roleEvaluationDispatch', () => ({
  resolveRepoRoot: () => '/repo',
  readTeamAgent: jest.fn(() => null),
}))

import { UserInputError } from '@cedarjs/graphql-server'

import { readVaultOrRepoText } from 'src/lib/artifactVault'
import { db } from 'src/lib/db'
import * as localAgentState from 'src/lib/localAgentState'

import {
  TaskRun,
  taskRun,
  taskRunEvidenceContent,
  taskRuns,
  teamWeeklyReport,
  workspaceSearch,
} from './taskRuns'

type MockRun = {
  id: string
  taskId: string | null
  title: string
  platform: string
  externalReference: string | null
  primaryAgent: string
  projectKey: string | null
  projectName: string | null
  task?: { projectId: string | null } | null
  status: string
  currentStage: string
  startedAt: Date
  updatedAt: Date
  inputTokens: number | null
  outputTokens: number | null
}

const makeRun = (overrides: Partial<MockRun> & { id: string }): MockRun => ({
  taskId: null,
  title: `Run ${overrides.id}`,
  platform: 'codex',
  externalReference: null,
  primaryAgent: 'main-agent',
  projectKey: 'digital-team',
  projectName: '个人数字团队',
  task: null,
  status: 'COMPLETED',
  currentStage: 'DELIVERY',
  startedAt: new Date('2026-12-25T10:00:00Z'),
  updatedAt: new Date('2026-12-25T10:05:00Z'),
  inputTokens: 100,
  outputTokens: 50,
  ...overrides,
})

describe('taskRuns groupByThread server pagination', () => {
  const sampleRuns: MockRun[] = [
    // Thread A (task:t1): 3 turns, latest RUNNING, totalTokens = (100+50) + (200+100) + (300+50) = 800
    makeRun({
      id: 'a3',
      taskId: 't1',
      status: 'RUNNING',
      startedAt: new Date('2026-12-25T10:30:00Z'),
      updatedAt: new Date('2026-12-25T10:35:00Z'),
      inputTokens: 300,
      outputTokens: 50,
    }),
    makeRun({
      id: 'a2',
      taskId: 't1',
      status: 'COMPLETED',
      startedAt: new Date('2026-12-25T10:20:00Z'),
      updatedAt: new Date('2026-12-25T10:25:00Z'),
      inputTokens: 200,
      outputTokens: 100,
    }),
    makeRun({
      id: 'a1',
      taskId: 't1',
      status: 'COMPLETED',
      startedAt: new Date('2026-12-25T10:10:00Z'),
      updatedAt: new Date('2026-12-25T10:15:00Z'),
      inputTokens: 100,
      outputTokens: 50,
    }),
    // Thread B (codex-task:sess-b): 2 turns, older turn FAILED (higher priority than COMPLETED!)
    makeRun({
      id: 'b2',
      platform: 'codex',
      externalReference: 'codex-task:sess-b:2',
      status: 'COMPLETED',
      startedAt: new Date('2026-12-25T09:50:00Z'),
      updatedAt: new Date('2026-12-25T09:55:00Z'),
      inputTokens: 400,
      outputTokens: 100,
    }),
    makeRun({
      id: 'b1',
      platform: 'codex',
      externalReference: 'codex-task:sess-b:1',
      status: 'FAILED',
      startedAt: new Date('2026-12-25T09:40:00Z'),
      updatedAt: new Date('2026-12-25T09:45:00Z'),
      inputTokens: 50,
      outputTokens: 25,
    }),
    // Thread C (task:t3 via externalReference): 1 turn, COMPLETED
    makeRun({
      id: 'c1',
      platform: 'antigravity',
      externalReference: 'task:abc:sess-c',
      projectKey: null,
      projectName: 'Flock 客户端',
      status: 'COMPLETED',
      startedAt: new Date('2026-12-25T09:00:00Z'),
      updatedAt: new Date('2026-12-25T09:05:00Z'),
      inputTokens: 10,
      outputTokens: 20,
    }),
  ]

  beforeEach(() => {
    jest.clearAllMocks()
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([
      { id: 'proj-1', key: 'digital-team', name: '个人数字团队' },
      { id: 'proj-2', key: 'flock-app', name: 'Flock 客户端' },
    ])
    ;(db.taskRun.findMany as jest.Mock).mockImplementation(
      async (args: {
        select?: unknown
        where?: { id?: { in?: string[] } }
      }) => {
        if (args.select) {
          return sampleRuns
        }
        const ids = args.where?.id?.in ?? []
        return sampleRuns.filter((row) => ids.includes(row.id))
      }
    )
  })

  it('aggregates threads, computes thread-level statusCounts, and paginates full pages', async () => {
    const page1 = await taskRuns({
      groupByThread: true,
      first: 2,
      skip: 0,
    })

    expect(page1.totalCount).toBe(3)
    expect(page1.pageInfo.hasNextPage).toBe(true)
    expect(page1.edges).toHaveLength(2)
    expect(page1.edges.map((e) => e.node.id)).toEqual(['a3', 'b1'])
    expect(page1.edges[0].node.threadTurnCount).toBe(3)
    expect(page1.edges[0].node.threadTotalTokens).toBe(800)
    expect(page1.edges[1].node.threadTurnCount).toBe(2)
    expect(page1.edges[1].node.threadTotalTokens).toBe(575)

    const statusLookup = Object.fromEntries(
      page1.statusCounts.map((s) => [s.status, s.count])
    )
    expect(statusLookup.RUNNING).toBe(1)
    expect(statusLookup.FAILED).toBe(1)
    expect(statusLookup.COMPLETED).toBe(1)

    // Field resolvers pass through attached thread stats
    expect(
      TaskRun.threadTurnCount(undefined, { root: page1.edges[0].node })
    ).toBe(3)
    expect(
      TaskRun.threadTotalTokens(undefined, { root: page1.edges[0].node })
    ).toBe(800)

    const page2 = await taskRuns({
      groupByThread: true,
      first: 2,
      skip: 2,
    })

    expect(page2.totalCount).toBe(3)
    expect(page2.pageInfo.hasNextPage).toBe(false)
    expect(page2.edges).toHaveLength(1)
    expect(page2.edges[0].node.id).toBe('c1')
    expect(page2.edges[0].node.threadTurnCount).toBe(1)
    expect(page2.edges[0].node.threadTotalTokens).toBe(30)
  })

  it('filters by representative status while preserving global thread statusCounts', async () => {
    const failedOnly = await taskRuns({
      groupByThread: true,
      filter: { statuses: ['FAILED'] },
      first: 20,
      skip: 0,
    })

    expect(failedOnly.totalCount).toBe(1)
    expect(failedOnly.edges.map((e) => e.node.id)).toEqual(['b1'])
    const statusLookup = Object.fromEntries(
      failedOnly.statusCounts.map((s) => [s.status, s.count])
    )
    expect(statusLookup.RUNNING).toBe(1)
    expect(statusLookup.FAILED).toBe(1)
    expect(statusLookup.COMPLETED).toBe(1)
  })

  it('computes cross-facet platformCounts and projectCounts with runningCount and project mapping', async () => {
    const all = await taskRuns({
      groupByThread: true,
      first: 20,
      skip: 0,
    })

    expect(all.platformCounts).toEqual([
      { key: 'codex', count: 2, runningCount: 1 },
      { key: 'antigravity', count: 1, runningCount: 0 },
    ])
    expect(all.projectCounts).toEqual([
      { key: 'digital-team', label: '个人数字团队', count: 2, runningCount: 1 },
      { key: 'flock-app', label: 'Flock 客户端', count: 1, runningCount: 0 },
    ])

    const codexOnly = await taskRuns({
      groupByThread: true,
      filter: { platform: 'codex' },
      first: 20,
      skip: 0,
    })
    expect(codexOnly.totalCount).toBe(2)
    expect(codexOnly.platformCounts).toEqual([
      { key: 'codex', count: 2, runningCount: 1 },
      { key: 'antigravity', count: 1, runningCount: 0 },
    ])
    expect(codexOnly.projectCounts).toEqual([
      { key: 'digital-team', label: '个人数字团队', count: 2, runningCount: 1 },
    ])

    const flockOnly = await taskRuns({
      groupByThread: true,
      filter: { projectKey: 'flock-app' },
      first: 20,
      skip: 0,
    })
    expect(flockOnly.totalCount).toBe(1)
    expect(flockOnly.platformCounts).toEqual([
      { key: 'antigravity', count: 1, runningCount: 0 },
    ])
    expect(flockOnly.projectCounts).toEqual([
      { key: 'digital-team', label: '个人数字团队', count: 2, runningCount: 1 },
      { key: 'flock-app', label: 'Flock 客户端', count: 1, runningCount: 0 },
    ])
  })
})

describe('taskRunEvidenceContent', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(db.taskRun.findUnique as jest.Mock).mockResolvedValue({
      id: 'run-ev-1',
      projectKey: 'digital-team',
      projectName: '个人数字团队',
      task: null,
      events: [
        {
          evidence: { path: 'vault://reports/runbooks/health.md' },
        },
      ],
    })
    ;(db.workspaceProject.findFirst as jest.Mock).mockResolvedValue({
      repoPath: '/repo',
    })
  })

  it('reads recorded evidence paths via readVaultOrRepoText', async () => {
    const content = await taskRunEvidenceContent({
      runId: 'run-ev-1',
      path: 'vault://reports/runbooks/health.md',
    })
    expect(content).toContain('健康简报')
    expect(readVaultOrRepoText).toHaveBeenCalledWith(
      'vault://reports/runbooks/health.md',
      expect.objectContaining({ projectRoot: '/repo', repoRoot: '/repo' })
    )
  })

  it('rejects unrecorded evidence paths with UserInputError', async () => {
    await expect(
      taskRunEvidenceContent({
        runId: 'run-ev-1',
        path: 'vault://reports/other.md',
      })
    ).rejects.toThrow(UserInputError)
    expect(readVaultOrRepoText).not.toHaveBeenCalled()
  })
})

describe('workspaceSearch and teamWeeklyReport analytics', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns empty results for queries shorter than 2 characters', async () => {
    const res = await workspaceSearch({ query: 'a' })
    expect(res).toEqual({
      runs: [],
      messages: [],
      artifacts: [],
      knowledge: [],
    })
    expect(db.taskRun.findMany).not.toHaveBeenCalled()
  })

  it('deduplicates runs by thread and returns messages & artifacts', async () => {
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'r2',
        taskId: 't1',
        title: '登录超时排查',
        platform: 'codex',
        externalReference: null,
        status: 'COMPLETED',
        primaryAgent: 'main-agent',
        projectName: 'Flock 客户端',
        summary: '已定位超时',
        updatedAt: new Date('2026-12-26T00:00:00Z'),
      },
      {
        id: 'r1',
        taskId: 't1',
        title: '登录超时排查',
        platform: 'codex',
        externalReference: null,
        status: 'COMPLETED',
        primaryAgent: 'main-agent',
        projectName: 'Flock 客户端',
        summary: '首轮排查',
        updatedAt: new Date('2026-12-25T23:50:00Z'),
      },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'm1',
        threadKey: 'scenario:main-chat',
        role: 'assistant',
        content: '关于登录超时问题的完整排查结论如下：超时阈值为 10s。',
        createdAt: new Date('2026-12-26T00:00:00Z'),
      },
    ])
    ;(db.taskArtifact.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'art1',
        taskId: 't1',
        label: '登录超时报告',
        path: 'vault://reports/login-timeout.md',
        kind: 'report',
        createdAt: new Date('2026-12-26T00:00:00Z'),
      },
    ])

    const res = await workspaceSearch({ query: '登录超时', limit: 5 })
    expect(res.runs).toHaveLength(1)
    expect(res.runs[0].id).toBe('r2')
    expect(res.messages).toHaveLength(1)
    expect(res.messages[0].threadKey).toBe('scenario:main-chat')
    expect(res.artifacts).toHaveLength(1)
    expect(res.artifacts[0].taskId).toBe('t1')
    expect(res.knowledge).toHaveLength(1)
    expect(res.knowledge[0].title).toBe('登录超时排查手册')
  })

  it('computes byPlatform, byProject, and dailyTrend on teamWeeklyReport', async () => {
    const start = new Date('2026-12-20T00:00:00')
    const end = new Date('2026-12-23T00:00:00')
    const periodRows = [
      {
        id: 'w1',
        taskId: 'wt1',
        title: '任务一',
        platform: 'codex',
        externalReference: null,
        primaryAgent: 'main-agent',
        projectKey: 'flock-app',
        projectName: 'Flock 客户端',
        status: 'COMPLETED',
        currentStage: 'DELIVERY',
        startedAt: new Date('2026-12-20T10:00:00'),
        updatedAt: new Date('2026-12-20T11:00:00'),
        completedAt: new Date('2026-12-20T11:00:00'),
        inputTokens: 1000,
        outputTokens: 500,
        diffStat: null,
        events: [],
      },
      {
        id: 'w2',
        taskId: 'wt1',
        title: '任务一',
        platform: 'codex',
        externalReference: null,
        primaryAgent: 'main-agent',
        projectKey: 'flock-app',
        projectName: 'Flock 客户端',
        status: 'COMPLETED',
        currentStage: 'DELIVERY',
        startedAt: new Date('2026-12-21T10:00:00'),
        updatedAt: new Date('2026-12-21T11:00:00'),
        completedAt: new Date('2026-12-21T11:00:00'),
        inputTokens: 200,
        outputTokens: 300,
        diffStat: null,
        events: [],
      },
    ]

    ;(db.taskRun.groupBy as jest.Mock).mockResolvedValue([])
    ;(db.taskRun.count as jest.Mock).mockResolvedValue(2)
    ;(db.taskEvent.findMany as jest.Mock).mockResolvedValue([])
    ;(db.taskRun.findMany as jest.Mock)
      .mockResolvedValueOnce([]) // activeTasks in overview
      .mockResolvedValueOnce(periodRows) // periodTasks
      .mockResolvedValueOnce([]) // pendingTasks

    const report = await teamWeeklyReport({ range: { from: start, to: end } })
    expect(report.byPlatform).toEqual([
      {
        key: 'codex',
        label: 'codex',
        threadCount: 1,
        turnCount: 2,
        completedCount: 2,
        failedCount: 0,
        totalTokens: 2000,
        avgTurnsPerThread: 2,
      },
    ])
    expect(report.byProject[0]).toMatchObject({
      key: 'flock-app',
      label: 'Flock 客户端',
      threadCount: 1,
      turnCount: 2,
      totalTokens: 2000,
    })
    expect(report.dailyTrend).toHaveLength(3)
    expect(report.dailyTrend[0].totalTokens).toBe(1500)
    expect(report.dailyTrend[1].totalTokens).toBe(500)
    expect(report.dailyTrend[2].totalTokens).toBe(0)
  })

  it('returns read-only metadata and empty events for synthetic native session IDs', async () => {
    const spy = jest
      .spyOn(localAgentState, 'findNativeAgentSession')
      .mockReturnValueOnce({
        platform: 'codex',
        sessionId: 'cx-native-1',
        title: 'Codex 原生线程',
        summary: '正在排查',
        cwdPath: '/Users/fan/account',
        projectPath: '/Users/fan/account',
        projectName: 'account',
        status: 'COMPLETED',
        startedAt: new Date('2026-12-29T01:00:00.000Z'),
        updatedAt: new Date('2026-12-29T02:00:00.000Z'),
        turnCount: 3,
        inputTokens: null,
        outputTokens: null,
        cachedTokens: null,
        totalTokens: 9000,
      })

    try {
      const result = taskRun({ id: 'codex-session:cx-native-1' })
      expect(result).toMatchObject({
        id: 'codex-session:cx-native-1',
        platform: 'codex',
        externalReference: 'codex-task:cx-native-1',
        projectKey: 'account',
        projectName: 'account',
        threadTurnCount: 3,
        threadTotalTokens: 9000,
      })
      const events = await TaskRun.events(
        {},
        { root: { id: 'codex-session:cx-native-1' } }
      )
      expect(events).toEqual([])
      expect(db.taskRun.findUnique).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it('includes deduplicated native Codex/DSH/AGY threads in workspaceSearch', async () => {
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'db-run-1',
        taskId: null,
        title: '充值中心管理优化',
        platform: 'codex',
        externalReference: 'codex-task:cx-dup',
        status: 'COMPLETED',
        primaryAgent: 'main-agent',
        projectName: 'game-master-console',
        summary: '已同步',
        updatedAt: new Date('2026-12-29T02:00:00.000Z'),
      },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([])
    ;(db.taskArtifact.findMany as jest.Mock).mockResolvedValueOnce([])

    const spy = jest
      .spyOn(localAgentState, 'loadAllNativeAgentStates')
      .mockReturnValueOnce({
        codex: {
          projects: [],
          threads: [
            {
              platform: 'codex',
              sessionId: 'cx-dup',
              title: '充值中心管理优化',
              summary: '重复项应被跳过',
              cwdPath: '/Users/fan/game-master-console',
              projectPath: '/Users/fan/game-master-console',
              projectName: 'game-master-console',
              status: 'COMPLETED',
              startedAt: new Date('2026-12-29T01:00:00.000Z'),
              updatedAt: new Date('2026-12-29T02:00:00.000Z'),
              turnCount: 1,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: null,
            },
          ],
        },
        dsh: {
          projects: [],
          threads: [
            {
              platform: 'deepseek-harness',
              sessionId: 'dsh-search-1',
              title: '充值中心埋点核验',
              summary: '核验完毕',
              cwdPath: '/Users/fan/game-master-console',
              projectPath: '/Users/fan/game-master-console',
              projectName: 'game-master-console',
              status: 'COMPLETED',
              startedAt: new Date('2026-12-29T01:00:00.000Z'),
              updatedAt: new Date('2026-12-29T03:00:00.000Z'),
              turnCount: 2,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: null,
            },
          ],
        },
        antigravity: {
          projects: [],
          threads: [],
        },
      })

    try {
      const result = await workspaceSearch({ query: '充值中心', limit: 8 })
      expect(result.runs.map((r) => r.id)).toEqual([
        'dsh-session:dsh-search-1',
        'db-run-1',
      ])
    } finally {
      spy.mockRestore()
    }
  })

  it('surfaces local agent projects in taskRuns projectCounts and filters by local:* key', async () => {
    jest.clearAllMocks()
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'proj-dt',
        key: 'digital-team',
        name: '个人数字团队',
        repoPath: '/Users/fan/ai-digital-team',
      },
    ])
    const rows = [
      {
        id: 'r-local-1',
        title: '官网修复',
        platform: 'antigravity',
        externalReference: 'agy-task:agy-site-1',
        status: 'COMPLETED',
        projectKey: null,
        projectName: null,
        taskId: null,
        task: null,
        startedAt: new Date('2026-12-29T02:00:00.000Z'),
        updatedAt: new Date('2026-12-29T02:00:00.000Z'),
        inputTokens: 100,
        outputTokens: 50,
      },
    ]
    ;(db.taskRun.findMany as jest.Mock)
      .mockResolvedValueOnce(rows)
      .mockResolvedValueOnce(rows)

    const spy = jest
      .spyOn(localAgentState, 'loadAllNativeAgentStates')
      .mockReturnValueOnce({
        codex: { projects: [], threads: [] },
        dsh: { projects: [], threads: [] },
        antigravity: {
          projects: [],
          threads: [
            {
              platform: 'antigravity',
              sessionId: 'agy-site-1',
              title: '官网修复',
              summary: '已完成',
              cwdPath: '/Users/fan/game-official-website',
              projectPath: '/Users/fan/game-official-website',
              projectName: 'game-official-website',
              status: 'COMPLETED',
              startedAt: new Date('2026-12-29T01:00:00.000Z'),
              updatedAt: new Date('2026-12-29T02:00:00.000Z'),
              turnCount: 2,
              inputTokens: 100,
              outputTokens: 50,
              cachedTokens: 0,
              totalTokens: 150,
            },
          ],
        },
      })

    try {
      const result = await taskRuns({
        groupByThread: true,
        filter: { projectKey: 'local:game-official-website' },
        first: 20,
        skip: 0,
      })
      expect(result.totalCount).toBe(1)
      expect(result.projectCounts).toEqual([
        {
          key: 'local:game-official-website',
          label: 'game-official-website',
          count: 1,
          runningCount: 0,
        },
      ])
      expect(result.edges[0].node.projectKey).toBe(
        'local:game-official-website'
      )
      expect(result.edges[0].node.projectName).toBe('game-official-website')
    } finally {
      spy.mockRestore()
    }
  })

  it('stitches multi-session traces in taskRunTrace(fullThread: true) across continuedFromSessionId', async () => {
    const sessionTrace = await import('src/lib/sessionTrace')
    const traceSpy = jest
      .spyOn(sessionTrace, 'readSessionTurnTrace')
      .mockResolvedValueOnce({
        turn: null,
        source: 'antigravity',
        truncated: false,
        messages: [
          {
            role: 'user',
            content: '第一轮问题',
            createdAt: new Date('2026-12-29T01:00:00.000Z'),
            step: 0,
          },
          {
            role: 'assistant',
            content: '第一轮回答',
            createdAt: new Date('2026-12-29T01:01:00.000Z'),
            step: 1,
          },
        ],
        tools: [],
      })
      .mockResolvedValueOnce({
        turn: null,
        source: 'antigravity',
        truncated: false,
        messages: [
          {
            role: 'user',
            content: '第二轮续聊',
            createdAt: new Date('2026-12-29T02:00:00.000Z'),
            step: 0,
          },
        ],
        tools: [],
      })

    ;(db.taskRun.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'run-cli-2',
      taskId: 'task-shared-1',
      platform: 'antigravity',
      externalReference: 'task:run-cli-2:cli-sess-2',
      logPath: null,
      dispatchContext: { continuedFromSessionId: 'desktop-sess-1' },
    })
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'run-desktop-1',
        platform: 'antigravity',
        externalReference: 'agy-task:desktop-sess-1',
        logPath: null,
        dispatchContext: null,
      },
      {
        id: 'run-cli-2',
        platform: 'antigravity',
        externalReference: 'task:run-cli-2:cli-sess-2',
        logPath: null,
        dispatchContext: { continuedFromSessionId: 'desktop-sess-1' },
      },
    ])

    try {
      const { taskRunTrace } = await import('./taskRuns')
      const merged = await taskRunTrace({
        runId: 'run-cli-2',
        fullThread: true,
      })
      expect(traceSpy).toHaveBeenCalledTimes(2)
      expect(merged.messages.map((m) => m.content)).toEqual([
        '第一轮问题',
        '第一轮回答',
        '第二轮续聊',
      ])
      expect(merged.messages.map((m) => m.step)).toEqual([0, 1, 2])
    } finally {
      traceSpy.mockRestore()
    }
  })
})
