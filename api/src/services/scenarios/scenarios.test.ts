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
    taskRun: {
      findMany: jest.fn(),
    },
    calendarTodo: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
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

jest.mock('src/lib/localKnowledge', () => ({
  searchLocalKnowledgeForPrompt: jest.fn(() => []),
}))

jest.mock('src/services/tasks/tasks', () => ({
  createTask: jest.fn(),
  dispatchTask: jest.fn(),
}))

jest.mock('src/lib/gitWorktree', () => ({
  probeGitRepository: jest.fn(),
}))

jest.mock('src/services/workspaceProjects/workspaceProjects', () => ({
  createWorkspaceProject: jest.fn(),
}))

jest.mock('src/lib/workflowRuntime', () => ({
  createResearchWorkflow: jest.fn(),
  saveWorkflowTemplate: jest.fn(async () => ({ key: 'sc-custom' })),
  startWorkflow: jest.fn(),
}))

jest.mock('src/lib/roleEvaluationSessions', () => ({
  ...jest.requireActual('src/lib/roleEvaluationSessions'),
  readThreadMessages: jest.fn(async () => []),
  sessionIdFromLog: jest.fn(() => null),
}))

jest.mock('src/lib/sessionTrace', () => {
  const actual = jest.requireActual('src/lib/sessionTrace')
  return {
    ...actual,
    parseSessionReference: jest.fn((ref: string | null | undefined) => {
      if (!ref) return { sessionId: '' }
      const parts = ref.split(':')
      if (parts[0] === 'codex-task' && parts[1]) {
        return { sessionId: parts[1], platform: 'codex' }
      }
      if (parts[0] === 'dsh-task' && parts[1]) {
        return { sessionId: parts[1], platform: 'dsh' }
      }
      if (parts[0] === 'agy-task' && parts[1]) {
        return { sessionId: parts[1], platform: 'antigravity' }
      }
      if (parts[0] === 'task' && parts.length >= 3) {
        return { sessionId: parts.slice(2).join(':') }
      }
      return { sessionId: '' }
    }),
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
  }
})

import fs from 'node:fs'

import { db } from 'src/lib/db'
import { probeGitRepository } from 'src/lib/gitWorktree'
import * as localAgentState from 'src/lib/localAgentState'
import { readThreadMessages } from 'src/lib/roleEvaluationSessions'
import {
  createResearchWorkflow,
  saveWorkflowTemplate,
  startWorkflow,
} from 'src/lib/workflowRuntime'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'
import { createWorkspaceProject } from 'src/services/workspaceProjects/workspaceProjects'

