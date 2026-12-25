jest.mock('src/lib/db', () => ({
  db: {
    scenario: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    scenarioMessage: {
      findMany: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    workspaceProject: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    task: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  },
}))

jest.mock('src/lib/roleEvaluationDispatch', () => ({
  resolveRepoRoot: () => '/repo',
  readTeamAgent: (slug: string) =>
    slug ? { slug, name: `Agent:${slug}` } : null,
}))

jest.mock('src/lib/artifactVault', () => ({
  isVaultPath: jest.fn(() => false),
  resolveVaultFile: jest.fn((p: string) => p),
  readVaultOrRepoText: jest.fn(() => '# 简报正文\n已完成检查。'),
}))

jest.mock('src/services/tasks/tasks', () => ({
  createTask: jest.fn(),
  dispatchTask: jest.fn(),
}))

jest.mock('src/lib/workflowRuntime', () => ({
  createResearchWorkflow: jest.fn(),
  startWorkflow: jest.fn(),
}))

jest.mock('src/lib/roleEvaluationSessions', () => ({
  readThreadMessages: jest.fn(async () => []),
  sessionIdFromLog: jest.fn(() => null),
}))

jest.mock('src/lib/sessionTrace', () => ({
  parseSessionReference: jest.fn((ref: string | null | undefined) => {
    if (!ref) return { sessionId: '' }
    const parts = ref.split(':')
    if (parts[0] === 'codex-task' && parts[1]) {
      return { sessionId: parts[1], platform: 'codex' }
    }
    if (parts[0] === 'task' && parts.length >= 3) {
      return { sessionId: parts.slice(2).join(':') }
    }
    return { sessionId: '' }
  }),
  isInjectedUserMessage: jest.fn(
    (role: string, content: string) =>
      role === 'user' && /^#\s*AGENTS\.md instructions/.test(content)
  ),
  readSessionTurnTrace: jest.fn(async () => ({
    source: 'codex',
    messages: [],
    tools: [
      {
        name: 'read_file',
        detail: 'api/src/index.ts',
        result: '',
        resultTruncated: false,
        redacted: false,
        createdAt: new Date(),
      },
    ],
    truncated: false,
  })),
}))

import { db } from 'src/lib/db'
import { readThreadMessages } from 'src/lib/roleEvaluationSessions'
import { createResearchWorkflow, startWorkflow } from 'src/lib/workflowRuntime'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

import {
  deleteScenario,
  ensureBuiltinScenarios,
  saveScenario,
  scenarioThread,
  scenarioWorkspace,
  sendScenarioMessage,
} from './scenarios'

const makeScenarioRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'sc-1',
  key: 'main-chat',
  name: '主聊天',
  description: '数字总机',
  greeting: '你好',
  placeholder: '输入目标',
  icon: 'sparkles',
  kind: 'CHAT_AGENT',
  agentSlug: 'main-agent',
  defaultTool: 'codex',
  defaultProjectId: null,
  workflowTemplateKey: null,
  systemPrompt: '你是数字总机',
  quickActionsJson: '[]',
  readOnly: false,
  builtin: true,
  sortOrder: 10,
  createdAt: new Date('2026-12-25T00:00:00Z'),
  updatedAt: new Date('2026-12-25T00:00:00Z'),
  ...overrides,
})

