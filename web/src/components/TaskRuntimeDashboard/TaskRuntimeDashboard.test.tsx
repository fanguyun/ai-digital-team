import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { useQuery, useSubscription } from '@cedarjs/web'

import TaskRuntimeDashboard from './TaskRuntimeDashboard'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useSubscription: jest.fn(),
}))

jest.mock('src/components/TaskDetail/TaskDetail', () => ({
  TaskDetail: () => <div data-testid="mock-task-detail" />,
}))

const baseResponse = {
  taskRuns: {
    edges: [
      {
        cursor: 'c1',
        node: {
          id: 'run-1',
          title: '修复登录超时',
          platform: 'codex',
          externalReference: null,
          primaryAgent: 'software-engineer-agent',
          projectKey: 'flock-app',
          projectName: 'Flock 客户端',
          status: 'RUNNING',
          currentStage: 'EXECUTION',
          summary: '正在排查',
          version: 1,
          threadTurnCount: 3,
          threadTotalTokens: 1200,
          startedAt: '2026-12-24T04:00:00Z',
          updatedAt: '2026-12-24T04:10:00Z',
          completedAt: null,
          events: [],
        },
      },
    ],
    pageInfo: { endCursor: null, hasNextPage: false },
    totalCount: 1,
    statusCounts: [{ status: 'RUNNING', count: 1 }],
    platformCounts: [{ key: 'codex', count: 1, runningCount: 1 }],
    projectCounts: [{ key: 'flock-app', count: 1, runningCount: 1 }],
  },
  runtimeHealth: {
    database: { status: 'UP', message: null },
    realtime: { status: 'UP', message: null },
    serverTime: '2026-12-24T04:10:00Z',
  },
  workspaceProjects: [
    { id: 'proj-1', key: 'digital-team', name: '个人数字团队' },
    { id: 'proj-2', key: 'flock-app', name: 'Flock 客户端' },
  ],
}

