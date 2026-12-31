import { fireEvent, render, screen, waitFor } from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import AutomationWorkspacePanel from './AutomationWorkspacePanel'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}))

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => <div data-testid="md-preview">{content}</div>,
}))

const originalMessageChannel = global.MessageChannel
beforeAll(() => {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }))
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  if (!global.MessageChannel) {
    global.MessageChannel = class {
      port1 = { onmessage: null, close() {} }
      port2 = {
        postMessage: (d) =>
          setTimeout(() => this.port1.onmessage?.({ data: d }), 0),
        close() {},
      }
    }
  }
})
afterAll(() => {
  global.MessageChannel = originalMessageChannel
})

const sampleAutomations = [
  {
    id: 'flock:sc-1',
    source: 'flock',
    editable: true,
    scenarioId: 'sc-1',
    scenarioKey: 'auto-check',
    threadKey: 'scenario:auto-check',
    name: '工作日巡检',
    description: '检查仓库未提交改动',
    tool: 'codex',
    agentSlug: 'qa-security-engineer-agent',
    projectId: 'proj-1',
    projectName: '个人数字团队',
    readOnly: true,
    skills: ['base-guidelines'],
    prompt: '请只读检查仓库状态并汇报异常。',
    status: 'ACTIVE',
    enabled: true,
    schedule: {
      kind: 'WEEKLY',
      hour: 9,
      minute: 30,
      weekday: 1,
      weekdays: [1, 2, 3, 4, 5],
      intervalHours: null,
      timezone: null,
      rawExpression: 'WEEKLY:1,2,3,4,5:09:30',
      summary: '工作日 09:30',
    },
    lastRunAt: '2026-12-28T01:30:00.000Z',
    lastRunStatus: 'COMPLETED',
    lastRunId: 'run-1',
    lastTaskId: 'task-1',
    targetThreadId: null,
    cwdPath: null,
    configPath: null,
    updatedAt: '2026-12-28T01:30:00.000Z',
  },
  {
    id: 'codex:daily-brief',
    source: 'codex',
    editable: false,
    scenarioId: null,
    scenarioKey: null,
    threadKey: 'run:run-codex-1',
    name: '每日综合早报',
    description: '',
    tool: 'codex',
    agentSlug: 'main-agent',
    projectId: 'proj-1',
    projectName: '个人数字团队',
    readOnly: true,
    skills: [],
    prompt: '整理今日早报内容。',
    status: 'ACTIVE',
    enabled: true,
    schedule: {
      kind: 'DAILY',
      hour: 10,
      minute: 0,
      weekday: null,
      weekdays: [],
      intervalHours: null,
      timezone: null,
      rawExpression: 'FREQ=DAILY;BYHOUR=10;BYMINUTE=0',
      summary: '每天 10:00',
    },
    lastRunAt: null,
    lastRunStatus: null,
    lastRunId: 'run-codex-1',
    lastTaskId: null,
    targetThreadId: 'thread-abc',
    cwdPath: '/Users/fan/ai-digital-team',
    configPath: '/Users/fan/.codex/automations/daily-brief/automation.toml',
    updatedAt: '2026-12-28T02:00:00.000Z',
  },
]

const sampleOutputs = [
  {
    id: 'native:codex:t1:1',
    title: '《每日早报｜2026-12-28》',
    preview: '今日重点汇总…',
    content: '# 《每日早报｜2026-12-28》\n今天的第一条重点资讯。',
    status: 'COMPLETED',
    origin: 'native',
    tool: 'codex',
    createdAt: '2026-12-28T02:05:00.000Z',
    threadKey: 'run:run-codex-1',
    runId: 'run-codex-1',
    taskId: 'task-1',
  },
  {
    id: 'native:codex:t1:0',
    title: '《每日早报｜2026-12-27》',
    preview: '昨日重点汇总…',
    content: '# 《每日早报｜2026-12-27》\n昨天的重点内容。',
    status: 'COMPLETED',
    origin: 'native',
    tool: 'codex',
    createdAt: '2026-12-27T02:05:00.000Z',
    threadKey: 'run:run-codex-1',
    runId: 'run-codex-1',
    taskId: 'task-1',
  },
]