describe('scenarios service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('lazily seeds the 4 built-in scenarios without overwriting existing ones', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(
      makeScenarioRow({ key: 'main-chat' })
    )
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(null)
    ;(db.scenario.create as jest.Mock).mockImplementation(async ({ data }) => ({
      id: `id-${data.key}`,
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }))

    await ensureBuiltinScenarios()

    expect(db.scenario.create).toHaveBeenCalledTimes(3)
    const createdKeys = (db.scenario.create as jest.Mock).mock.calls.map(
      ([arg]) => arg.data.key
    )
    expect(createdKeys).toEqual(['k8s-ops', 'project-briefing', 'code-review'])
  })

  it('returns scenarios and project threads in scenarioWorkspace', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(makeScenarioRow())
    ;(db.scenario.findMany as jest.Mock).mockResolvedValue([makeScenarioRow()])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'proj-1',
        key: 'flock',
        name: 'Flock',
        defaultBranch: 'main',
      },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([
      {
        threadKey: 'scenario:main-chat',
        content: '帮我看一下今天重点',
        taskId: 'task-1',
        createdAt: new Date('2026-12-25T03:00:00Z'),
      },
    ])
    ;(db.task.findMany as jest.Mock).mockResolvedValue([
      { id: 'task-1', status: 'RUNNING' },
    ])

    const result = await scenarioWorkspace()
    expect(result.scenarios).toHaveLength(1)
    expect(result.scenarios[0].activeTaskCount).toBe(1)
    expect(result.scenarios[0].lastMessagePreview).toBe('帮我看一下今天重点')
    expect(result.projectThreads[0].threadKey).toBe('project:proj-1')
  })

  it('creates, updates, and deletes custom scenarios while protecting built-ins', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(null)
    ;(db.scenario.create as jest.Mock).mockImplementation(async ({ data }) => ({
      id: 'sc-custom',
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    }))

    const created = await saveScenario({
      input: {
        key: 'daily-digest',
        name: '每日简报',
        description: '汇总每天交付',
        agentSlug: 'project-manager-agent',
        quickActions: [
          { label: '生成日报', prompt: '生成今日日报', kind: 'prompt' },
        ],
      },
    })
    expect(created.key).toBe('daily-digest')
    expect(created.builtin).toBe(false)
    expect(created.quickActions).toHaveLength(1)

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(
      makeScenarioRow({ id: 'sc-custom', key: 'daily-digest', builtin: false })
    )
    ;(db.scenario.update as jest.Mock).mockImplementation(async ({ data }) =>
      makeScenarioRow({
        id: 'sc-custom',
        key: 'daily-digest',
        builtin: false,
        ...data,
      })
    )
    const updated = await saveScenario({
      input: { id: 'sc-custom', name: '每日工作简报', agentSlug: 'main-agent' },
    })
    expect(updated.name).toBe('每日工作简报')

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(
      makeScenarioRow({ id: 'sc-builtin', builtin: true })
    )
    await expect(deleteScenario({ id: 'sc-builtin' })).rejects.toThrow(
      '内置场景不可删除'
    )

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(
      makeScenarioRow({ id: 'sc-custom', builtin: false })
    )
    ;(db.scenario.delete as jest.Mock).mockResolvedValueOnce({})
    await expect(deleteScenario({ id: 'sc-custom' })).resolves.toBe(true)
  })

  it('creates and dispatches a task with scenario prompt and history', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(makeScenarioRow())
    ;(db.scenarioMessage.findMany as jest.Mock)
      .mockResolvedValueOnce([
        { role: 'user', content: '上一轮问题' },
        { role: 'assistant', content: '上一轮回答' },
      ])
      .mockResolvedValueOnce([
        {
          id: 'm1',
          threadKey: 'scenario:main-chat',
          scenarioId: 'sc-1',
          role: 'user',
          content: '继续拆解计划',
          taskId: null,
          runbookRunId: null,
          metaJson: '{}',
          createdAt: new Date(),
        },
        {
          id: 'm2',
          threadKey: 'scenario:main-chat',
          scenarioId: 'sc-1',
          role: 'assistant',
          content: '已接手并派发执行',
          taskId: 'task-new',
          runbookRunId: null,
          metaJson: '{"tool":"codex","agentSlug":"main-agent"}',
          createdAt: new Date(),
        },
      ])
      .mockResolvedValueOnce([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({ id: 'msg' })
    ;(createTask as jest.Mock).mockResolvedValue({ id: 'task-new' })
    ;(dispatchTask as jest.Mock).mockResolvedValue({ id: 'task-new' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'task-new',
        title: '主聊天 · 继续拆解计划',
        status: 'RUNNING',
        agentSlug: 'main-agent',
        readOnly: false,
        mode: 'auto',
        projectId: null,
        planPath: null,
        updatedAt: new Date(),
        project: null,
        workflow: null,
        artifacts: [
          {
            id: 'art-1',
            path: 'docs/reports/brief.md',
            kind: 'report',
            label: '简报',
            lastRunId: 'run-1',
          },
        ],
        runs: [
          {
            id: 'run-1',
            platform: 'codex',
            status: 'RUNNING',
            summary: '执行中',
            logPath: 'vault://logs/tasks/run-1.log',
            externalReference: 'codex-task:019c-abc',
          },
        ],
      },
    ])

    const thread = await sendScenarioMessage({
      input: {
        threadKey: 'scenario:main-chat',
        content: '继续拆解计划',
        tool: 'codex',
      },
    })

    expect(createTask).toHaveBeenCalledTimes(1)
    const brief = (createTask as jest.Mock).mock.calls[0][0].input.brief
    expect(brief).toContain('你是数字总机')
    expect(brief).toContain('上一轮问题')
    expect(brief).toContain('继续拆解计划')
    expect(dispatchTask).toHaveBeenCalledWith({
      id: 'task-new',
      tool: 'codex',
      mode: 'auto',
    })
    const taskQueryArg = (db.task.findMany as jest.Mock).mock.calls[0][0]
    expect(taskQueryArg.where.archivedAt).toBeNull()
    expect(taskQueryArg.include.runs.select).not.toHaveProperty('reportPath')
    expect(taskQueryArg.include.runs.select).toMatchObject({
      id: true,
      platform: true,
      status: true,
      summary: true,
      logPath: true,
      externalReference: true,
    })
    expect(thread.tasks).toHaveLength(1)
    expect(thread.tasks[0].latestRunExternalReference).toBe(
      'codex-task:019c-abc'
    )
    expect(thread.tasks[0].latestOutput).toContain('简报正文')
  })

  it('continues an existing task when continueTaskId is provided', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(makeScenarioRow())
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({ id: 'msg' })
    ;(db.task.findUnique as jest.Mock).mockResolvedValue({
      id: 'task-existing',
      title: '旧任务',
      workflow: null,
    })
    ;(dispatchTask as jest.Mock).mockResolvedValue({ id: 'task-existing' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])

    await sendScenarioMessage({
      input: {
        threadKey: 'scenario:main-chat',
        content: '第 2 点再深入查一下',
        continueTaskId: 'task-existing',
        tool: 'deepseek-harness',
      },
    })

    expect(createTask).not.toHaveBeenCalled()
    expect(dispatchTask).toHaveBeenCalledWith({
      id: 'task-existing',
      tool: 'deepseek-harness',
      mode: 'auto',
      note: '第 2 点再深入查一下',
    })
  })

  it('starts a workflow when sending a message in a WORKFLOW scenario', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(
      makeScenarioRow({
        id: 'sc-review',
        key: 'code-review',
        name: '代码审查',
        kind: 'WORKFLOW',
        agentSlug: 'qa-security-engineer-agent',
        workflowTemplateKey: 'code-review',
        readOnly: true,
      })
    )
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({ id: 'msg' })
    ;(createResearchWorkflow as jest.Mock).mockResolvedValue({
      id: 'wf-task-1',
    })
    ;(startWorkflow as jest.Mock).mockResolvedValue({ id: 'wf-task-1' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])

    await sendScenarioMessage({
      input: {
        threadKey: 'scenario:code-review',
        content: '审查最近一次改动',
        tool: 'codex',
      },
    })

    expect(createResearchWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({
        templateKey: 'code-review',
      })
    )
    expect(startWorkflow).toHaveBeenCalledWith({
      taskId: 'wf-task-1',
      version: 1,
      tool: 'codex',
    })
  })

  it('syncs follow-up turns from local agent sessions without duplicating on re-read', async () => {
    const store: Array<Record<string, unknown>> = [
      {
        id: 'm1',
        threadKey: 'scenario:main-chat',
        scenarioId: 'sc-1',
        role: 'user',
        content: '检查状态',
        taskId: null,
        runbookRunId: null,
        metaJson: '{}',
        createdAt: new Date('2026-12-25T05:00:00Z'),
      },
      {
        id: 'm2',
        threadKey: 'scenario:main-chat',
        scenarioId: 'sc-1',
        role: 'assistant',
        content: '已接手并派发执行',
        taskId: 'task-sync',
        runbookRunId: null,
        metaJson: '{"tool":"codex","agentSlug":"main-agent"}',
        createdAt: new Date('2026-12-25T05:00:05Z'),
      },
    ]

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(makeScenarioRow())
    ;(db.scenarioMessage.findMany as jest.Mock).mockImplementation(async () =>
      [...store].reverse()
    )
    ;(db.scenarioMessage.create as jest.Mock).mockImplementation(
      async ({ data }) => {
        const created = { id: `m-${store.length + 1}`, ...data }
        store.push(created)
        return created
      }
    )
    ;(db.task.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'task-sync',
        title: '检查状态',
        status: 'DONE',
        agentSlug: 'main-agent',
        readOnly: true,
        mode: 'auto',
        projectId: null,
        planPath: null,
        updatedAt: new Date('2026-12-25T05:01:00Z'),
        project: null,
        workflow: null,
        artifacts: [],
        runs: [
          {
            id: 'run-sync',
            platform: 'codex',
            status: 'COMPLETED',
            summary: '首轮总结',
            logPath: null,
            externalReference: 'codex-task:thread-sync-1',
          },
        ],
      },
    ])
    ;(readThreadMessages as jest.Mock).mockResolvedValue([
      {
        role: 'user',
        content: '# AGENTS.md instructions',
        createdAt: new Date('2026-12-25T05:00:00Z'),
      },
      {
        role: 'user',
        content: 'My request: 检查状态',
        createdAt: new Date('2026-12-25T05:00:01Z'),
      },
      {
        role: 'assistant',
        content: '首轮回复（应跳过）',
        createdAt: new Date('2026-12-25T05:00:30Z'),
      },
      {
        role: 'user',
        content: '本地客户端继续追问：有哪些风险？',
        createdAt: new Date('2026-12-25T05:05:00Z'),
      },
      {
        role: 'assistant',
        content: '风险清单：无高危变更。',
        createdAt: new Date('2026-12-25T05:05:20Z'),
      },
    ])

    const first = await scenarioThread({ threadKey: 'scenario:main-chat' })
    expect(db.scenarioMessage.create).toHaveBeenCalledTimes(2)
    expect(first.messages.map((m) => m.content)).toContain(
      '本地客户端继续追问：有哪些风险？'
    )
    expect(first.messages.map((m) => m.content)).toContain(
      '风险清单：无高危变更。'
    )
    expect(first.messages.map((m) => m.content)).not.toContain(
      '首轮回复（应跳过）'
    )
    expect(
      first.messages.find((m) => m.content === '风险清单：无高危变更。')?.source
    ).toBe('synced:codex')

    // Second read should deduplicate by syncKey
    const second = await scenarioThread({ threadKey: 'scenario:main-chat' })
    expect(db.scenarioMessage.create).toHaveBeenCalledTimes(2)
    expect(second.messages).toHaveLength(first.messages.length)
  })
})
