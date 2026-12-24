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
})