describe('AutomationWorkspacePanel', () => {
  const setup = () => {
    const saveAutomation = jest.fn().mockResolvedValue({ data: {} })
    const toggleAutomation = jest.fn().mockResolvedValue({ data: {} })
    const deleteAutomation = jest.fn().mockResolvedValue({ data: {} })
    const runAutomationNow = jest.fn().mockResolvedValue({
      data: {
        runAutomationNow: {
          taskId: 'task-new',
          runId: 'run-new',
          threadKey: 'thread:auto-codex-daily-brief',
          title: '每日综合早报',
          tool: 'codex',
        },
      },
    })
    const onRefresh = jest.fn().mockResolvedValue(undefined)
    const onOpenThread = jest.fn()
    const onOpenRun = jest.fn()

    useQuery.mockImplementation((doc) => {
      const op = doc?.definitions?.[0]?.name?.value
      if (op === 'AutomationOutputs') {
        return {
          data: { automationOutputs: sampleOutputs },
          loading: false,
          error: null,
          refetch: jest.fn().mockResolvedValue({ data: {} }),
        }
      }
      return {
        data: {
          installedSkills: [
            {
              id: 's1',
              name: 'base-guidelines',
              codexEnabled: true,
              dshEnabled: true,
              agyEnabled: true,
            },
          ],
        },
      }
    })
    const map = {
      SaveAutomation: saveAutomation,
      ToggleAutomation: toggleAutomation,
      DeleteAutomation: deleteAutomation,
      RunAutomationNow: runAutomationNow,
    }
    useMutation.mockImplementation((doc) => [
      map[doc.definitions[0].name.value],
      { loading: false },
    ])

    return {
      saveAutomation,
      toggleAutomation,
      deleteAutomation,
      runAutomationNow,
      onRefresh,
      onOpenThread,
      onOpenRun,
    }
  }

  it('renders flock and native automations and runs a trial for native items', async () => {
    const mocks = setup()
    render(
      <AutomationWorkspacePanel
        automations={sampleAutomations}
        projects={[{ id: 'proj-1', name: '个人数字团队' }]}
        agents={[
          { slug: 'qa-security-engineer-agent', name: '质量与安全工程师' },
        ]}
        onRefresh={mocks.onRefresh}
        onOpenThread={mocks.onOpenThread}
        onOpenRun={mocks.onOpenRun}
      />
    )

    expect(screen.getByText('工作日巡检')).toBeInTheDocument()
    expect(screen.getByText('每日综合早报')).toBeInTheDocument()
    expect(
      screen.getByText('仅只读发现，可一键在 Flock 中试跑')
    ).toBeInTheDocument()

    // Toggle flock item
    fireEvent.click(
      screen.getByRole('switch', { name: '启停自动化 工作日巡检' })
    )
    await waitFor(() =>
      expect(mocks.toggleAutomation).toHaveBeenCalledWith({
        variables: { id: 'flock:sc-1', enabled: false },
      })
    )

    // Run native item in Flock as trial
    fireEvent.click(screen.getByRole('button', { name: '试跑' }))
    await waitFor(() =>
      expect(mocks.runAutomationNow).toHaveBeenCalledWith({
        variables: { id: 'codex:daily-brief', tool: 'codex' },
      })
    )
    expect(mocks.onRefresh).toHaveBeenCalled()

    // Open linked run thread for codex item (last button, since Alert also renders a "查看线程" link)
    const threadButtons = screen.getAllByRole('button', { name: '查看线程' })
    fireEvent.click(threadButtons[threadButtons.length - 1])
    expect(mocks.onOpenRun).toHaveBeenCalledWith('run-codex-1')
  })

  it('filters by source and opens create modal', async () => {
    const mocks = setup()
    render(
      <AutomationWorkspacePanel
        automations={sampleAutomations}
        projects={[{ id: 'proj-1', name: '个人数字团队' }]}
        agents={[{ slug: 'main-agent', name: '数字总经理' }]}
        onRefresh={mocks.onRefresh}
      />
    )

    fireEvent.click(screen.getByText('Codex (1)'))
    expect(screen.queryByText('工作日巡检')).not.toBeInTheDocument()
    expect(screen.getByText('每日综合早报')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '新建自动化任务' }))
    expect(screen.getByText('触发周期')).toBeInTheDocument()
    expect(screen.getByLabelText('任务名称')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('任务名称'), {
      target: { value: '早间代码检查' },
    })
    fireEvent.change(screen.getByLabelText('执行提示词'), {
      target: { value: '检查最近提交' },
    })
    fireEvent.click(screen.getByRole('button', { name: /创\s*建/ }))

    await waitFor(() =>
      expect(mocks.saveAutomation).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            name: '早间代码检查',
            tool: 'codex',
            frequency: 'DAILY',
            prompt: '检查最近提交',
            readOnly: true,
            enabled: true,
          }),
        },
      })
    )
  }, 15000)

  it('opens history outputs drawer, switches detail item, and jumps to original thread', async () => {
    const mocks = setup()
    render(
      <AutomationWorkspacePanel
        automations={sampleAutomations}
        projects={[{ id: 'proj-1', name: '个人数字团队' }]}
        agents={[{ slug: 'main-agent', name: '数字总经理' }]}
        onRefresh={mocks.onRefresh}
        onOpenRun={mocks.onOpenRun}
      />
    )

    fireEvent.click(
      screen.getByRole('button', { name: '查看历史输出 每日综合早报' })
    )

    await waitFor(() =>
      expect(screen.getByTestId('md-preview')).toHaveTextContent(
        '今天的第一条重点资讯。'
      )
    )
    expect(screen.getByText('《每日早报｜2026-12-27》')).toBeInTheDocument()

    // Switch to the second historical entry
    fireEvent.click(screen.getByText('《每日早报｜2026-12-27》'))
    await waitFor(() =>
      expect(screen.getByTestId('md-preview')).toHaveTextContent(
        '昨天的重点内容。'
      )
    )

    fireEvent.click(screen.getByRole('button', { name: '查看原始线程' }))
    expect(mocks.onOpenRun).toHaveBeenCalledWith('run-codex-1')
  })

  it('shows failure diagnosis tag and allows switching fallback engine for failed automation', async () => {
    const mocks = setup()
    const failedAutomation = {
      ...sampleAutomations[1],
      id: 'dsh:weather',
      source: 'deepseek-harness',
      name: '深圳天气提醒',
      tool: 'deepseek-harness',
      lastRunStatus: 'FAILED',
      alertKind: 'FAILED',
      alertMessage:
        'server_error: PackyCodeALL: 该令牌额度已用尽 RemainQuota = -59857 (HTTP 401, packy_api_error)',
    }

    render(
      <AutomationWorkspacePanel
        automations={[failedAutomation]}
        projects={[{ id: 'proj-1', name: '个人数字团队' }]}
        agents={[{ slug: 'main-agent', name: '数字总经理' }]}
        onRefresh={mocks.onRefresh}
        onOpenRun={mocks.onOpenRun}
      />
    )

    expect(screen.getByText('额度已用尽')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '换引擎试跑' }))
    const option = await screen.findByText('改用 Codex 试跑')
    fireEvent.click(option)

    await waitFor(() => {
      expect(mocks.runAutomationNow).toHaveBeenCalledWith({
        variables: { id: 'dsh:weather', tool: 'codex' },
      })
    })
  })
})
