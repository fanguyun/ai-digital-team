import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import { parseAssistantReply } from './scenarioMessageFormat'
import ScenarioWorkspace from './ScenarioWorkspace'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}))

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => (
    <div data-testid="scenario-markdown">{content}</div>
  ),
}))

jest.mock('src/components/RunbookCenter/RunbookCenter', () => ({
  __esModule: true,
  default: ({ openRunbookId }) => (
    <div data-testid="embedded-runbook-center">
      K8s RunbookCenter {openRunbookId || ''}
    </div>
  ),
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

const agents = [
  { slug: 'main-agent', name: '数字总经理' },
  { slug: 'platform-operations-agent', name: '平台与运维工程师' },
  { slug: 'project-manager-agent', name: '项目管理' },
]

const scenarios = [
  {
    id: 's1',
    key: 'main-chat',
    name: '主聊天',
    description: '数字总机',
    greeting: '你好，想先推进什么？',
    placeholder: '先帮我看下本周进展',
    icon: 'sparkles',
    kind: 'CHAT_AGENT',
    agentSlug: 'main-agent',
    defaultTool: 'codex',
    defaultProjectId: null,
    workflowTemplateKey: null,
    systemPrompt: '你是数字总机',
    quickActions: [
      {
        id: 'q1',
        label: '梳理今日重点',
        prompt: '请梳理今日重点',
        kind: 'prompt',
      },
    ],
    readOnly: false,
    builtin: true,
    sortOrder: 10,
    lastMessagePreview: null,
    lastActivityAt: null,
    activeTaskCount: 0,
  },
  {
    id: 's2',
    key: 'k8s-ops',
    name: '运维助手（K8s）',
    description: '镜像部署校验、只读日志分析与健康简报',
    greeting: '你好，这里是运维助手。',
    placeholder: '分析线上服务异常重启',
    icon: 'rocket',
    kind: 'OPS_K8S',
    agentSlug: 'platform-operations-agent',
    defaultTool: 'codex',
    defaultProjectId: null,
    workflowTemplateKey: null,
    systemPrompt: '默认只读诊断',
    quickActions: [
      { id: 'ops-1', label: '镜像部署与校验', prompt: '', kind: 'k8s-deploy' },
    ],
    readOnly: true,
    builtin: true,
    sortOrder: 20,
    lastMessagePreview: null,
    lastActivityAt: null,
    activeTaskCount: 0,
  },
]

const projectThreads = [
  {
    projectId: 'p1',
    projectKey: 'flock',
    projectName: 'Flock',
    defaultBranch: 'main',
    gitValid: true,
    platforms: ['codex'],
    threadKey: 'project:p1',
    lastMessagePreview: null,
    lastActivityAt: null,
    activeTaskCount: 0,
  },
]

const setupMocks = (mutations = {}, workspaceOverride = null) => {
  const defaultMutation = () => jest.fn().mockResolvedValue({ data: {} })
  const mutationMap = {
    SaveScenario: mutations.SaveScenario || defaultMutation(),
    DeleteScenario: mutations.DeleteScenario || defaultMutation(),
    SendScenarioMessage: mutations.SendScenarioMessage || defaultMutation(),
    ClearScenarioThread: mutations.ClearScenarioThread || defaultMutation(),
  }

  useQuery.mockImplementation((query, options) => {
    const op = query.definitions[0].name.value
    if (op === 'ScenarioWorkspaceData') {
      return {
        data: {
          scenarioWorkspace: workspaceOverride || { scenarios, projectThreads },
          workspaceProjects: [
            {
              id: 'p1',
              key: 'flock',
              name: 'Flock',
              defaultBranch: 'main',
              gitValid: true,
            },
          ],
          workflowTemplates: [
            { key: 'code-review', name: '代码审查', enabled: true },
          ],
        },
        loading: false,
        refetch: jest.fn().mockResolvedValue({}),
      }
    }
    if (op === 'ScenarioThreadData') {
      const threadKey = options?.variables?.threadKey || 'scenario:main-chat'
      const matched = scenarios.find((s) => `scenario:${s.key}` === threadKey)
      return {
        data: {
          scenarioThread: {
            threadKey,
            title: matched?.name || 'Flock',
            subtitle: matched?.description || '项目对话',
            greeting: matched?.greeting || '你好，项目已就绪。',
            placeholder: matched?.placeholder || '输入指令',
            projectId: matched?.defaultProjectId || null,
            projectName: matched ? null : 'Flock',
            scenario: matched || null,
            messages: [],
            tasks: [],
          },
        },
        loading: false,
        refetch: jest.fn().mockResolvedValue({}),
      }
    }
    return { data: undefined, loading: false, refetch: jest.fn() }
  })

  useMutation.mockImplementation((mutation) => {
    const op = mutation.definitions[0].name.value
    return [mutationMap[op] || defaultMutation(), { loading: false }]
  })

  return mutationMap
}

describe('ScenarioWorkspace', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders scenarios, project threads, greeting, and empty tasks hint', () => {
    setupMocks()
    render(<ScenarioWorkspace agents={agents} />)

    expect(screen.getAllByText('主聊天').length).toBeGreaterThan(0)
    expect(screen.getByText('运维助手（K8s）')).toBeInTheDocument()
    expect(screen.getByText('Flock')).toBeInTheDocument()
    expect(screen.getByText('你好，想先推进什么？')).toBeInTheDocument()
    expect(screen.getByText('还没有事项')).toBeInTheDocument()
  })

  it('switches the composer engine to DSH when selecting a DSH thread', () => {
    setupMocks(
      {},
      {
        scenarios,
        projectThreads,
        standaloneThreads: [
          {
            threadKey: 'thread:dsh-1',
            title: 'DSH 会话',
            projectId: null,
            source: 'scenario',
            platform: 'deepseek-harness',
            lastMessagePreview: '来自 DSH 的回复',
            lastActivityAt: new Date().toISOString(),
            activeTaskCount: 0,
            messageCount: 2,
          },
        ],
      }
    )
    render(<ScenarioWorkspace agents={agents} />)

    fireEvent.click(screen.getByRole('tab', { name: 'DSH' }))
    fireEvent.click(screen.getByTitle('DSH 会话'))

    expect(screen.getByRole('button', { name: '选择执行引擎与模式' })).toHaveTextContent('DSH · 自动')
    expect(screen.getByText('本机 · DSH')).toBeInTheDocument()
  })

  it('opens drawer to create a new custom scenario', async () => {
    const saveMock = jest.fn().mockResolvedValue({
      data: {
        saveScenario: { id: 's-new', key: 'custom-daily', name: '每日巡检' },
      },
    })
    setupMocks({ SaveScenario: saveMock })
    render(<ScenarioWorkspace agents={agents} />)

    fireEvent.click(screen.getByRole('button', { name: '添加自定义场景' }))
    expect(screen.getByText('新建场景')).toBeInTheDocument()

    const nameInput =
      screen.getByPlaceholderText('例如：发版前检查 / 报错排障助手')
    fireEvent.change(nameInput, { target: { value: '每日巡检' } })
    fireEvent.click(screen.getByRole('button', { name: '创建场景' }))

    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: expect.objectContaining({
            input: expect.objectContaining({
              name: '每日巡检',
            }),
          }),
        })
      )
    })
  }, 15000)

  it('fills placeholder on Tab and submits message via SendScenarioMessage', async () => {
    const sendMock = jest.fn().mockResolvedValue({ data: {} })
    setupMocks({ SendScenarioMessage: sendMock })
    render(<ScenarioWorkspace agents={agents} />)

    const textarea = screen.getByLabelText('输入场景对话指令')
    fireEvent.keyDown(textarea, { key: 'Tab' })
    expect(textarea).toHaveValue('先帮我看下本周进展')

    fireEvent.click(screen.getByRole('button', { name: '发送指令' }))
    await waitFor(() => {
      expect(sendMock).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            threadKey: 'scenario:main-chat',
            content: '先帮我看下本周进展',
            tool: 'codex',
          }),
        },
      })
    })
  })

  it('opens embedded K8s RunbookCenter drawer when openRunbookId is provided', async () => {
    setupMocks()
    render(<ScenarioWorkspace agents={agents} openRunbookId="rb-99" />)

    await waitFor(() => {
      expect(screen.getByTestId('embedded-runbook-center')).toHaveTextContent(
        'rb-99'
      )
    })
  })

  it('supports @ mention to override agentSlug for the next message', async () => {
    const sendMock = jest.fn().mockResolvedValue({ data: {} })
    setupMocks({ SendScenarioMessage: sendMock })
    render(<ScenarioWorkspace agents={agents} />)

    const textarea = screen.getByLabelText('输入场景对话指令')
    fireEvent.change(textarea, { target: { value: '@平台' } })

    const option = await screen.findByRole('option', {
      name: /平台与运维工程师/,
    })
    fireEvent.mouseDown(option)
    expect(screen.getByText('@平台与运维工程师')).toBeInTheDocument()

    fireEvent.change(textarea, { target: { value: '帮我查 pod 重启' } })
    fireEvent.click(screen.getByRole('button', { name: '发送指令' }))

    await waitFor(() => {
      expect(sendMock).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            content: '帮我查 pod 重启',
            agentSlug: 'platform-operations-agent',
          }),
        },
      })
    })
  })

  it('supports / command to override workflowTemplateKey for the next message', async () => {
    const sendMock = jest.fn().mockResolvedValue({ data: {} })
    setupMocks({ SendScenarioMessage: sendMock })
    render(<ScenarioWorkspace agents={agents} />)

    const textarea = screen.getByLabelText('输入场景对话指令')
    fireEvent.change(textarea, { target: { value: '/代码' } })

    const option = await screen.findByRole('option', {
      name: /代码审查/,
    })
    fireEvent.mouseDown(option)
    expect(screen.getByText('/代码审查')).toBeInTheDocument()

    fireEvent.change(textarea, { target: { value: '审查最近改动' } })
    fireEvent.click(screen.getByRole('button', { name: '发送指令' }))

    await waitFor(() => {
      expect(sendMock).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            content: '审查最近改动',
            workflowTemplateKey: 'code-review',
          }),
        },
      })
    })
  })

  it('picks local files via + menu and appends paths on send', async () => {
    const pickLocalFiles = jest
      .fn()
      .mockResolvedValue([{ path: '/tmp/notes.md', name: 'notes.md' }])
    window.flockDesktop = { pickLocalFiles }
    const sendMock = jest.fn().mockResolvedValue({ data: {} })
    setupMocks({ SendScenarioMessage: sendMock })

    try {
      render(<ScenarioWorkspace agents={agents} />)
      fireEvent.click(screen.getByRole('button', { name: '添加上下文或命令' }))
      const pickBtn = await screen.findByRole('button', {
        name: '选择本地文件…',
      })
      fireEvent.click(pickBtn)

      await waitFor(() => {
        expect(pickLocalFiles).toHaveBeenCalledTimes(1)
        expect(screen.getByText('notes.md')).toBeInTheDocument()
      })

      fireEvent.change(screen.getByLabelText('输入场景对话指令'), {
        target: { value: '帮我总结这份文档' },
      })
      fireEvent.click(screen.getByRole('button', { name: '发送指令' }))

      await waitFor(() => {
        expect(sendMock).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({
              content: expect.stringContaining('/tmp/notes.md'),
            }),
          },
        })
      })
    } finally {
      delete window.flockDesktop
    }
  })

  it('dedupes overlapping summary/output, extracts artifacts, and hides boilerplate', () => {
    const parsed = parseAssistantReply({
      msg: {
        role: 'assistant',
        content:
          '已基于事项「ai-skills · 测试」继续派发执行（codex），你可以随时在此追问或查看下方状态卡片。',
      },
      task: {
        status: 'DONE',
        latestRunPlatform: 'codex',
        latestSummary:
          '本次使用：未使用子 Agent；Skill：main-agent；原因：复核。\n**复核通过**：`main` 无改动。\nartifact: vault://reports/ai-skills/t1/3e41e138.md',
        latestOutput:
          '本次使用：未使用子 Agent；Skill：main-agent；原因：复核。\n**复核通过**：`main` 无改动。',
      },
    })

    expect(parsed.isRunningPlaceholder).toBe(false)
    expect(parsed.primaryMarkdown).toBe('**复核通过**：`main` 无改动。')
    expect(parsed.primaryMarkdown).not.toContain('已基于事项')
    expect(parsed.primaryMarkdown).not.toContain('artifact:')
    expect(parsed.reportMarkdown).toBeNull()
    expect(parsed.routingMeta).toBe(
      '本次使用：未使用子 Agent；Skill：main-agent；原因：复核。'
    )
    expect(parsed.artifacts).toEqual([
      {
        path: 'vault://reports/ai-skills/t1/3e41e138.md',
        label: '3e41e138.md',
      },
    ])
  })

  it('renders synced follow-up messages, markdown replies, artifact chips, and action bar', async () => {
    const onOpenTask = jest.fn()
    useQuery.mockImplementation((query) => {
      const op = query.definitions[0].name.value
      if (op === 'ScenarioWorkspaceData') {
        return {
          data: {
            scenarioWorkspace: { scenarios, projectThreads },
            workspaceProjects: [],
            workflowTemplates: [],
          },
          loading: false,
          refetch: jest.fn(),
        }
      }
      if (op === 'ScenarioThreadData') {
        return {
          data: {
            scenarioThread: {
              threadKey: 'scenario:main-chat',
              title: '主聊天',
              subtitle: '数字总机',
              greeting: '你好',
              placeholder: '输入指令',
              scenario: scenarios[0],
              projectId: null,
              projectName: null,
              messages: [
                {
                  id: 'u1',
                  threadKey: 'scenario:main-chat',
                  role: 'user',
                  content: '继续',
                  taskId: null,
                  source: null,
                  createdAt: '2026-12-25T05:00:00Z',
                },
                {
                  id: 'a1',
                  threadKey: 'scenario:main-chat',
                  role: 'assistant',
                  content:
                    '已基于事项「ai-skills · 测试」继续派发执行（codex）',
                  taskId: 't1',
                  tool: 'codex',
                  agentSlug: 'main-agent',
                  source: null,
                  createdAt: '2026-12-25T05:00:05Z',
                  task: {
                    id: 't1',
                    title: 'ai-skills · 测试',
                    status: 'DONE',
                    agentSlug: 'main-agent',
                    readOnly: true,
                    mode: 'auto',
                    latestRunPlatform: 'codex',
                    latestSummary:
                      '本次使用：未使用子 Agent\n**复核通过**：零修改。\nartifact: vault://reports/ai-skills/t1/report-1.md',
                    latestOutput: null,
                    artifactCount: 1,
                    workflowTemplateKey: null,
                    updatedAt: '2026-12-25T05:01:00Z',
                  },
                },
                {
                  id: 'u2',
                  threadKey: 'scenario:main-chat',
                  role: 'user',
                  content: '还有其他风险吗？',
                  taskId: 't1',
                  source: 'synced:codex',
                  createdAt: '2026-12-25T05:05:00Z',
                },
              ],
              tasks: [],
            },
          },
          loading: false,
          refetch: jest.fn(),
        }
      }
      return { data: {}, loading: false, refetch: jest.fn() }
    })
    useMutation.mockImplementation(() => [
      jest.fn().mockResolvedValue({ data: {} }),
      { loading: false },
    ])

    render(<ScenarioWorkspace agents={agents} onOpenTask={onOpenTask} />)
    expect(await screen.findByText('同步自 Codex')).toBeInTheDocument()
    expect(screen.getByTestId('scenario-markdown')).toHaveTextContent(
      '**复核通过**：零修改。'
    )
    expect(screen.getByText('report-1.md')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '复制' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '任务详情 · 1' }))
    expect(onOpenTask).toHaveBeenCalledWith('t1')
  })

  it('lists and sends messages with unregistered local:* projects from projectThreads', async () => {
    const sendMock = jest.fn().mockResolvedValue({ data: {} })
    const manyLocalProjects = [
      {
        projectId: 'local:game-web',
        projectKey: 'game-web',
        projectName: 'game-official-web',
        rootPath: '/Users/fan/game-official-web',
        defaultBranch: '',
        gitValid: false,
        platforms: ['codex'],
        threadKey: 'local-project:game-web',
        lastMessagePreview: null,
        lastActivityAt: null,
        activeTaskCount: 0,
        threads: [],
      },
      ...[1, 2, 3, 4, 5, 6].map((idx) => ({
        projectId: `local:extra-${idx}`,
        projectKey: `extra-${idx}`,
        projectName: `extra-proj-${idx}`,
        rootPath: `/Users/fan/extra-proj-${idx}`,
        defaultBranch: '',
        gitValid: false,
        platforms: ['codex'],
        threadKey: `local-project:extra-${idx}`,
        lastMessagePreview: null,
        lastActivityAt: null,
        activeTaskCount: 0,
        threads: [],
      })),
    ]

    useQuery.mockImplementation((query) => {
      const op = query.definitions[0].name.value
      if (op === 'ScenarioWorkspaceData') {
        return {
          data: {
            scenarioWorkspace: {
              scenarios,
              projectThreads: [...projectThreads, ...manyLocalProjects],
            },
            workspaceProjects: [
              {
                id: 'proj-1',
                key: 'digital-team',
                name: '个人数字团队',
                defaultBranch: 'main',
                gitValid: true,
              },
            ],
            workflowTemplates: [],
          },
          loading: false,
          refetch: jest.fn(),
        }
      }
      if (op === 'ScenarioThreadData') {
        return {
          data: {
            scenarioThread: {
              threadKey: 'scenario:main-chat',
              title: '主聊天',
              subtitle: '数字总机',
              greeting: '你好',
              placeholder: '输入指令',
              scenario: scenarios[0],
              projectId: null,
              projectName: null,
              messages: [],
              tasks: [],
            },
          },
          loading: false,
          refetch: jest.fn(),
        }
      }
      return { data: {}, loading: false, refetch: jest.fn() }
    })
    useMutation.mockImplementation(() => [sendMock, { loading: false }])

    render(<ScenarioWorkspace agents={agents} />)

    fireEvent.click(screen.getByRole('button', { name: '切换关联项目' }))
    const searchInput = await screen.findByLabelText('搜索工作区项目')
    fireEvent.change(searchInput, { target: { value: 'game-official' } })

    const pickerList = searchInput
      .closest('.is-project-picker')
      .querySelector('.scenario-popover-project-list')
    const localOption = within(pickerList).getByRole('button', {
      name: 'game-official-web',
    })
    fireEvent.click(localOption)

    const composer = screen.getByLabelText('输入场景对话指令')
    fireEvent.change(composer, { target: { value: '检查这个本地项目' } })
    fireEvent.click(screen.getByRole('button', { name: '发送指令' }))

    await waitFor(() => {
      expect(sendMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: expect.objectContaining({
              projectId: 'local:game-web',
              content: '检查这个本地项目',
            }),
          },
        })
      )
    })
  })
})
