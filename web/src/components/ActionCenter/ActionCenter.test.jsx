import { fireEvent, render, screen, waitFor } from '@cedarjs/testing/web'

import ActionCenter from './ActionCenter'
import {
  ACTION_DISMISSED_STORAGE_KEY,
  actionDismissKey,
  applyDismissedActions,
  buildActionCenterModel,
} from './actionItems'

it.each([
  ['WAITING_CONFIRMATION', '预览并确认入库'],
  ['REVIEW_FAILED', '查看核验并返工'],
  ['BLOCKED', '处理研究阻塞'],
  ['PUBLICATION_FAILED', '核对入库结果'],
  ['NEEDS_INPUT', '补充研究信息'],
])('工作流 %s 导向专用步骤，不能普通验收', (status, label) => {
  const navigate = jest.fn()
  const model = buildActionCenterModel({
    tasks: [
      {
        id: 'wf-task',
        title: '研究工作流',
        status: 'AWAITING_REVIEW',
        workflow: { status, note: '步骤说明' },
        updatedAt: new Date().toISOString(),
      },
    ],
  })
  render(<ActionCenter model={model} onNavigate={navigate} />)
  expect(screen.queryByRole('button', { name: '通过' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '打回' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: label }))
  expect(navigate).toHaveBeenCalledWith('tasks', {
    taskId: 'wf-task',
    section: 'workflow',
  })
})

it.each([
  ['AWAITING_APPROVAL', '审阅方案', 'plan'],
  ['AWAITING_REVIEW', '验收成果', 'review'],
  ['FAILED', '查看失败原因', 'runs'],
])('opens the exact %s task and section', (status, label, section) => {
  const onNavigate = jest.fn()
  const model = buildActionCenterModel({
    tasks: [
      {
        id: 'outside-board-filter',
        title: '指定任务',
        agentSlug: 'main-agent',
        priority: 'P1',
        status,
        updatedAt: new Date().toISOString(),
      },
    ],
  })
  render(<ActionCenter model={model} onNavigate={onNavigate} />)
  fireEvent.click(screen.getByRole('button', { name: label }))
  expect(onNavigate).toHaveBeenCalledWith('tasks', {
    taskId: 'outside-board-filter',
    section,
  })
})

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  // 默认给一个可用的 mutation，行内操作用例再按调用顺序覆盖
  useMutation: jest.fn(() => [jest.fn().mockResolvedValue({ data: {} }), {}]),
}))

