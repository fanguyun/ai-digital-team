import { fireEvent, render, screen, waitFor } from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import CalendarWorkspace from './CalendarWorkspace'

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

const buildFixture = () => ({
  calendarWorkspace: {
    status: { available: true, permission: 'fullAccess', error: null },
    calendars: [
      {
        id: 'cal-work',
        title: '工作',
        source: 'iCloud',
        colorHex: '#3b82f6',
        writable: true,
        isDefault: true,
      },
    ],
    events: [
      {
        id: 'ev-1',
        externalId: 'ext-1',
        title: '架构评审会',
        startAt: '2026-12-25T10:00:00.000',
        endAt: '2026-12-25T11:00:00.000',
        allDay: false,
        location: '3F 会议室',
        notes: '确认方案边界',
        calendarId: 'cal-work',
        calendarTitle: '工作',
        calendarColorHex: '#3b82f6',
        writable: true,
        binding: null,
      },
    ],
    todos: [
      {
        id: 'todo-1',
        title: '整理上线清单',
        notes: '核对回滚镜像',
        category: '工作',
        status: 'TODO',
        priority: 'P1',
        estimatedMinutes: 30,
        dueAt: null,
        projectId: null,
        projectName: null,
        calendarEventId: null,
        calendarId: null,
        calendarTitle: null,
        scheduledStartAt: null,
        scheduledEndAt: null,
        linkedTaskId: null,
        linkedTaskStatus: null,
        linkedTaskTitle: null,
      },
    ],
    freeSlots: [
      {
        startAt: '2026-12-25T10:30:00.000',
        endAt: '2026-12-25T11:00:00.000',
        durationMinutes: 30,
      },
    ],
  },
  workspaceProjects: [{ id: 'proj-1', name: '个人数字团队' }],
})

