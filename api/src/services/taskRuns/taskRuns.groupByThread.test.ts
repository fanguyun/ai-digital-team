jest.mock('src/lib/db', () => ({
  storageProvider: 'sqlite',
  db: {
    taskRun: {
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    workspaceProject: {
      findFirst: jest.fn(),
    },
  },
}))

jest.mock('src/lib/deepseekSessionSync', () => ({
  syncDeepSeekSessions: jest.fn().mockResolvedValue(undefined),
}))

import { db } from 'src/lib/db'

import { TaskRun, taskRuns } from './taskRuns'

type MockRun = {
  id: string
  taskId: string | null
  title: string
  platform: string
  externalReference: string | null
  primaryAgent: string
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
      status: 'COMPLETED',
      startedAt: new Date('2026-12-25T09:00:00Z'),
      updatedAt: new Date('2026-12-25T09:05:00Z'),
      inputTokens: 10,
      outputTokens: 20,
    }),
  ]

  beforeEach(() => {
    jest.clearAllMocks()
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
})