describe('inline actions', () => {
  // antd Modal/Select 依赖 ResizeObserver 与 MessageChannel，jsdom 没有
  beforeAll(() => {
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    if (!global.MessageChannel) {
      global.MessageChannel = class {
        constructor() {
          this.port1 = {
            onmessage: null,
            close() {},
            postMessage: (data) =>
              setTimeout(() => this.port2.onmessage?.({ data }), 0),
          }
          this.port2 = {
            onmessage: null,
            close() {},
            postMessage: (data) =>
              setTimeout(() => this.port1.onmessage?.({ data }), 0),
          }
        }
      }
    }
  })

  const { useMutation } = require('@cedarjs/web')

  const mockMutations = () => {
    const plan = jest.fn().mockResolvedValue({ data: {} })
    const review = jest.fn().mockResolvedValue({ data: {} })
    const refresh = jest.fn().mockResolvedValue({ data: {} })
    const archive = jest.fn().mockResolvedValue({ data: {} })
    const archiveMany = jest.fn().mockResolvedValue({ data: {} })
    // 组件按固定顺序调用七次 useMutation：执行方案 / 验收 / 刷新运行 / 归档 / 批量归档 / 立即运行自动化 / 重新派发任务；
    // 用取模而不是一次性的队列，避免 StrictMode 二次渲染把顺序打乱
    const runAutomation = jest.fn().mockResolvedValue({ data: {} })
    const dispatchTask = jest.fn().mockResolvedValue({ data: {} })
    const order = [
      plan,
      review,
      refresh,
      archive,
      archiveMany,
      runAutomation,
      dispatchTask,
    ]
    let index = 0
    useMutation.mockReset()
    useMutation.mockImplementation(() => {
      const mutation = order[index % order.length]
      index += 1
      return [mutation, {}]
    })
    return {
      plan,
      review,
      refresh,
      archive,
      archiveMany,
      runAutomation,
      dispatchTask,
    }
  }

  const task = (overrides) => ({
    id: 'task-1',
    title: '示例任务',
    agentSlug: 'main-agent',
    priority: 'P1',
    updatedAt: new Date().toISOString(),
    runs: [{ summary: '完成', platform: 'codex' }],
    artifacts: [],
    ...overrides,
  })

  it('批准方案直接调用执行接口', async () => {
    const { plan } = mockMutations()
    const model = buildActionCenterModel({
      tasks: [
        task({
          status: 'AWAITING_APPROVAL',
          planPath: 'docs/plans/task-1/run-1.md',
        }),
      ],
    })

    render(<ActionCenter model={model} onNavigate={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '批准并执行' }))

    await screen.findByText('已批准方案并开始执行')
    expect(plan).toHaveBeenCalledWith({
      variables: {
        id: 'task-1',
        tool: 'codex',
        planPath: 'docs/plans/task-1/run-1.md',
      },
    })
  })

  it('有产物的任务一键通过验收', async () => {
    const { review } = mockMutations()
    const model = buildActionCenterModel({
      tasks: [
        task({
          status: 'AWAITING_REVIEW',
          artifacts: [{ id: 'artifact-1' }],
        }),
      ],
    })

    render(<ActionCenter model={model} onNavigate={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '通过' }))

    await screen.findByText('已通过验收')
    expect(review).toHaveBeenCalledWith({
      variables: { id: 'task-1', decision: 'APPROVE', note: '' },
    })
  })

  it('没有产物时通过验收需要先写交付物位置', async () => {
    const { review } = mockMutations()
    const model = buildActionCenterModel({
      tasks: [task({ status: 'AWAITING_REVIEW', artifacts: [] })],
    })

    render(<ActionCenter model={model} onNavigate={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '通过' }))

    const confirm = await screen.findByRole('button', { name: '确认通过' })
    expect(confirm).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('交付物位置说明'), {
      target: { value: '交付物是 git 改动' },
    })
    fireEvent.click(confirm)

    await screen.findByText('已通过验收')
    expect(review).toHaveBeenCalledWith({
      variables: {
        id: 'task-1',
        decision: 'APPROVE',
        note: '交付物是 git 改动',
      },
    })
  })

  it('打回必须填写原因', async () => {
    const { review } = mockMutations()
    const model = buildActionCenterModel({
      tasks: [task({ status: 'AWAITING_REVIEW', artifacts: [{ id: 'a' }] })],
    })

    render(<ActionCenter model={model} onNavigate={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '打回' }))

    const confirm = await screen.findByRole('button', { name: '确认打回' })
    expect(confirm).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('打回原因'), {
      target: { value: '缺少验证说明' },
    })
    fireEvent.click(confirm)

    await screen.findByText('已打回任务')
    expect(review).toHaveBeenCalledWith({
      variables: {
        id: 'task-1',
        decision: 'REJECT',
        note: '缺少验证说明',
      },
    })
  })

  it('长时间未更新的运行可以就地刷新状态', async () => {
    const { refresh } = mockMutations()
    const now = new Date()
    const model = buildActionCenterModel({
      now,
      taskRuns: [
        {
          id: 'run-1',
          status: 'RUNNING',
          primaryAgent: 'main-agent',
          taskId: null,
          updatedAt: new Date(now.getTime() - 60 * 60 * 1000),
        },
      ],
    })

    render(<ActionCenter model={model} onNavigate={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '刷新状态' }))

    await screen.findByText('已按最近一次执行刷新状态')
    expect(refresh).toHaveBeenCalledWith({ variables: { runId: 'run-1' } })
  })

  it('支持按工作区项目筛选待处理事项并重算统计', async () => {
    const now = new Date()
    const model = buildActionCenterModel({
      now,
      tasks: [
        {
          id: 't1',
          title: '内置任务',
          agentSlug: 'main-agent',
          status: 'AWAITING_REVIEW',
          projectId: 'proj-1',
          projectName: '个人数字团队',
          updatedAt: now,
        },
        {
          id: 't2',
          title: 'Flock 审批',
          agentSlug: 'software-engineer-agent',
          status: 'AWAITING_APPROVAL',
          projectId: 'proj-2',
          projectName: 'Flock 客户端',
          updatedAt: now,
        },
      ],
      skills: [{ name: 'audit', updatable: true }],
    })

    render(
      <ActionCenter
        model={model}
        projects={[
          {
            id: 'proj-1',
            key: 'digital-team',
            name: '个人数字团队',
            isBuiltin: true,
          },
          {
            id: 'proj-2',
            key: 'flock-app',
            name: 'Flock 客户端',
            isBuiltin: false,
          },
        ]}
        onNavigate={() => {}}
      />
    )

    expect(screen.getByText('内置任务')).toBeInTheDocument()
    expect(screen.getByText('Flock 审批')).toBeInTheDocument()

    const select = screen.getByLabelText('筛选工作区项目')
    fireEvent.mouseDown(select)
    fireEvent.click(await screen.findByTitle('Flock 客户端'))

    expect(screen.getByText('Flock 审批')).toBeInTheDocument()
    expect(screen.queryByText('内置任务')).not.toBeInTheDocument()
    expect(screen.queryByText('1 个 Skill 可更新')).not.toBeInTheDocument()
  })

  it('支持按本地 Agent 工具筛选并展示工具标签与空态提示', async () => {
    const now = new Date()
    const model = buildActionCenterModel({
      now,
      taskRuns: [
        {
          id: 'r-codex',
          title: 'Codex 失败任务',
          platform: 'codex',
          primaryAgent: 'software-engineer-agent',
          status: 'FAILED',
          updatedAt: now,
        },
        {
          id: 'r-dsh',
          title: 'DSH 待确认任务',
          platform: 'deepseek-harness',
          primaryAgent: 'main-agent',
          status: 'WAITING_CONFIRMATION',
          updatedAt: now,
        },
      ],
    })

    render(<ActionCenter model={model} onNavigate={() => {}} />)

    expect(screen.getByText('Codex')).toBeInTheDocument()
    expect(screen.getByText('DSH')).toBeInTheDocument()

    const select = screen.getByLabelText('筛选本地 Agent 工具')
    fireEvent.mouseDown(select)
    fireEvent.click(await screen.findByTitle('Codex'))

    expect(screen.getByText('Codex 失败任务')).toBeInTheDocument()
    expect(screen.queryByText('DSH 待确认任务')).not.toBeInTheDocument()

    fireEvent.mouseDown(select)
    fireEvent.click(await screen.findByTitle('Antigravity (agy)'))
    expect(screen.getByText('当前筛选条件下没有待处理事项')).toBeInTheDocument()
  })

  it('待处理中的场景快启待确认项点击后直达对应 runbookId', () => {
    const now = new Date()
    const onNavigate = jest.fn()
    const model = buildActionCenterModel({
      now,
      taskRuns: [
        {
          id: 'r-rb-wait',
          title: '部署 order → order:2.0.0',
          platform: 'runbook',
          externalReference: 'runbook:rb-99',
          primaryAgent: 'platform-operations-agent',
          status: 'WAITING_CONFIRMATION',
          updatedAt: now,
        },
      ],
    })

    render(<ActionCenter model={model} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByRole('button', { name: '前往确认变更' }))
    expect(onNavigate).toHaveBeenCalledWith('runbooks', { runbookId: 'rb-99' })
  })

  it('展示巡检简报提醒并支持切换视图、进入场景追问、查看线程与标记已读', async () => {
    const { useMutation } = require('@cedarjs/web')
    const archiveFn = jest.fn().mockResolvedValue({ data: {} })
    const archiveManyFn = jest.fn().mockResolvedValue({ data: {} })
    let callIdx = 0
    useMutation.mockReset()
    useMutation.mockImplementation(() => {
      const idx = callIdx % 7
      callIdx += 1
      if (idx === 3) return [archiveFn, {}]
      if (idx === 4) return [archiveManyFn, {}]
      return [jest.fn().mockResolvedValue({ data: {} }), {}]
    })

    const onOpenThread = jest.fn()
    const onOpenRun = jest.fn()
    const onRefresh = jest.fn()
    const digests = [
      {
        id: 'dg-1',
        taskId: 'task-dg-1',
        threadKey: 'scenario:morning-brief',
        scenarioName: '早间简报',
        actionLabel: '定时巡检',
        title: '早间健康巡检',
        status: 'DONE',
        tool: 'codex',
        projectName: 'Flock 客户端',
        summary: '服务全部正常，无异常重启',
        latestRunId: 'run-dg-1',
        createdAt: '2026-12-26T01:00:00Z',
        updatedAt: '2026-12-26T01:05:00Z',
      },
    ]

    render(
      <ActionCenter
        model={{
          items: [],
          counts: {
            total: 0,
            waiting: 0,
            review: 0,
            failed: 0,
            stale: 0,
            system: 0,
          },
        }}
        digests={digests}
        onNavigate={jest.fn()}
        onOpenThread={onOpenThread}
        onOpenRun={onOpenRun}
        onRefresh={onRefresh}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '查看巡检简报' }))
    expect(screen.getByText('早间健康巡检')).toBeInTheDocument()
    expect(screen.getByText('服务全部正常，无异常重启')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '进入场景追问' }))
    expect(onOpenThread).toHaveBeenCalledWith('scenario:morning-brief')

    fireEvent.click(screen.getByRole('button', { name: '查看线程' }))
    expect(onOpenRun).toHaveBeenCalledWith('run-dg-1')

    fireEvent.click(screen.getByRole('button', { name: '标记已读' }))
    await screen.findByText('已将该巡检简报标记为已读')
    expect(archiveFn).toHaveBeenCalledWith({
      variables: { id: 'task-dg-1' },
    })
  })

  it('支持忽略单条失败项并在已忽略页签中恢复，不删除或归档原任务', () => {
    window.localStorage.removeItem(ACTION_DISMISSED_STORAGE_KEY)
    const now = new Date('2026-12-28T04:00:00Z')
    const model = buildActionCenterModel({
      now,
      taskRuns: [
        {
          id: 'run-fail-1',
          title: 'AGY 失败轮次',
          platform: 'antigravity',
          primaryAgent: 'main-agent',
          status: 'FAILED',
          updatedAt: now.toISOString(),
        },
      ],
    })

    render(<ActionCenter model={model} onNavigate={jest.fn()} />)
    expect(screen.getByText('AGY 失败轮次')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '忽略' }))
    expect(screen.queryByText('AGY 失败轮次')).not.toBeInTheDocument()
    expect(screen.getByText(/已忽略该待处理事项/)).toBeInTheDocument()

    fireEvent.click(screen.getByText('已忽略 (1)'))
    expect(screen.getByText('AGY 失败轮次')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '恢复' }))
    fireEvent.click(screen.getByText('待处理事项 (1)'))
    expect(screen.getByText('AGY 失败轮次')).toBeInTheDocument()
    window.localStorage.removeItem(ACTION_DISMISSED_STORAGE_KEY)
  })

  it('支持批量忽略当前失败项并在任务重试更新时间变化后重新显示', () => {
    window.localStorage.removeItem(ACTION_DISMISSED_STORAGE_KEY)
    const t1 = '2026-12-28T04:00:00Z'
    const t2 = '2026-12-28T04:10:00Z'
    const model = buildActionCenterModel({
      now: new Date(t1),
      taskRuns: [
        {
          id: 'run-f1',
          title: '失败项 A',
          platform: 'codex',
          primaryAgent: 'main-agent',
          status: 'FAILED',
          updatedAt: t1,
        },
        {
          id: 'run-w1',
          title: '待确认项 B',
          platform: 'codex',
          primaryAgent: 'main-agent',
          status: 'WAITING_CONFIRMATION',
          updatedAt: t1,
        },
      ],
    })

    render(<ActionCenter model={model} onNavigate={jest.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: '忽略当前失败项' }))
    expect(screen.queryByText('失败项 A')).not.toBeInTheDocument()
    expect(screen.getByText('待确认项 B')).toBeInTheDocument()

    // Retrying updates `updatedAt`, so key changes and the item re-appears automatically
    const retriedModel = buildActionCenterModel({
      now: new Date(t2),
      taskRuns: [
        {
          id: 'run-f1',
          title: '失败项 A',
          platform: 'codex',
          primaryAgent: 'main-agent',
          status: 'FAILED',
          updatedAt: t2,
        },
      ],
    })
    const dismissedKey = actionDismissKey(model.items[1])
    expect(
      applyDismissedActions(retriedModel, [dismissedKey]).items
    ).toHaveLength(1)
    window.localStorage.removeItem(ACTION_DISMISSED_STORAGE_KEY)
  })

  it('自动隐藏被后续成功轮次覆盖的旧失败项，并对同会话连续失败去重', () => {
    const model = buildActionCenterModel({
      now: new Date('2026-12-28T07:00:00Z'),
      taskRuns: [
        {
          id: 'run-fail-recovered',
          title: '已恢复旧失败',
          platform: 'antigravity',
          primaryAgent: 'main-agent',
          externalReference: 'task:run-fail-recovered:sess-1',
          status: 'FAILED',
          updatedAt: '2026-12-28T04:00:00Z',
        },
        {
          id: 'run-fail-old',
          title: '连续失败-旧',
          platform: 'codex',
          primaryAgent: 'main-agent',
          externalReference: 'task:run-fail-old:sess-2',
          status: 'FAILED',
          updatedAt: '2026-12-28T05:00:00Z',
        },
        {
          id: 'run-fail-new',
          title: '连续失败-新',
          platform: 'codex',
          primaryAgent: 'main-agent',
          externalReference: 'task:run-fail-new:sess-2',
          status: 'FAILED',
          updatedAt: '2026-12-28T05:30:00Z',
        },
      ],
      completedRuns: [
        {
          id: 'run-ok-1',
          platform: 'antigravity',
          externalReference: 'agy-task:sess-1:8',
          taskId: null,
          updatedAt: '2026-12-28T06:00:00Z',
        },
      ],
    })

    expect(model.items.map((item) => item.title)).toEqual(['连续失败-新'])
  })

  it('将定时自动化失败与漏跑纳入待处理中心，支持试跑重试与直达历史输出', async () => {
    const { useMutation } = require('@cedarjs/web')
    const runAutoFn = jest.fn().mockResolvedValue({ data: {} })
    let callIdx = 0
    useMutation.mockReset()
    useMutation.mockImplementation(() => {
      const idx = callIdx % 7
      callIdx += 1
      if (idx === 5) return [runAutoFn, {}]
      return [jest.fn().mockResolvedValue({ data: {} }), {}]
    })

    const onNavigate = jest.fn()
    const model = buildActionCenterModel({
      now: new Date('2026-12-29T04:00:00Z'),
      automations: [
        {
          id: 'codex:daily-brief',
          name: '每日早报',
          editable: false,
          enabled: true,
          tool: 'codex',
          alertKind: 'FAILED',
          alertMessage: '最近一次定时执行失败',
          expectedLastRunAt: '2026-12-29T02:00:00Z',
          schedule: { summary: '每天 10:00' },
        },
        {
          id: 'flock:weekly-review',
          name: '每周回顾',
          editable: true,
          enabled: true,
          tool: 'deepseek-harness',
          alertKind: 'MISSED',
          alertMessage: '超过预定周期未见产出',
          expectedLastRunAt: '2026-12-29T01:00:00Z',
          schedule: { summary: '每天 09:00' },
        },
      ],
    })

    expect(model.items.map((item) => item.id)).toEqual([
      'automation-codex:daily-brief',
      'automation-flock:weekly-review',
    ])

    render(<ActionCenter model={model} onNavigate={onNavigate} />)
    fireEvent.click(screen.getByRole('button', { name: '试跑重试' }))
    await waitFor(() => {
      expect(runAutoFn).toHaveBeenCalledWith({
        variables: { id: 'codex:daily-brief' },
      })
    })

    const viewBtns = screen.getAllByRole('button', { name: '查看历史输出' })
    fireEvent.click(viewBtns[0])
    expect(onNavigate).toHaveBeenCalledWith('calendar', {
      automationId: 'codex:daily-brief',
    })
  })

  it('为失败的自动化与任务提供智能归因标签和一键切换备用引擎重试', async () => {
    const { runAutomation, dispatchTask } = mockMutations()
    const quotaError =
      'server_error: PackyCodeALL: [sk-1Gmx***cD8q] 该令牌额度已用尽 !token.UnlimitedQuota && token.RemainQuota = -59857 (HTTP 401, packy_api_error)'
    const model = buildActionCenterModel({
      now: new Date('2026-12-30T04:00:00Z'),
      automations: [
        {
          id: 'dsh:weather',
          name: '深圳天气提醒',
          editable: false,
          enabled: true,
          tool: 'deepseek-harness',
          alertKind: 'FAILED',
          alertMessage: quotaError,
          expectedLastRunAt: '2026-12-30T00:30:00Z',
          schedule: { summary: '每天 07:30' },
        },
      ],
      tasks: [
        task({
          id: 'task-dsh-fail',
          title: 'DSH 失败任务',
          status: 'FAILED',
          runs: [{ summary: quotaError, platform: 'deepseek-harness' }],
        }),
      ],
    })

    const digests = [
      {
        id: 'digest-fail',
        taskId: 'task-digest-fail',
        threadKey: 'thread:dsh-digest',
        scenarioName: '定时巡检',
        actionLabel: '定时巡检',
        title: '晨间巡检简报',
        summary: quotaError,
        tool: 'deepseek-harness',
        status: 'FAILED',
        createdAt: '2026-12-30T00:30:00Z',
      },
    ]

    render(
      <ActionCenter model={model} digests={digests} onNavigate={() => {}} />
    )

    expect(screen.getAllByText('额度已用尽')).toHaveLength(2)
    const retryButtons = screen.getAllByRole('button', {
      name: '改用 Codex 重试',
    })
    fireEvent.click(retryButtons[0])
    await waitFor(() => {
      expect(runAutomation).toHaveBeenCalledWith({
        variables: { id: 'dsh:weather', tool: 'codex' },
      })
    })

    fireEvent.click(retryButtons[1])
    await waitFor(() => {
      expect(dispatchTask).toHaveBeenCalledWith({
        variables: { id: 'task-dsh-fail', tool: 'codex' },
      })
    })

    fireEvent.click(screen.getByText('巡检简报 (1)'))
    expect(screen.getByText('额度已用尽')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '改用 Codex 重试' }))
    await waitFor(() => {
      expect(dispatchTask).toHaveBeenCalledWith({
        variables: { id: 'task-digest-fail', tool: 'codex' },
      })
    })
  })
})
