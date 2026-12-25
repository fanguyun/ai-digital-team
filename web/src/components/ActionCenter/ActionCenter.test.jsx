import { fireEvent, render, screen } from '@cedarjs/testing/web'

import ActionCenter from './ActionCenter'
import { buildActionCenterModel } from './actionItems'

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
    // 组件按固定顺序调用三次 useMutation：执行方案 / 验收 / 刷新运行；
    // 用取模而不是一次性的队列，避免 StrictMode 二次渲染把顺序打乱
    const order = [plan, review, refresh]
    let index = 0
    useMutation.mockReset()
    useMutation.mockImplementation(() => {
      const mutation = order[index % order.length]
      index += 1
      return [mutation, {}]
    })
    return { plan, review, refresh }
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
})