describe('CalendarWorkspace', () => {
  const setupMocks = (overrides = {}) => {
    const createEvent = jest.fn().mockResolvedValue({ data: {} })
    const createTodo = jest.fn().mockResolvedValue({ data: {} })
    const delegateItem = jest.fn().mockResolvedValue({
      data: {
        delegateCalendarItem: {
          taskId: 'task-cal-1',
          taskTitle: '[日程协办] 架构评审会',
          agentSlug: 'personal-executive-assistant-agent',
          tool: 'codex',
        },
      },
    })
    const mutations = {
      CreateCalendarEvent: createEvent,
      UpdateCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      DeleteCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      CreateCalendarTodo: createTodo,
      UpdateCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      DeleteCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      DelegateCalendarItem: delegateItem,
      RequestCalendarAccess: jest.fn().mockResolvedValue({
        data: {
          requestCalendarAccess: {
            available: true,
            permission: 'fullAccess',
            error: null,
          },
        },
      }),
      OpenCalendarPrivacySettings: jest
        .fn()
        .mockResolvedValue({ data: { openCalendarPrivacySettings: true } }),
      ...overrides,
    }
    useQuery.mockReturnValue({
      data: buildFixture(),
      loading: false,
      refetch: jest.fn().mockResolvedValue({ data: {} }),
    })
    useMutation.mockImplementation((query) => [
      mutations[query.definitions[0].name.value],
      { loading: false },
    ])
    return { createEvent, createTodo, delegateItem }
  }

  it('creates todos and shows conflict warning when scheduling onto an overlapping slot', async () => {
    const { createEvent, createTodo } = setupMocks()
    render(
      <CalendarWorkspace
        agents={[
          {
            slug: 'personal-executive-assistant-agent',
            name: '个人执行助理',
          },
        ]}
      />
    )

    fireEvent.change(screen.getByLabelText('新待办标题'), {
      target: { value: '跟进测试环境' },
    })
    fireEvent.click(screen.getByRole('button', { name: '添加待办' }))
    await waitFor(() =>
      expect(createTodo).toHaveBeenCalledWith({
        variables: {
          input: {
            title: '跟进测试环境',
            category: '工作',
            priority: 'P1',
            estimatedMinutes: 30,
          },
        },
      })
    )

    fireEvent.click(screen.getByRole('button', { name: '排入日历' }))
    expect(await screen.findByText('检测到 1 个时间冲突')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '确认写入日历' }))
    await waitFor(() =>
      expect(createEvent).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            title: '整理上线清单',
            todoId: 'todo-1',
            calendarId: 'cal-work',
          }),
        },
      })
    )
  }, 15000)

  it('delegates a calendar event to AI and navigates to the created task', async () => {
    const { delegateItem } = setupMocks()
    const onOpenTask = jest.fn()
    render(
      <CalendarWorkspace
        agents={[
          {
            slug: 'personal-executive-assistant-agent',
            name: '个人执行助理',
          },
        ]}
        onOpenTask={onOpenTask}
      />
    )

    fireEvent.click(screen.getAllByRole('button', { name: '指派 AI' })[0])
    fireEvent.click(
      await screen.findByRole('button', { name: '创建并派发任务' })
    )
    await waitFor(() =>
      expect(delegateItem).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            eventId: 'ev-1',
            tool: 'codex',
            readOnly: true,
            agentSlug: 'personal-executive-assistant-agent',
          }),
        },
      })
    )

    fireEvent.click(await screen.findByRole('button', { name: '前往任务查看' }))
    expect(onOpenTask).toHaveBeenCalledWith('task-cal-1')
  }, 15000)

  it('shows permission request and system settings buttons when calendar access is unavailable', async () => {
    const requestAccess = jest.fn().mockResolvedValue({
      data: {
        requestCalendarAccess: {
          available: false,
          permission: 'denied',
          error: '请在系统设置中授权',
        },
      },
    })
    const openSettings = jest
      .fn()
      .mockResolvedValue({ data: { openCalendarPrivacySettings: true } })
    const fixture = buildFixture()
    fixture.calendarWorkspace.status = {
      available: false,
      permission: 'denied',
      error: '请在系统设置中授权',
    }
    fixture.calendarWorkspace.calendars = []
    fixture.calendarWorkspace.events = []

    const mutations = {
      CreateCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      UpdateCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      DeleteCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      CreateCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      UpdateCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      DeleteCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      DelegateCalendarItem: jest.fn().mockResolvedValue({ data: {} }),
      RequestCalendarAccess: requestAccess,
      OpenCalendarPrivacySettings: openSettings,
    }
    useQuery.mockReturnValue({
      data: fixture,
      loading: false,
      refetch: jest.fn().mockResolvedValue({ data: {} }),
    })
    useMutation.mockImplementation((query) => [
      mutations[query.definitions[0].name.value],
      { loading: false },
    ])

    render(<CalendarWorkspace agents={[]} />)

    fireEvent.click(screen.getByRole('button', { name: '申请日历授权' }))
    await waitFor(() => expect(requestAccess).toHaveBeenCalled())

    fireEvent.click(screen.getByRole('button', { name: '打开系统日历设置' }))
    await waitFor(() => expect(openSettings).toHaveBeenCalled())
  }, 15000)

  it('switches to month view, displays due badge, filters by category, and preselects matching agent', async () => {
    const today = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
    const fixture = buildFixture()
    fixture.calendarWorkspace.events = [
      {
        ...fixture.calendarWorkspace.events[0],
        startAt: `${todayKey}T10:00:00.000`,
        endAt: `${todayKey}T11:00:00.000`,
      },
    ]
    fixture.calendarWorkspace.todos = [
      {
        id: 'todo-ops',
        title: '巡检线上集群',
        notes: '',
        category: '运维',
        status: 'TODO',
        priority: 'P0',
        estimatedMinutes: 30,
        dueAt: `${todayKey}T23:59:59.000`,
        projectId: null,
        projectName: null,
        calendarEventId: null,
        calendarId: null,
        calendarTitle: null,
        scheduledStartAt: null,
        scheduledEndAt: null,
        linkedTaskId: null,
        linkedTaskStatus: null,
        linkedTaskTitle: null,
      },
      {
        id: 'todo-work',
        title: '编写需求文档',
        notes: '',
        category: '工作',
        status: 'TODO',
        priority: 'P1',
        estimatedMinutes: 60,
        dueAt: null,
        projectId: null,
        projectName: null,
        calendarEventId: null,
        calendarId: null,
        calendarTitle: null,
        scheduledStartAt: null,
        scheduledEndAt: null,
        linkedTaskId: null,
        linkedTaskStatus: null,
        linkedTaskTitle: null,
      },
    ]

    const delegateItem = jest.fn().mockResolvedValue({
      data: {
        delegateCalendarItem: {
          taskId: 'task-ops-1',
          taskTitle: '[待办协办] 巡检线上集群',
          agentSlug: 'platform-operations-agent',
          tool: 'codex',
        },
      },
    })
    const createTodo = jest.fn().mockResolvedValue({ data: {} })
    const mutations = {
      CreateCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      UpdateCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      DeleteCalendarEvent: jest.fn().mockResolvedValue({ data: {} }),
      CreateCalendarTodo: createTodo,
      UpdateCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      DeleteCalendarTodo: jest.fn().mockResolvedValue({ data: {} }),
      DelegateCalendarItem: delegateItem,
      RequestCalendarAccess: jest.fn().mockResolvedValue({ data: {} }),
      OpenCalendarPrivacySettings: jest.fn().mockResolvedValue({ data: {} }),
    }
    useQuery.mockReturnValue({
      data: fixture,
      loading: false,
      refetch: jest.fn().mockResolvedValue({ data: {} }),
    })
    useMutation.mockImplementation((query) => [
      mutations[query.definitions[0].name.value],
      { loading: false },
    ])

    render(
      <CalendarWorkspace
        agents={[
          { slug: 'main-agent', name: '数字总经理' },
          { slug: 'platform-operations-agent', name: '平台与运维工程师' },
        ]}
      />
    )

    // 切换月视图
    fireEvent.click(screen.getByText('月视图'))
    expect(screen.getByRole('grid', { name: '月视图日历' })).toBeInTheDocument()
    expect(screen.getByText('到期 1')).toBeInTheDocument()
    expect(screen.getByText('在此日新建日程')).toBeInTheDocument()

    // 分类筛选：仅看运维
    fireEvent.click(
      screen
        .getByRole('group', { name: '按分类筛选待办' })
        .querySelectorAll('button')[2]
    )
    expect(screen.queryByText('编写需求文档')).not.toBeInTheDocument()
    expect(screen.getAllByText('巡检线上集群').length).toBeGreaterThan(0)

    // 运维分类待办指派 AI 时默认预选 platform-operations-agent
    const delegateButtons = screen.getAllByRole('button', { name: '指派 AI' })
    fireEvent.click(delegateButtons[delegateButtons.length - 1])
    fireEvent.click(
      await screen.findByRole('button', { name: '创建并派发任务' })
    )
    await waitFor(() =>
      expect(delegateItem).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            todoId: 'todo-ops',
            agentSlug: 'platform-operations-agent',
          }),
        },
      })
    )
  }, 15000)

  it('shows both history output drawer and conversation entries for scheduled automations', async () => {
    const onOpenRun = jest.fn()
    const fixture = {
      ...buildFixture(),
      automations: [
        {
          id: 'codex:daily-brief',
          source: 'codex',
          editable: false,
          threadKey: 'run:run-codex-1',
          name: '每日综合早报',
          tool: 'codex',
          enabled: true,
          status: 'ACTIVE',
          schedule: {
            kind: 'DAILY',
            hour: 10,
            minute: 0,
            weekdays: [],
            summary: '每天 10:00',
          },
        },
      ],
    }
    const outputs = [
      {
        id: 'native:codex:1',
        title: '每日早报 | 2026-12-29',
        preview: '今日重点摘要',
        content: '## 每日早报\n今日内容正文。',
        status: 'COMPLETED',
        origin: 'native',
        tool: 'codex',
        createdAt: '2026-12-29T02:00:00.000Z',
        threadKey: 'run:run-codex-1',
        runId: 'run-codex-1',
        taskId: 'task-1',
      },
    ]

    setupMocks()
    useQuery.mockImplementation((doc) => {
      const op = doc?.definitions?.[0]?.name?.value
      if (op === 'AutomationOutputs') {
        return {
          data: { automationOutputs: outputs },
          loading: false,
          error: null,
          refetch: jest.fn().mockResolvedValue({ data: {} }),
        }
      }
      return {
        data: fixture,
        loading: false,
        refetch: jest.fn().mockResolvedValue({ data: {} }),
      }
    })

    render(
      <CalendarWorkspace
        agents={[{ slug: 'main-agent', name: '数字总经理' }]}
        onOpenRun={onOpenRun}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '对话' }))
    expect(onOpenRun).toHaveBeenCalledWith('run-codex-1')

    fireEvent.click(screen.getByRole('button', { name: '历史输出' }))
    await waitFor(() =>
      expect(screen.getByTestId('md-preview')).toHaveTextContent(
        '今日内容正文。'
      )
    )
  }, 15000)
})