describe('TaskRuntimeDashboard workspace project filter', () => {
  beforeAll(() => {
    if (!global.ResizeObserver) {
      global.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
    if (!global.MessageChannel) {
      global.MessageChannel = class {
        port1 = {
          onmessage: null as ((event: { data: unknown }) => void) | null,
          close() {},
          postMessage: (data: unknown) =>
            setTimeout(() => this.port2.onmessage?.({ data }), 0),
        }
        port2 = {
          onmessage: null as ((event: { data: unknown }) => void) | null,
          close() {},
          postMessage: (data: unknown) =>
            setTimeout(() => this.port1.onmessage?.({ data }), 0),
        }
      } as unknown as typeof MessageChannel
    }
  })

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useSubscription as jest.Mock).mockReturnValue({ data: null })
    ;(useQuery as jest.Mock).mockReturnValue({
      data: baseResponse,
      loading: false,
      error: undefined,
      refetch: jest.fn(),
    })
  })

  it('展示项目标签并支持按工作区项目筛选触发重查', async () => {
    render(<TaskRuntimeDashboard />)

    expect(screen.getByText('Flock 客户端')).toBeInTheDocument()
    const select = screen.getByLabelText('筛选工作区项目')
    fireEvent.mouseDown(select)
    const option = await screen.findByTitle('个人数字团队')
    fireEvent.click(option)

    await waitFor(() => {
      const calls = (useQuery as jest.Mock).mock.calls
      const lastOptions = calls[calls.length - 1][1]
      expect(lastOptions.variables).toMatchObject({
        filter: { projectKey: 'digital-team' },
        skip: 0,
      })
    })
  })

  it('支持按本地 Agent 工具筛选并重置到第一页', async () => {
    render(<TaskRuntimeDashboard />)

    const select = screen.getByLabelText('筛选本地 Agent 工具')
    fireEvent.mouseDown(select)
    const option = await screen.findByTitle('Codex')
    fireEvent.click(option)

    await waitFor(() => {
      const calls = (useQuery as jest.Mock).mock.calls
      const lastOptions = calls[calls.length - 1][1]
      expect(lastOptions.variables).toMatchObject({
        filter: { platform: 'codex' },
        skip: 0,
      })
    })

    fireEvent.mouseDown(select)
    fireEvent.click(await screen.findByTitle('场景快启 (runbook)'))

    await waitFor(() => {
      const calls = (useQuery as jest.Mock).mock.calls
      const lastOptions = calls[calls.length - 1][1]
      expect(lastOptions.variables).toMatchObject({
        filter: { platform: 'runbook' },
        skip: 0,
      })
    })
  })

  it('默认按线程向服务端请求分页，切换按轮次时重置页码并关闭 groupByThread', async () => {
    render(<TaskRuntimeDashboard />)

    expect(screen.getByText('共 3 轮')).toBeInTheDocument()
    expect(screen.getByText('1.2K tokens')).toBeInTheDocument()
    const dashboardCalls = (useQuery as jest.Mock).mock.calls.filter(
      (call) => !call[1]?.skip
    )
    expect(dashboardCalls[0][1].variables).toMatchObject({
      groupByThread: true,
      skip: 0,
    })

    fireEvent.click(screen.getByText('按轮次'))

    await waitFor(() => {
      const calls = (useQuery as jest.Mock).mock.calls.filter(
        (call) => !call[1]?.skip
      )
      const lastOptions = calls[calls.length - 1][1]
      expect(lastOptions.variables).toMatchObject({
        groupByThread: false,
        skip: 0,
      })
    })
  })

  it('宽屏展示左侧分面筛选栏，支持点击切换工具与工作区并可收起回退下拉框', async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth'
    )
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => 1400,
    })

    try {
      render(<TaskRuntimeDashboard />)

      expect(screen.getByLabelText('快速筛选')).toBeInTheDocument()
      expect(
        screen.queryByLabelText('筛选本地 Agent 工具')
      ).not.toBeInTheDocument()
      expect(screen.getAllByLabelText('1 个运行中').length).toBeGreaterThan(0)

      fireEvent.click(screen.getByRole('button', { name: /Codex/ }))
      await waitFor(() => {
        const calls = (useQuery as jest.Mock).mock.calls
        const lastOptions = calls[calls.length - 1][1]
        expect(lastOptions.variables).toMatchObject({
          filter: { platform: 'codex' },
          skip: 0,
        })
      })

      fireEvent.click(screen.getByRole('button', { name: /个人数字团队/ }))
      await waitFor(() => {
        const calls = (useQuery as jest.Mock).mock.calls
        const lastOptions = calls[calls.length - 1][1]
        expect(lastOptions.variables).toMatchObject({
          filter: { platform: 'codex', projectKey: 'digital-team' },
          skip: 0,
        })
      })

      fireEvent.click(screen.getByLabelText('收起左侧筛选栏'))
      expect(screen.queryByLabelText('快速筛选')).not.toBeInTheDocument()
      expect(screen.getByLabelText('筛选本地 Agent 工具')).toBeInTheDocument()
      expect(screen.getByLabelText('展开左侧筛选栏')).toBeInTheDocument()
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(
          HTMLElement.prototype,
          'clientWidth',
          originalDescriptor
        )
      }
    }
  })

  it('shows local agent projects from projectCounts in workspace rail and filters by local:* key', async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'clientWidth'
    )
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 1400,
    })
    ;(useQuery as jest.Mock).mockReturnValue({
      loading: false,
      error: undefined,
      refetch: jest.fn(),
      data: {
        taskRuns: {
          edges: [],
          pageInfo: { hasNextPage: false, endCursor: null },
          totalCount: 5,
          statusCounts: [],
          platformCounts: [{ key: 'antigravity', count: 5, runningCount: 1 }],
          projectCounts: [
            {
              key: 'digital-team',
              label: '个人数字团队',
              count: 2,
              runningCount: 0,
            },
            {
              key: 'local:game-official-website',
              label: 'game-official-website',
              count: 3,
              runningCount: 1,
            },
          ],
        },
        runtimeHealth: {
          database: { status: 'UP', message: null },
          realtime: { status: 'UP', message: null },
          serverTime: '2026-12-29T00:00:00.000Z',
        },
        workspaceProjects: [
          { id: 'p1', key: 'digital-team', name: '个人数字团队' },
        ],
      },
    })

    try {
      render(<TaskRuntimeDashboard />)
      const localBtn = screen.getByRole('button', {
        name: /game-official-website/,
      })
      expect(localBtn).toBeInTheDocument()
      fireEvent.click(localBtn)
      await waitFor(() => {
        const calls = (useQuery as jest.Mock).mock.calls
        const lastOptions = calls[calls.length - 1][1]
        expect(lastOptions.variables).toMatchObject({
          filter: { projectKey: 'local:game-official-website' },
          skip: 0,
        })
      })
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(
          HTMLElement.prototype,
          'clientWidth',
          originalDescriptor
        )
      }
    }
  })
})