import {
  deleteScenario,
  ensureBuiltinScenarios,
  parseThreadKey,
  renderTemplatePrompt,
  saveScenario,
  scenarioScheduledDigests,
  scenarioThread,
  scenarioWorkspace,
  sendScenarioMessage,
  sweepScheduledScenarios,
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
  templateConfigJson: '{}',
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

  it('skips DSH system-reminder messages on sync and hides legacy synced reminders on read', async () => {
    const store = [
      {
        id: 'm-1',
        threadKey: 'scenario:main-chat',
        scenarioId: 'sc-1',
        role: 'user',
        content: '测试',
        taskId: 'task-dsh',
        runbookRunId: null,
        metaJson: '{"tool":"deepseek-harness","agentSlug":"main-agent"}',
        createdAt: new Date('2026-12-30T03:00:00Z'),
      },
      {
        id: 'm-legacy-junk',
        threadKey: 'scenario:main-chat',
        scenarioId: 'sc-1',
        role: 'user',
        content:
          '<system-reminder>\nThe following workspace instructions may be relevant...',
        taskId: 'task-dsh',
        runbookRunId: null,
        metaJson:
          '{"tool":"deepseek-harness","agentSlug":"main-agent","source":"synced:deepseek-harness","syncKey":"legacy-1"}',
        createdAt: new Date('2026-12-30T03:00:02Z'),
      },
      {
        id: 'm-legacy-valid',
        threadKey: 'scenario:main-chat',
        scenarioId: 'sc-1',
        role: 'assistant',
        content: '这是一条正常的同步回复',
        taskId: 'task-dsh',
        runbookRunId: null,
        metaJson:
          '{"tool":"deepseek-harness","agentSlug":"main-agent","source":"synced:deepseek-harness","syncKey":"legacy-2"}',
        createdAt: new Date('2026-12-30T03:00:03Z'),
      },
    ]

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue(makeScenarioRow())
    ;(db.scenarioMessage.findMany as jest.Mock).mockImplementation(async () =>
      [...store].reverse()
    )
    ;(db.scenarioMessage.create as jest.Mock).mockClear()
    ;(db.task.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'task-dsh',
        title: '测试',
        status: 'FAILED',
        agentSlug: 'main-agent',
        readOnly: true,
        mode: 'auto',
        projectId: null,
        planPath: null,
        updatedAt: new Date('2026-12-30T03:01:00Z'),
        project: null,
        workflow: null,
        artifacts: [],
        runs: [
          {
            id: 'run-dsh',
            platform: 'deepseek-harness',
            status: 'FAILED',
            summary: '401 quota error',
            logPath: null,
            externalReference: 'dsh-task:session-dsh-1:1',
          },
        ],
      },
    ])
    ;(readThreadMessages as jest.Mock).mockResolvedValue([
      {
        role: 'user',
        content: 'My request: 测试',
        createdAt: new Date('2026-12-30T03:00:00Z'),
      },
      {
        role: 'user',
        content:
          '<system-reminder>\nInstructions from: ~/.dsh/AGENTS.md\n</system-reminder>',
        createdAt: new Date('2026-12-30T03:00:01Z'),
      },
      {
        role: 'user',
        content: '<system-reminder>\nTruncated workspace instructions...',
        createdAt: new Date('2026-12-30T03:00:02Z'),
      },
      {
        role: 'assistant',
        content: '不应被误判为外部回合的回复',
        createdAt: new Date('2026-12-30T03:00:03Z'),
      },
    ])

    const thread = await scenarioThread({ threadKey: 'scenario:main-chat' })
    expect(db.scenarioMessage.create).not.toHaveBeenCalled()
    expect(thread.messages.map((m) => m.content)).toEqual([
      '测试',
      '这是一条正常的同步回复',
    ])
  })

  it('renders template placeholders and appends unreferenced parameter values', () => {
    const rendered = renderTemplatePrompt(
      '请审查 PR {{pr}} 的变更',
      [
        {
          key: 'pr',
          label: 'PR 编号',
          type: 'text',
          placeholder: '',
          defaultValue: '',
          options: [],
          required: true,
        },
        {
          key: 'focus',
          label: '重点关注',
          type: 'text',
          placeholder: '',
          defaultValue: '安全与回归',
          options: [],
          required: false,
        },
      ],
      { pr: '#42', focus: '鉴权与性能' }
    )
    expect(rendered).toContain('请审查 PR #42 的变更')
    expect(rendered).toContain('## 参数输入')
    expect(rendered).toContain('- 重点关注：鉴权与性能')
  })

  it('enforces READ_ONLY guardrail and REQUIRE_CONFIRM guardrail on sendScenarioMessage', async () => {
    const roRow = makeScenarioRow({
      key: 'ro-guard',
      readOnly: false,
      templateConfigJson: JSON.stringify({
        guardrailMode: 'READ_ONLY',
        confirmNotice: '',
        parameters: [],
        agentChain: [],
      }),
    })
    const confirmRow = makeScenarioRow({
      key: 'confirm-guard',
      templateConfigJson: JSON.stringify({
        guardrailMode: 'REQUIRE_CONFIRM',
        confirmNotice: '涉及发版操作，请确认目标版本',
        parameters: [],
        agentChain: [],
      }),
    })
    ;(db.scenario.findUnique as jest.Mock).mockImplementation(
      async ({ where }: { where: { key?: string } }) => {
        if (where.key === 'ro-guard') return roRow
        if (where.key === 'confirm-guard') return confirmRow
        return makeScenarioRow({ key: where.key })
      }
    )
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({})
    ;(createTask as jest.Mock).mockResolvedValueOnce({ id: 'task-ro-1' })
    ;(dispatchTask as jest.Mock).mockResolvedValueOnce({ id: 'task-ro-1' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])

    await sendScenarioMessage({
      input: {
        threadKey: 'scenario:ro-guard',
        content: '检查改动',
        readOnly: false,
      },
    })
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({ readOnly: true }),
      })
    )

    await expect(
      sendScenarioMessage({
        input: {
          threadKey: 'scenario:confirm-guard',
          content: '执行发版前检查',
        },
      })
    ).rejects.toThrow('涉及发版操作，请确认目标版本')
  })

  it('syncs multi-agent chain into workflow template on saveScenario and launches it on send', async () => {
    const chainConfigJson = JSON.stringify({
      guardrailMode: 'READ_ONLY',
      confirmNotice: '',
      parameters: [],
      agentChain: [
        {
          agentSlug: 'research-knowledge-agent',
          name: '变更调研',
          goal: '梳理改动范围',
        },
        {
          agentSlug: 'qa-security-engineer-agent',
          name: '安全审查',
          goal: '按严重级别输出风险',
        },
      ],
    })
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(null)
    ;(db.scenario.create as jest.Mock).mockImplementationOnce(
      async ({ data }) =>
        makeScenarioRow({
          id: 'sc-chain-1',
          ...data,
          builtin: false,
        })
    )

    const saved = await saveScenario({
      input: {
        key: 'pr-deep-review',
        name: 'PR 深度审查',
        agentSlug: 'main-agent',
        defaultTool: 'codex',
        templateConfig: {
          guardrailMode: 'READ_ONLY',
          parameters: [],
          agentChain: [
            {
              agentSlug: 'research-knowledge-agent',
              name: '变更调研',
              goal: '梳理改动范围',
            },
            {
              agentSlug: 'qa-security-engineer-agent',
              name: '安全审查',
              goal: '按严重级别输出风险',
            },
          ],
        },
      },
    })

    expect(saveWorkflowTemplate).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          key: 'sc-pr-deep-review',
          steps: expect.arrayContaining([
            expect.objectContaining({
              key: 'step1',
              agentSlug: 'research-knowledge-agent',
            }),
            expect.objectContaining({
              key: 'step2',
              agentSlug: 'qa-security-engineer-agent',
              inputFrom: ['step1'],
            }),
          ]),
        }),
      })
    )
    expect(saved.workflowTemplateKey).toBe('sc-pr-deep-review')
    expect(saved.readOnly).toBe(true)

    const chainRow = makeScenarioRow({
      id: 'sc-chain-1',
      key: 'pr-deep-review',
      workflowTemplateKey: 'sc-pr-deep-review',
      templateConfigJson: chainConfigJson,
    })
    ;(db.scenario.findUnique as jest.Mock).mockImplementation(
      async ({ where }: { where: { key?: string } }) =>
        where.key === 'pr-deep-review'
          ? chainRow
          : makeScenarioRow({ key: where.key })
    )
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({})
    ;(createResearchWorkflow as jest.Mock).mockResolvedValueOnce({
      id: 'wf-chain-1',
    })
    ;(startWorkflow as jest.Mock).mockResolvedValueOnce({ id: 'wf-chain-1' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])

    await sendScenarioMessage({
      input: {
        threadKey: 'scenario:pr-deep-review',
        content: '审查当前 PR',
      },
    })
    expect(createResearchWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ templateKey: 'sc-pr-deep-review' })
    )
    expect(startWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: 'wf-chain-1' })
    )
  })

  it('rejects enabling schedule on non-read-only scenarios', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(null)
    await expect(
      saveScenario({
        input: {
          key: 'write-cron',
          name: '可写定时',
          agentSlug: 'main-agent',
          readOnly: false,
          templateConfig: {
            guardrailMode: 'NONE',
            parameters: [],
            agentChain: [],
            schedule: {
              enabled: true,
              frequency: 'DAILY',
              hour: 9,
              minute: 0,
              prompt: '自动巡检',
            },
          },
        },
      })
    ).rejects.toThrow('仅只读场景支持开启定时巡检')
  })

  it('sweeps due read-only scheduled scenarios once and dispatches due todos', async () => {
    const now = new Date('2026-12-26T09:30:00')
    const scheduledRow = makeScenarioRow({
      id: 'sc-sched-1',
      key: 'morning-brief',
      name: '早间简报',
      readOnly: true,
      templateConfigJson: JSON.stringify({
        guardrailMode: 'READ_ONLY',
        confirmNotice: '',
        parameters: [],
        agentChain: [],
        schedule: {
          enabled: true,
          frequency: 'DAILY',
          hour: 9,
          minute: 0,
          weekday: 1,
          intervalHours: 6,
          prompt: '生成今日只读早间简报',
          lastRunAt: null,
          lastRunKey: null,
        },
      }),
    })
    ;(db.scenario.findMany as jest.Mock).mockResolvedValueOnce([scheduledRow])
    ;(db.scenario.findUnique as jest.Mock).mockImplementation(
      async ({ where }: { where: { key?: string } }) =>
        where.key === 'morning-brief'
          ? scheduledRow
          : makeScenarioRow({ key: where.key })
    )
    ;(db.scenario.update as jest.Mock).mockResolvedValue(scheduledRow)
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({})
    ;(createTask as jest.Mock)
      .mockResolvedValueOnce({ id: 'task-sched-1' })
      .mockResolvedValueOnce({ id: 'task-todo-1' })
    ;(dispatchTask as jest.Mock).mockResolvedValue({})
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(db.calendarTodo.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'todo-due-1',
        title: '检查线上健康',
        notes: '关注 5xx',
        projectId: null,
        autoDispatchScenarioKey: 'morning-brief',
      },
    ])
    ;(db.calendarTodo.updateMany as jest.Mock).mockResolvedValueOnce({
      count: 1,
    })
    ;(db.calendarTodo.update as jest.Mock).mockResolvedValueOnce({})

    const first = await sweepScheduledScenarios({ now })
    expect(first).toEqual({
      scenarioTriggered: 1,
      fallbackTriggered: 0,
      todoTriggered: 1,
    })
    expect(db.scenario.update).toHaveBeenCalledTimes(1)
    expect(db.calendarTodo.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'todo-due-1', status: 'TODO' }),
        data: { status: 'DELEGATED' },
      })
    )

    // Second tick in the same daily bucket must dedupe
    const alreadyRanRow = makeScenarioRow({
      ...scheduledRow,
      templateConfigJson: JSON.stringify({
        guardrailMode: 'READ_ONLY',
        confirmNotice: '',
        parameters: [],
        agentChain: [],
        schedule: {
          enabled: true,
          frequency: 'DAILY',
          hour: 9,
          minute: 0,
          weekday: 1,
          intervalHours: 6,
          prompt: '生成今日只读早间简报',
          lastRunAt: now.toISOString(),
          lastRunKey: 'daily:2026-12-26:9:0',
        },
      }),
    })
    ;(db.scenario.findMany as jest.Mock).mockResolvedValueOnce([alreadyRanRow])
    ;(db.calendarTodo.findMany as jest.Mock).mockResolvedValueOnce([])

    const second = await sweepScheduledScenarios({ now })
    expect(second).toEqual({
      scenarioTriggered: 0,
      fallbackTriggered: 0,
      todoTriggered: 0,
    })
  })

  it('dispatches AUTOMATION kind schedules on matching weekdays and hides them from scenarioWorkspace', async () => {
    // 2026-12-28 is Monday (getDay() === 1)
    const monday = new Date('2026-12-28T10:05:00')
    const automationRow = makeScenarioRow({
      id: 'sc-auto-1',
      key: 'auto-weekday-check',
      name: '工作日早间巡检',
      kind: 'AUTOMATION',
      defaultTool: 'deepseek-harness',
      agentSlug: 'platform-operations-agent',
      defaultProjectId: 'proj-1',
      readOnly: false,
      templateConfigJson: JSON.stringify({
        guardrailMode: 'NONE',
        confirmNotice: '',
        parameters: [],
        agentChain: [],
        schedule: {
          enabled: true,
          frequency: 'WEEKLY',
          hour: 10,
          minute: 0,
          weekday: 1,
          weekdays: [1, 3, 5],
          intervalHours: 6,
          skills: ['base-guidelines'],
          prompt: '执行工作日巡检',
          lastRunAt: null,
          lastRunKey: null,
        },
      }),
    })
    ;(db.scenario.findMany as jest.Mock).mockResolvedValueOnce([automationRow])
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(automationRow)
    ;(db.scenario.update as jest.Mock).mockResolvedValueOnce(automationRow)
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({})
    ;(db.workspaceProject.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'proj-1',
      key: 'demo',
      name: 'Demo',
    })
    ;(createTask as jest.Mock).mockResolvedValueOnce({ id: 'task-auto-1' })
    ;(dispatchTask as jest.Mock).mockResolvedValue({})
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(db.calendarTodo.findMany as jest.Mock).mockResolvedValueOnce([])

    const res = await sweepScheduledScenarios({ now: monday })
    expect(res).toEqual({
      scenarioTriggered: 1,
      fallbackTriggered: 0,
      todoTriggered: 0,
    })
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          agentSlug: 'platform-operations-agent',
          projectId: 'proj-1',
          readOnly: false,
          brief: expect.stringContaining('base-guidelines'),
        }),
      })
    )
    expect(dispatchTask).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'task-auto-1',
        tool: 'deepseek-harness',
      })
    )

    // Verify scenarioWorkspace excludes AUTOMATION kind rows
    ;(db.scenario.findMany as jest.Mock).mockResolvedValueOnce([
      makeScenarioRow({
        id: 'sc-normal',
        key: 'normal-chat',
        kind: 'CHAT_AGENT',
      }),
      automationRow,
    ])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValueOnce([])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([])
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValueOnce([])

    const ws = await scenarioWorkspace()
    expect(ws.scenarios.map((s) => s.key)).toEqual(['normal-chat'])
  })

  it('returns only unarchived scheduled/auto-dispatched scenario digests', async () => {
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'dg-1',
        taskId: 't-active',
        threadKey: 'scenario:morning-brief',
        role: 'assistant',
        content: '简报已派发',
        metaJson: JSON.stringify({
          actionLabel: '定时巡检',
          tool: 'codex',
          agentSlug: 'project-manager-agent',
        }),
        scenario: { name: '早间简报' },
        createdAt: new Date('2026-12-26T09:00:00Z'),
      },
      {
        id: 'dg-2',
        taskId: 't-archived',
        threadKey: 'scenario:morning-brief',
        role: 'assistant',
        content: '旧简报',
        metaJson: JSON.stringify({ actionLabel: '定时巡检' }),
        scenario: { name: '早间简报' },
        createdAt: new Date('2026-12-25T09:00:00Z'),
      },
      {
        id: 'dg-3',
        taskId: 't-todo',
        threadKey: 'scenario:ops-check',
        role: 'assistant',
        content: '待办触发已派发',
        metaJson: JSON.stringify({ actionLabel: '待办自动触发' }),
        scenario: { name: '运维检查' },
        createdAt: new Date('2026-12-26T08:00:00Z'),
      },
      {
        id: 'dg-skip',
        taskId: null,
        threadKey: 'scenario:main-chat',
        role: 'assistant',
        content: '普通回复提到定时巡检',
        metaJson: JSON.stringify({ actionLabel: '普通指令' }),
        scenario: { name: '主聊天' },
        createdAt: new Date('2026-12-26T07:00:00Z'),
      },
    ])
    ;(db.task.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 't-active',
        title: '早间巡检结果',
        status: 'DONE',
        archivedAt: null,
        agentSlug: 'project-manager-agent',
        updatedAt: new Date('2026-12-26T09:05:00Z'),
        project: { name: 'Flock 客户端' },
        runs: [
          {
            id: 'run-dg-1',
            platform: 'codex',
            status: 'COMPLETED',
            summary: '今日无异常告警',
          },
        ],
      },
      {
        id: 't-archived',
        title: '已阅旧巡检',
        status: 'DONE',
        archivedAt: new Date('2026-12-25T10:00:00Z'),
        agentSlug: 'project-manager-agent',
        updatedAt: new Date('2026-12-25T10:00:00Z'),
        project: null,
        runs: [],
      },
    ])

    const digests = await scenarioScheduledDigests({ limit: 10 })
    expect(digests).toHaveLength(2)
    expect(digests[0]).toMatchObject({
      id: 'dg-1',
      scenarioName: '早间简报',
      title: '早间巡检结果',
      summary: '今日无异常告警',
      latestRunId: 'run-dg-1',
      projectName: 'Flock 客户端',
    })
    expect(digests[1]).toMatchObject({
      id: 'dg-3',
      actionLabel: '待办自动触发',
      scenarioName: '运维检查',
    })
  })

  it('injects matching local knowledge notes into composed task brief', async () => {
    const { searchLocalKnowledgeForPrompt } = require('src/lib/localKnowledge')
    ;(searchLocalKnowledgeForPrompt as jest.Mock).mockReturnValueOnce([
      {
        title: 'Flock 打包签名约定',
        path: 'vault://knowledge/flock-app/pack.md',
        excerpt: '本地打包采用 ad-hoc 签名。',
      },
    ])
    ;(db.scenario.findUnique as jest.Mock).mockImplementation(
      async ({ where }: { where: { key?: string } }) =>
        makeScenarioRow({ key: where.key || 'main-chat' })
    )
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({})
    ;(createTask as jest.Mock).mockResolvedValueOnce({ id: 'task-kb-1' })
    ;(dispatchTask as jest.Mock).mockResolvedValueOnce({})
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])

    await sendScenarioMessage({
      input: {
        threadKey: 'scenario:main-chat',
        content: '帮我检查打包签名流程',
      },
    })

    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          brief: expect.stringContaining('Flock 打包签名约定'),
        }),
      })
    )
  })

  it('parses project sub-threads and standalone thread keys and groups workspace threads', async () => {
    expect(parseThreadKey('project:p1')).toEqual({
      kind: 'project',
      threadKey: 'project:p1',
      projectId: 'p1',
      subId: null,
    })
    expect(parseThreadKey('project:p1:t-abc123')).toEqual({
      kind: 'project',
      threadKey: 'project:p1:t-abc123',
      projectId: 'p1',
      subId: 't-abc123',
    })
    expect(parseThreadKey('thread:t-solo')).toEqual({
      kind: 'thread',
      threadKey: 'thread:t-solo',
      subId: 't-solo',
    })
    expect(() => parseThreadKey('bad:key')).toThrow()

    ;(db.scenario.findMany as jest.Mock).mockResolvedValue([makeScenarioRow()])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([
      { id: 'p1', key: 'team', name: '个人数字团队', defaultBranch: 'main' },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock)
      .mockResolvedValueOnce([
        { threadKey: 'project:p1:t-1' },
        { threadKey: 'thread:t-solo' },
      ])
      .mockResolvedValueOnce([
        {
          threadKey: 'project:p1:t-1',
          role: 'assistant',
          content: '已核查登录超时',
          taskId: null,
          createdAt: new Date('2026-12-26T02:00:00.000Z'),
        },
        {
          threadKey: 'project:p1:t-1',
          role: 'user',
          content: '排查登录超时原因',
          taskId: null,
          createdAt: new Date('2026-12-26T01:55:00.000Z'),
        },
        {
          threadKey: 'thread:t-solo',
          role: 'user',
          content: '帮我写一份周报草稿',
          taskId: null,
          createdAt: new Date('2026-12-26T01:50:00.000Z'),
        },
      ])

    const ws = await scenarioWorkspace()
    expect(ws.projectThreads[0].threads).toHaveLength(1)
    expect(ws.projectThreads[0].threads[0].title).toBe('排查登录超时原因')
    expect(ws.standaloneThreads).toHaveLength(1)
    expect(ws.standaloneThreads[0].title).toBe('帮我写一份周报草稿')
    ;(db.scenarioMessage.findMany as jest.Mock)
      .mockResolvedValueOnce([
        {
          id: 'm-solo-1',
          threadKey: 'thread:t-solo',
          scenarioId: null,
          role: 'user',
          content: '帮我写一份周报草稿',
          taskId: null,
          runbookRunId: null,
          metaJson: '{}',
          createdAt: new Date('2026-12-26T01:50:00.000Z'),
        },
      ])
      .mockResolvedValueOnce([
        {
          threadKey: 'thread:t-solo',
          role: 'user',
          content: '帮我写一份周报草稿',
          taskId: null,
          createdAt: new Date('2026-12-26T01:50:00.000Z'),
        },
      ])
    const solo = await scenarioThread({ threadKey: 'thread:t-solo' })
    expect(solo.title).toBe('帮我写一份周报草稿')
    expect(solo.projectId).toBeNull()
  })

  it('merges deduplicated local Codex/AGY/DSH TaskRun threads into project and standalone lists', async () => {
    ;(db.scenario.findMany as jest.Mock).mockResolvedValue([makeScenarioRow()])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'p1',
        key: 'digital-team',
        name: '个人数字团队',
        repoPath: '/Users/fan/ai-digital-team',
        defaultBranch: 'main',
      },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock)
      .mockResolvedValueOnce([{ threadKey: 'project:p1:t-1' }])
      .mockResolvedValueOnce([
        {
          threadKey: 'project:p1:t-1',
          role: 'user',
          content: '工作台发起的任务',
          taskId: 'task-existing',
          createdAt: new Date('2026-12-26T01:00:00.000Z'),
        },
      ])
    ;(db.task.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'task-existing',
        status: 'COMPLETED',
        runs: [{ platform: 'codex' }],
      },
    ])
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'run-dup',
        title: '应被去重跳过',
        platform: 'codex',
        externalReference: 'codex-task:s-dup',
        status: 'COMPLETED',
        summary: '',
        taskId: 'task-existing',
        projectKey: 'digital-team',
        projectName: '个人数字团队',
        startedAt: new Date('2026-12-26T01:10:00.000Z'),
        updatedAt: new Date('2026-12-26T01:10:00.000Z'),
        task: { projectId: 'p1' },
      },
      {
        id: 'run-proj-2',
        title: '修复导航折叠抖动',
        platform: 'codex',
        externalReference: 'codex-task:s-proj',
        status: 'RUNNING',
        summary: '正在验证样式',
        taskId: null,
        projectKey: 'digital-team',
        projectName: '个人数字团队',
        startedAt: new Date('2026-12-26T03:00:00.000Z'),
        updatedAt: new Date('2026-12-26T03:05:00.000Z'),
        task: null,
      },
      {
        id: 'run-proj-1',
        title: '修复导航折叠抖动（旧轮）',
        platform: 'codex',
        externalReference: 'codex-task:s-proj',
        status: 'COMPLETED',
        summary: '',
        taskId: null,
        projectKey: 'digital-team',
        projectName: '个人数字团队',
        startedAt: new Date('2026-12-26T02:50:00.000Z'),
        updatedAt: new Date('2026-12-26T02:55:00.000Z'),
        task: null,
      },
      {
        id: 'run-other-repo',
        title: '外部项目排查',
        platform: 'antigravity',
        externalReference: 'antigravity:s-other',
        status: 'COMPLETED',
        summary: '已给出建议',
        taskId: null,
        projectKey: 'other-repo',
        projectName: '其他仓库',
        startedAt: new Date('2026-12-26T02:00:00.000Z'),
        updatedAt: new Date('2026-12-26T02:00:00.000Z'),
        task: null,
      },
      {
        id: 'run-dsh-discovered',
        title: '梳理商品埋点',
        platform: 'deepseek-harness',
        externalReference: 'dsh-task:s-gmc',
        status: 'COMPLETED',
        summary: 'DeepSeek Harness · game-master-console',
        taskId: null,
        projectKey: null,
        projectName: null,
        startedAt: new Date('2026-12-26T02:30:00.000Z'),
        updatedAt: new Date('2026-12-26T02:30:00.000Z'),
        task: null,
      },
      {
        id: 'run-solo',
        title: '无项目问答',
        platform: 'codex',
        externalReference: 'codex-task:s-solo',
        status: 'COMPLETED',
        summary: 'Codex',
        taskId: null,
        projectKey: null,
        projectName: null,
        startedAt: new Date('2026-12-26T01:40:00.000Z'),
        updatedAt: new Date('2026-12-26T01:40:00.000Z'),
        task: null,
      },
      {
        id: 'run-home-dir',
        title: '家目录临时问答',
        platform: 'codex',
        externalReference: 'codex-task:s-home',
        status: 'COMPLETED',
        summary: 'Codex · tmp',
        taskId: null,
        projectKey: null,
        projectName: null,
        startedAt: new Date('2026-12-26T01:30:00.000Z'),
        updatedAt: new Date('2026-12-26T01:30:00.000Z'),
        task: null,
      },
    ])

    const ws = await scenarioWorkspace()
    const projThreads = ws.projectThreads[0].threads
    expect(projThreads).toHaveLength(2)
    expect(projThreads[0]).toMatchObject({
      threadKey: 'run:run-proj-2',
      source: 'local-run',
      platform: 'codex',
      messageCount: 2,
      activeTaskCount: 1,
    })
    expect(projThreads[1]).toMatchObject({
      threadKey: 'project:p1:t-1',
      source: 'scenario',
      platform: 'codex',
    })

    const discoveredGmc = ws.projectThreads.find(
      (p) => p.projectId === 'local:game-master-console'
    )
    expect(discoveredGmc).toMatchObject({
      projectId: 'local:game-master-console',
      projectKey: 'game-master-console',
      projectName: 'game-master-console',
      gitValid: false,
      defaultBranch: '',
      threadKey: 'local-project:game-master-console',
    })
    expect(discoveredGmc?.threads).toHaveLength(1)
    expect(discoveredGmc?.threads[0]).toMatchObject({
      threadKey: 'run:run-dsh-discovered',
      projectId: null,
      platform: 'deepseek-harness',
    })

    const discoveredOther = ws.projectThreads.find(
      (p) => p.projectId === 'local:other-repo'
    )
    expect(discoveredOther).toMatchObject({
      projectId: 'local:other-repo',
      projectKey: 'other-repo',
      projectName: '其他仓库',
      gitValid: false,
    })
    expect(discoveredOther?.threads[0]).toMatchObject({
      threadKey: 'run:run-other-repo',
      projectId: null,
      platform: 'antigravity',
    })

    expect(ws.standaloneThreads.map((t) => t.threadKey)).toEqual([
      'run:run-solo',
      'run:run-home-dir',
    ])
  })

  it('merges authoritative Codex/DSH/AGY native projects and threads with cross-agent path dedup', async () => {
    ;(db.scenario.findMany as jest.Mock).mockResolvedValue([makeScenarioRow()])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'p1',
        key: 'digital-team',
        name: '个人数字团队',
        repoPath: '/Users/fan/ai-digital-team',
        defaultBranch: 'main',
      },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'run-codex-existing',
        title: '已有任务运行',
        platform: 'codex',
        externalReference: 'codex-task:cx-1',
        status: 'RUNNING',
        summary: 'Codex · wo-x',
        taskId: null,
        projectKey: null,
        projectName: null,
        startedAt: new Date('2026-12-29T01:00:00.000Z'),
        updatedAt: new Date('2026-12-29T02:00:00.000Z'),
        task: null,
      },
    ])

    const spy = jest
      .spyOn(localAgentState, 'loadAllNativeAgentStates')
      .mockReturnValueOnce({
        codex: {
          projects: [
            {
              platform: 'codex',
              name: 'account',
              rootPath: '/Users/fan/account',
              position: 0,
            },
            {
              platform: 'codex',
              name: 'books',
              rootPath: '/Users/fan/Downloads/books',
              position: 1,
            },
          ],
          threads: [
            {
              platform: 'codex',
              sessionId: 'cx-1',
              title: '独立提问（修正 wo-x）',
              summary: '摘要',
              cwdPath: '/Users/fan/Documents/Codex/2026-11-19/wo-x',
              projectPath: null,
              projectName: null,
              status: 'COMPLETED',
              startedAt: new Date('2026-12-29T01:00:00.000Z'),
              updatedAt: new Date('2026-12-29T02:00:00.000Z'),
              turnCount: 2,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: 500,
            },
            {
              platform: 'codex',
              sessionId: 'cx-acc',
              title: 'Codex 账号优化',
              summary: null,
              cwdPath: '/Users/fan/account',
              projectPath: '/Users/fan/account',
              projectName: 'account',
              status: 'COMPLETED',
              startedAt: new Date('2026-12-29T01:00:00.000Z'),
              updatedAt: new Date('2026-12-29T02:30:00.000Z'),
              turnCount: 1,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: 1200,
            },
          ],
        },
        dsh: {
          projects: [
            {
              platform: 'deepseek-harness',
              name: 'Account',
              rootPath: '/Users/fan/account',
              position: 0,
            },
          ],
          threads: [
            {
              platform: 'deepseek-harness',
              sessionId: 'dsh-acc',
              title: 'DSH 账号迁移',
              summary: null,
              cwdPath: '/Users/fan/account',
              projectPath: '/Users/fan/account',
              projectName: 'Account',
              status: 'COMPLETED',
              startedAt: new Date('2026-12-29T01:10:00.000Z'),
              updatedAt: new Date('2026-12-29T02:10:00.000Z'),
              turnCount: 4,
              inputTokens: 100,
              outputTokens: 50,
              cachedTokens: 0,
              totalTokens: 150,
            },
          ],
        },
        antigravity: {
          projects: [
            {
              platform: 'antigravity',
              name: 'ai-digital-team',
              rootPath: '/Users/fan/ai-digital-team',
              position: 0,
            },
          ],
          threads: [
            {
              platform: 'antigravity',
              sessionId: 'agy-team',
              title: 'AGY 侧栏对齐',
              summary: null,
              cwdPath: '/Users/fan/ai-digital-team',
              projectPath: '/Users/fan/ai-digital-team',
              projectName: 'ai-digital-team',
              status: 'RUNNING',
              startedAt: new Date('2026-12-29T02:40:00.000Z'),
              updatedAt: new Date('2026-12-29T02:50:00.000Z'),
              turnCount: 8,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: null,
            },
          ],
        },
      })

    try {
      const ws = await scenarioWorkspace()
      // Registered project picks up AGY native thread + platform
      const reg = ws.projectThreads.find((p) => p.projectId === 'p1')
      expect(reg?.platforms).toEqual(['antigravity'])
      expect(reg?.threads[0]).toMatchObject({
        threadKey: 'run:agy-session:agy-team',
        runId: 'agy-session:agy-team',
        projectId: 'p1',
        status: 'RUNNING',
        activeTaskCount: 1,
      })

      // Same path across Codex and DSH merges into one discovered project
      const acc = ws.projectThreads.find((p) => p.projectKey === 'account')
      expect(acc?.platforms.sort()).toEqual(['codex', 'deepseek-harness'])
      expect(acc?.threads.map((t) => t.runId)).toEqual([
        'codex-session:cx-acc',
        'dsh-session:dsh-acc',
      ])
      expect(acc?.threads[0].projectId).toBeNull()

      // Empty Codex project preserved with platform tag
      const books = ws.projectThreads.find((p) => p.projectKey === 'books')
      expect(books).toMatchObject({
        gitValid: false,
        platforms: ['codex'],
        threads: [],
      })

      // Existing TaskRun cx-1 relocated to standalone (no fake wo-x project)
      expect(
        ws.projectThreads.find((p) => p.projectKey === 'wo-x')
      ).toBeUndefined()
      expect(ws.standaloneThreads).toHaveLength(1)
      expect(ws.standaloneThreads[0]).toMatchObject({
        threadKey: 'run:run-codex-existing',
        runId: 'run-codex-existing',
        title: '独立提问（修正 wo-x）',
        activeTaskCount: 1,
        messageCount: 2,
      })
    } finally {
      spy.mockRestore()
    }
  })

  it('preserves FAILED status and native timestamp/order when merging a failed follow-up TaskRun', async () => {
    ;(db.scenario.findMany as jest.Mock).mockResolvedValue([makeScenarioRow()])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'run-dsh-failed',
        title: 'Strapi 模型方案',
        platform: 'deepseek-harness',
        externalReference: 'dsh-task:dsh-fail-1',
        status: 'FAILED',
        summary: 'session does not exist',
        taskId: 't-fail',
        projectKey: null,
        projectName: null,
        startedAt: new Date('2026-12-29T06:48:00.000Z'),
        updatedAt: new Date('2026-12-29T06:48:05.000Z'),
        task: null,
      },
    ])

    const nativeUpdated = new Date('2026-10-16T08:01:00.000Z')
    const spy = jest
      .spyOn(localAgentState, 'loadAllNativeAgentStates')
      .mockReturnValueOnce({
        codex: { projects: [], threads: [] },
        antigravity: { projects: [], threads: [] },
        dsh: {
          projects: [
            {
              platform: 'deepseek-harness',
              name: 'Game-official-website',
              rootPath: '/Users/fan/game-official-website',
              position: 7,
            },
          ],
          threads: [
            {
              platform: 'deepseek-harness',
              sessionId: 'dsh-fail-1',
              title: 'Strapi集合数据接口合并模型方案',
              summary: '原始摘要',
              cwdPath: '/Users/fan/game-official-website',
              projectPath: '/Users/fan/game-official-website',
              projectName: 'Game-official-website',
              status: 'COMPLETED',
              startedAt: nativeUpdated,
              updatedAt: nativeUpdated,
              turnCount: 2,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: null,
              nativeOrder: 3,
            },
          ],
        },
      })

    try {
      const ws = await scenarioWorkspace()
      const proj = ws.projectThreads.find(
        (p) => p.projectKey === 'game-official-website'
      )
      expect(proj?.nativePositions).toEqual({ 'deepseek-harness': 7 })
      expect(proj?.threads[0]).toMatchObject({
        runId: 'run-dsh-failed',
        status: 'FAILED',
        lastMessagePreview: 'session does not exist',
        lastActivityAt: nativeUpdated,
        nativeOrder: 3,
      })
    } finally {
      spy.mockRestore()
    }
  })

  it('deduplicates continued AGY runs sharing the same taskId and continuedFromSessionId', async () => {
    const t1 = new Date('2026-12-29T01:00:00.000Z')
    const t2 = new Date('2026-12-29T02:00:00.000Z')
    ;(db.scenario.findMany as jest.Mock).mockResolvedValue([])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'run-agy-cli',
        title: 'Banner 兼容修复',
        platform: 'antigravity',
        externalReference: 'task:run-agy-cli:cli-sess-2',
        primaryAgent: 'main-agent',
        status: 'RUNNING',
        summary: '执行中',
        taskId: 'task-banner-1',
        projectKey: 'local:game-master-console',
        projectName: 'game-master-console',
        dispatchContext: { continuedFromSessionId: 'desktop-sess-1' },
        startedAt: t2,
        updatedAt: t2,
        task: { projectId: null },
      },
      {
        id: 'run-agy-desktop',
        title: 'Banner 兼容修复',
        platform: 'antigravity',
        externalReference: 'agy-task:desktop-sess-1',
        primaryAgent: 'main-agent',
        status: 'COMPLETED',
        summary: 'Antigravity',
        taskId: 'task-banner-1',
        projectKey: 'local:game-master-console',
        projectName: 'game-master-console',
        dispatchContext: null,
        startedAt: t1,
        updatedAt: t1,
        task: { projectId: null },
      },
    ])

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
              sessionId: 'desktop-sess-1',
              title: 'Banner 兼容修复',
              summary: 'Antigravity',
              cwdPath: '/Users/fan/game-master-console',
              projectPath: '/Users/fan/game-master-console',
              projectName: 'game-master-console',
              status: 'COMPLETED',
              startedAt: t1,
              updatedAt: t1,
              turnCount: 2,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              totalTokens: null,
              nativeOrder: 0,
            },
          ],
        },
      })

    try {
      const ws = await scenarioWorkspace()
      const proj = ws.projectThreads.find(
        (p) => p.projectKey === 'game-master-console'
      )
      expect(proj?.threads).toHaveLength(1)
      expect(proj?.threads[0]).toMatchObject({
        runId: 'run-agy-cli',
        taskId: 'task-banner-1',
        status: 'RUNNING',
      })
    } finally {
      spy.mockRestore()
    }
  })

  it('sendScenarioMessage dispatches read-only local:* project without creating WorkspaceProject', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue({
      id: 'sc-1',
      key: 'main-chat',
      name: '主聊天',
      agentSlug: 'main-agent',
      defaultTool: 'codex',
      defaultProjectId: null,
      readOnly: true,
      templateConfigJson: '{}',
      systemPrompt: '',
    })
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({ id: 'm1' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(createTask as jest.Mock).mockResolvedValue({ id: 'task-local-ro' })
    ;(dispatchTask as jest.Mock).mockResolvedValue({})

    const localSpy = jest
      .spyOn(localAgentState, 'findNativeLocalProjectById')
      .mockReturnValue({
        projectId: 'local:demo-app',
        projectKey: 'demo-app',
        projectName: 'demo-app',
        rootPath: '/Users/fan/demo-app',
        platforms: ['codex'],
      })
    const existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(true)

    try {
      await sendScenarioMessage({
        input: {
          threadKey: 'scenario:main-chat',
          content: '检查一下项目结构',
          tool: 'codex',
          projectId: 'local:demo-app',
          readOnly: true,
          mode: 'auto',
        },
      })

      expect(createWorkspaceProject).not.toHaveBeenCalled()
      expect(createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({
            projectId: undefined,
            isolationMode: 'shared',
            readOnly: true,
          }),
        })
      )
      expect(dispatchTask).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'task-local-ro',
          cwdOverride: '/Users/fan/demo-app',
          originProjectKey: 'local:demo-app',
          originProjectName: 'demo-app',
          preserveUnregisteredProject: true,
        })
      )
    } finally {
      localSpy.mockRestore()
      existsSpy.mockRestore()
    }
  })

  it('sendScenarioMessage auto-creates WorkspaceProject for writable git local:* project and falls back to shared for non-git', async () => {
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValue({
      id: 'sc-1',
      key: 'main-chat',
      name: '主聊天',
      agentSlug: 'main-agent',
      defaultTool: 'codex',
      defaultProjectId: null,
      readOnly: false,
      templateConfigJson: '{}',
      systemPrompt: '',
    })
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([])
    ;(db.workspaceProject.findUnique as jest.Mock).mockResolvedValue(null)
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.scenarioMessage.create as jest.Mock).mockResolvedValue({ id: 'm1' })
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(createTask as jest.Mock).mockResolvedValue({ id: 'task-local-rw' })
    ;(dispatchTask as jest.Mock).mockResolvedValue({})

    const localSpy = jest
      .spyOn(localAgentState, 'findNativeLocalProjectById')
      .mockReturnValue({
        projectId: 'local:demo-git',
        projectKey: 'demo-git',
        projectName: 'demo-git',
        rootPath: '/Users/fan/demo-git',
        platforms: ['codex'],
      })
    const existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(true)

    try {
      // Git repo -> auto-creates minimal WorkspaceProject
      ;(probeGitRepository as jest.Mock).mockResolvedValueOnce({
        valid: true,
        resolvedPath: '/Users/fan/demo-git',
      })
      ;(createWorkspaceProject as jest.Mock).mockResolvedValueOnce({
        id: 'uuid-demo-git',
        key: 'demo-git',
        name: 'demo-git',
      })

      await sendScenarioMessage({
        input: {
          threadKey: 'scenario:main-chat',
          content: '修改 README',
          tool: 'codex',
          projectId: 'local:demo-git',
          readOnly: false,
          mode: 'auto',
        },
      })

      expect(createWorkspaceProject).toHaveBeenCalledWith({
        input: { name: 'demo-git', repoPath: '/Users/fan/demo-git' },
      })
      expect(createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({
            projectId: 'uuid-demo-git',
            readOnly: false,
          }),
        })
      )
      expect(dispatchTask).toHaveBeenCalledWith({
        id: 'task-local-rw',
        tool: 'codex',
        mode: 'auto',
      })

      // Non-git dir -> shared fallback without creating WorkspaceProject
      ;(createWorkspaceProject as jest.Mock).mockClear()
      ;(createTask as jest.Mock).mockClear()
      ;(dispatchTask as jest.Mock).mockClear()
      ;(probeGitRepository as jest.Mock).mockResolvedValueOnce({
        valid: false,
      })

      await sendScenarioMessage({
        input: {
          threadKey: 'scenario:main-chat',
          content: '整理笔记',
          tool: 'codex',
          projectId: 'local:demo-git',
          readOnly: false,
          mode: 'auto',
        },
      })

      expect(createWorkspaceProject).not.toHaveBeenCalled()
      expect(createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({
            projectId: undefined,
            isolationMode: 'shared',
          }),
        })
      )
      expect(dispatchTask).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'task-local-rw',
          cwdOverride: '/Users/fan/demo-git',
          originProjectKey: 'local:demo-git',
          originProjectName: 'demo-git',
          preserveUnregisteredProject: true,
        })
      )
    } finally {
      localSpy.mockRestore()
      existsSpy.mockRestore()
    }
  })

  it('parseThreadKey supports project:local:<slug> and project:local:<slug>:<subId>', () => {
    expect(parseThreadKey('project:local:game-web')).toEqual({
      kind: 'project',
      threadKey: 'project:local:game-web',
      projectId: 'local:game-web',
      subId: null,
    })
    expect(parseThreadKey('project:local:game-web:abc-123')).toEqual({
      kind: 'project',
      threadKey: 'project:local:game-web:abc-123',
      projectId: 'local:game-web',
      subId: 'abc-123',
    })
  })
})
