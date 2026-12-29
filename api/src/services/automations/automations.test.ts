jest.mock('src/lib/db', () => ({
  db: {
    scenario: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    scenarioMessage: {
      findMany: jest.fn(),
    },
    workspaceProject: {
      findMany: jest.fn(),
    },
    task: {
      findMany: jest.fn(),
    },
    taskRun: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
  },
}))

jest.mock('src/lib/localAutomations', () => ({
  discoverLocalAutomations: jest.fn(),
}))

jest.mock('src/lib/sessionTrace', () => ({
  parseSessionReference: jest.fn((ref: string | null | undefined) => {
    const raw = String(ref || '').trim()
    if (!raw) return { sessionId: '' }
    const parts = raw.split(':')
    if (parts.length >= 2 && parts[1]) return { sessionId: parts[1] }
    return { sessionId: raw }
  }),
  readSessionTurnTrace: jest.fn(async () => ({
    source: 'codex',
    messages: [],
    tools: [],
    truncated: false,
  })),
}))

jest.mock('src/lib/taskOutput', () => ({
  parseTaskRunOutput: jest.fn(() => ({ summary: '', artifacts: [] })),
}))

jest.mock('src/services/scenarios/scenarios', () => {
  const actual = jest.requireActual('src/services/scenarios/scenarios')
  return {
    ...actual,
    saveScenario: jest.fn(),
    deleteScenario: jest.fn(),
    sendScenarioMessage: jest.fn(),
  }
})

import { db } from 'src/lib/db'
import { discoverLocalAutomations } from 'src/lib/localAutomations'
import { readSessionTurnTrace } from 'src/lib/sessionTrace'
import { parseTaskRunOutput } from 'src/lib/taskOutput'
import {
  deleteScenario,
  saveScenario,
  sendScenarioMessage,
} from 'src/services/scenarios/scenarios'

import {
  automationOutputs,
  automations,
  computeExpectedLastRunAt,
  deleteAutomation,
  evaluateAutomationAlert,
  extractOutputPreview,
  extractOutputTitle,
  runAutomationNow,
  saveAutomation,
  toggleAutomation,
} from './automations'

const flockRow = {
  id: 'sc-auto-1',
  key: 'auto-daily',
  name: '每日代码巡检',
  description: '只读检查改动',
  kind: 'AUTOMATION',
  agentSlug: 'qa-security-engineer-agent',
  defaultTool: 'codex',
  defaultProjectId: 'proj-1',
  readOnly: true,
  systemPrompt: '',
  icon: 'calendar',
  templateConfigJson: JSON.stringify({
    guardrailMode: 'NONE',
    confirmNotice: '',
    parameters: [],
    agentChain: [],
    schedule: {
      enabled: true,
      frequency: 'WEEKLY',
      hour: 9,
      minute: 30,
      weekday: 1,
      weekdays: [1, 3, 5],
      intervalHours: 6,
      skills: ['base-guidelines'],
      prompt: '检查未提交改动',
      lastRunAt: '2026-12-28T01:30:00.000Z',
      lastRunKey: 'weekly:2026-12-28:9:30',
    },
  }),
  updatedAt: new Date('2026-12-28T01:30:00.000Z'),
}

const nativeCodex = {
  id: 'codex:daily-brief',
  externalId: 'daily-brief',
  source: 'codex' as const,
  name: '每日综合早报',
  description: '',
  tool: 'codex' as const,
  prompt: '生成今日早报',
  status: 'ACTIVE' as const,
  enabled: true,
  schedule: {
    kind: 'DAILY' as const,
    hour: 10,
    minute: 0,
    weekday: null,
    weekdays: [],
    intervalHours: null,
    timezone: null,
    rawExpression: 'FREQ=DAILY;BYHOUR=10;BYMINUTE=0',
    summary: '每天 10:00',
  },
  targetThreadId: '01a1f190-abc',
  involvedSessionIds: ['01a1f190-abc'],
  lastDeliveredAt: null,
  cwdPath: '/Users/fan/ai-digital-team',
  configPath: '/Users/fan/.codex/automations/daily-brief/automation.toml',
  updatedAt: '2026-12-28T02:00:00.000Z',
}

describe('automations service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'proj-1',
        name: '个人数字团队',
        repoPath: '/Users/fan/ai-digital-team',
      },
    ])
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValue([])
    ;(db.task.findMany as jest.Mock).mockResolvedValue([])
    ;(discoverLocalAutomations as jest.Mock).mockResolvedValue([nativeCodex])
  })

  it('merges flock and native automations and links Codex targetThreadId to TaskRun', async () => {
    ;(db.scenario.findMany as jest.Mock).mockResolvedValueOnce([
      flockRow,
      {
        ...flockRow,
        id: 'sc-chat',
        kind: 'CHAT_AGENT',
        templateConfigJson: '{}',
      },
    ])
    ;(db.taskRun.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'run-codex-9',
      taskId: 'task-9',
      status: 'COMPLETED',
      updatedAt: new Date('2026-12-28T02:05:00.000Z'),
    })

    const list = await automations()
    expect(list).toHaveLength(2)

    const flock = list.find((i) => i.source === 'flock')
    expect(flock).toMatchObject({
      id: 'flock:sc-auto-1',
      editable: true,
      projectName: '个人数字团队',
      skills: ['base-guidelines'],
      schedule: { summary: '每周一、周三、周五 09:30' },
    })

    const codex = list.find((i) => i.source === 'codex')
    expect(codex).toMatchObject({
      id: 'codex:daily-brief',
      editable: false,
      projectName: '个人数字团队',
      threadKey: 'run:run-codex-9',
      lastRunId: 'run-codex-9',
      lastRunStatus: 'COMPLETED',
    })
  })

  it('saves, toggles, and deletes flock automations while rejecting native mutations', async () => {
    ;(saveScenario as jest.Mock).mockResolvedValueOnce({ id: 'sc-auto-1' })
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(flockRow)

    const saved = await saveAutomation({
      input: {
        name: '每日代码巡检',
        tool: 'codex',
        frequency: 'WEEKLY',
        weekdays: [1, 3, 5],
        hour: 9,
        minute: 30,
        skills: ['base-guidelines'],
        prompt: '检查未提交改动',
      },
    })
    expect(saved.id).toBe('flock:sc-auto-1')
    expect(saveScenario).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          kind: 'AUTOMATION',
          defaultTool: 'codex',
        }),
      })
    )

    await expect(
      toggleAutomation({ id: 'codex:daily-brief', enabled: false })
    ).rejects.toThrow('只读展示')
    await expect(deleteAutomation({ id: 'codex:daily-brief' })).rejects.toThrow(
      '只读发现'
    )

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(flockRow)
    ;(db.scenario.update as jest.Mock).mockResolvedValueOnce({
      ...flockRow,
      templateConfigJson: JSON.stringify({
        guardrailMode: 'NONE',
        confirmNotice: '',
        parameters: [],
        agentChain: [],
        schedule: {
          ...JSON.parse(flockRow.templateConfigJson).schedule,
          enabled: false,
        },
      }),
    })
    const toggled = await toggleAutomation({
      id: 'flock:sc-auto-1',
      enabled: false,
    })
    expect(toggled.enabled).toBe(false)
    expect(toggled.status).toBe('PAUSED')

    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(flockRow)
    ;(deleteScenario as jest.Mock).mockResolvedValueOnce(true)
    expect(await deleteAutomation({ id: 'flock:sc-auto-1' })).toBe(true)
    expect(deleteScenario).toHaveBeenCalledWith({ id: 'sc-auto-1' })

    // Normal scenario with schedule should only clear schedule, not delete scenario
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce({
      ...flockRow,
      id: 'sc-normal',
      kind: 'CHAT_AGENT',
    })
    ;(db.scenario.update as jest.Mock).mockResolvedValueOnce({})
    expect(await deleteAutomation({ id: 'flock:sc-normal' })).toBe(true)
    expect(db.scenario.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sc-normal' },
        data: {
          templateConfigJson: expect.stringContaining('"schedule":null'),
        },
      })
    )
  })

  it('runs a native automation safely in Flock as a read-only trial thread', async () => {
    ;(sendScenarioMessage as jest.Mock).mockResolvedValueOnce({
      tasks: [
        {
          id: 'task-trial-1',
          latestRunId: 'run-trial-1',
          title: '生成今日早报',
        },
      ],
    })

    const result = await runAutomationNow({
      id: 'codex:daily-brief',
      tool: 'antigravity',
    })
    expect(result).toEqual({
      taskId: 'task-trial-1',
      runId: 'run-trial-1',
      threadKey: 'thread:auto-codex-daily-brief',
      title: '生成今日早报',
      tool: 'antigravity',
    })
    expect(sendScenarioMessage).toHaveBeenCalledWith({
      input: expect.objectContaining({
        threadKey: 'thread:auto-codex-daily-brief',
        tool: 'antigravity',
        projectId: 'proj-1',
        readOnly: true,
        actionLabel: '定时巡检',
        confirmed: true,
      }),
    })
  })

  it('extracts multi-turn native outputs and merges Flock trial outputs sorted newest first', async () => {
    ;(db.taskRun.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'run-codex-1',
      taskId: 'task-codex-1',
      status: 'COMPLETED',
    })
    ;(readSessionTurnTrace as jest.Mock).mockResolvedValueOnce({
      source: 'codex',
      tools: [],
      truncated: false,
      messages: [
        {
          role: 'user',
          content: '交付早报',
          createdAt: new Date('2026-12-27T02:00:00.000Z'),
        },
        {
          role: 'assistant',
          content: '# 《每日早报｜2026-12-27》\n昨天的完整内容。',
          createdAt: new Date('2026-12-27T02:05:00.000Z'),
        },
        {
          role: 'user',
          content: '交付早报',
          createdAt: new Date('2026-12-28T02:00:00.000Z'),
        },
        {
          role: 'assistant',
          content: '# 《每日早报｜2026-12-28》\n今天的完整内容。',
          createdAt: new Date('2026-12-28T02:05:00.000Z'),
        },
      ],
    })
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'm-trial',
        role: 'assistant',
        content: '试跑已派发',
        taskId: 'task-trial-9',
        createdAt: new Date('2026-12-28T03:00:00.000Z'),
      },
    ])
    ;(db.task.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'task-trial-9',
        title: '早报试跑',
        status: 'DONE',
        updatedAt: new Date('2026-12-28T03:01:00.000Z'),
        runs: [
          {
            id: 'run-trial-9',
            platform: 'codex',
            status: 'COMPLETED',
            summary: '摘要',
            logPath: '/tmp/trial.log',
            externalReference: null,
            completedAt: new Date('2026-12-28T03:01:00.000Z'),
            updatedAt: new Date('2026-12-28T03:01:00.000Z'),
          },
        ],
      },
    ])
    ;(parseTaskRunOutput as jest.Mock).mockReturnValueOnce({
      summary: '摘要',
      finalText: '# 试跑早报正文\n来自日志的完整正文。',
      artifacts: [],
    })

    const outputs = await automationOutputs({
      id: 'codex:daily-brief',
      limit: 10,
    })
    expect(outputs).toHaveLength(3)
    expect(outputs[0]).toMatchObject({
      origin: 'trial',
      title: '试跑早报正文',
      content: '# 试跑早报正文\n来自日志的完整正文。',
      runId: 'run-trial-9',
    })
    expect(outputs[1]).toMatchObject({
      origin: 'native',
      title: '《每日早报｜2026-12-28》',
      threadKey: 'run:run-codex-1',
    })
    expect(outputs[2]).toMatchObject({
      origin: 'native',
      title: '《每日早报｜2026-12-27》',
    })
  })

  it('matches antigravity runs by name/prompt and loads flock automation full log outputs', async () => {
    const agyItem = {
      ...nativeCodex,
      id: 'antigravity:daily-morning-briefing',
      externalId: 'daily-morning-briefing',
      source: 'antigravity' as const,
      tool: 'antigravity' as const,
      name: '每日早报（10:00 北京时间）',
      prompt: '交付《每日早报｜YYYY-MM-DD》',
      targetThreadId: null,
      involvedSessionIds: [],
    }
    ;(discoverLocalAutomations as jest.Mock).mockResolvedValue([agyItem])
    ;(db.taskRun.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'run-agy-1',
        title: '每日早报 2026-12-28',
        summary: '已完成',
        status: 'COMPLETED',
        taskId: 'task-agy-1',
        externalReference: 'agy-task:conv-123:1',
        updatedAt: new Date('2026-12-28T02:06:00.000Z'),
      },
    ])
    ;(db.scenario.findMany as jest.Mock).mockResolvedValueOnce([])
    const list = await automations()
    expect(list[0]).toMatchObject({
      id: 'antigravity:daily-morning-briefing',
      threadKey: 'run:run-agy-1',
      lastRunStatus: 'COMPLETED',
    })

    ;(readSessionTurnTrace as jest.Mock).mockResolvedValueOnce({
      source: 'antigravity',
      tools: [],
      truncated: false,
      messages: [
        {
          role: 'assistant',
          content: '# 《每日早报｜2026-12-28》\nAGY 输出内容',
          createdAt: new Date('2026-12-28T02:06:00.000Z'),
        },
      ],
    })
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([])
    const agyOutputs = await automationOutputs({
      id: 'antigravity:daily-morning-briefing',
      limit: 10,
    })
    expect(agyOutputs).toHaveLength(1)
    expect(agyOutputs[0].title).toBe('《每日早报｜2026-12-28》')

    // Flock managed automation outputs
    ;(db.scenario.findUnique as jest.Mock).mockResolvedValueOnce(flockRow)
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'm-f1',
        role: 'assistant',
        content: '简短回执',
        taskId: 'task-f1',
        createdAt: new Date('2026-12-28T01:30:00.000Z'),
      },
    ])
    ;(db.task.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'task-f1',
        title: '每日代码巡检',
        status: 'DONE',
        updatedAt: new Date('2026-12-28T01:31:00.000Z'),
        runs: [
          {
            id: 'run-f1',
            platform: 'codex',
            status: 'COMPLETED',
            summary: 'ok',
            logPath: '/tmp/flock.log',
            externalReference: null,
            completedAt: new Date('2026-12-28T01:31:00.000Z'),
            updatedAt: new Date('2026-12-28T01:31:00.000Z'),
          },
        ],
      },
    ])
    ;(parseTaskRunOutput as jest.Mock).mockReturnValueOnce({
      summary: 'ok',
      finalText: '# 巡检报告\n未发现高危改动。',
      artifacts: [],
    })
    const flockOutputs = await automationOutputs({
      id: 'flock:sc-auto-1',
      limit: 10,
    })
    expect(flockOutputs).toHaveLength(1)
    expect(flockOutputs[0]).toMatchObject({
      origin: 'flock',
      title: '巡检报告',
      content: '# 巡检报告\n未发现高危改动。',
    })
  })

  it('skips leading route header lines when extracting output title and preview', () => {
    const sample = [
      '本次使用：未使用子 Agent；Skill：main-agent；原因：完成本期十一类资讯采集与跨日去重。',
      '',
      '## 每日早报 | 2026-12-23',
      '统计窗口：北京时间 12 月 22 日 10:00 至 12 月 23 日 10:00。',
    ].join('\n')

    expect(extractOutputTitle(sample, '默认标题')).toBe('每日早报 | 2026-12-23')
    const preview = extractOutputPreview(sample)
    expect(preview).not.toContain('本次使用：')
    expect(preview).toContain('每日早报 | 2026-12-23')
  })

  it('reads AGY outputs directly via targetThreadId with preferFull enabled', async () => {
    const agyItem = {
      ...nativeCodex,
      id: 'antigravity:daily-pboc-fed-briefing',
      externalId: 'daily-pboc-fed-briefing',
      source: 'antigravity' as const,
      tool: 'antigravity' as const,
      name: '每日中美央行操作简报（09:45 北京时间）',
      prompt: '生成央行简报',
      targetThreadId: '2e9118ec-exact',
      involvedSessionIds: ['2e9118ec-exact'],
      lastDeliveredAt: '2026-12-29T01:45:38.000Z',
    }
    ;(discoverLocalAutomations as jest.Mock).mockResolvedValue([agyItem])
    ;(db.taskRun.findFirst as jest.Mock).mockResolvedValue({
      id: 'run-agy-exact',
      taskId: 'task-agy-exact',
      status: 'COMPLETED',
      updatedAt: new Date('2026-12-29T01:47:01.000Z'),
    })
    ;(readSessionTurnTrace as jest.Mock).mockResolvedValueOnce({
      source: 'antigravity',
      tools: [],
      truncated: false,
      messages: [
        {
          role: 'assistant',
          content: '## 每日中美央行观察简报｜2026-12-29\n完整正文内容。',
          createdAt: new Date('2026-12-29T01:47:01.000Z'),
        },
      ],
    })
    ;(db.scenarioMessage.findMany as jest.Mock).mockResolvedValueOnce([])

    const outputs = await automationOutputs({
      id: 'antigravity:daily-pboc-fed-briefing',
      limit: 10,
    })

    expect(readSessionTurnTrace).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: 'antigravity',
        sessionId: '2e9118ec-exact',
        preferFull: true,
      })
    )
    expect(outputs).toHaveLength(1)
    expect(outputs[0]).toMatchObject({
      origin: 'native',
      title: '每日中美央行观察简报｜2026-12-29',
      threadKey: 'run:run-agy-exact',
    })
  })

  it('evaluates FAILED and MISSED automation alerts without false alarms', () => {
    const now = new Date(2026, 11, 29, 12, 0, 0)
    const dailySchedule = {
      kind: 'DAILY',
      hour: 10,
      minute: 0,
      weekday: null,
      weekdays: [],
      intervalHours: null,
      timezone: null,
      rawExpression: '0 10 * * *',
      summary: '每天 10:00',
    }

    const expected = computeExpectedLastRunAt(dailySchedule, now)
    expect(expected?.getHours()).toBe(10)
    expect(expected?.getDate()).toBe(29)

    // FAILED takes priority
    expect(
      evaluateAutomationAlert(
        {
          enabled: true,
          status: 'ACTIVE',
          schedule: dailySchedule,
          lastRunAt: new Date(2026, 11, 29, 10, 5, 0),
          lastRunStatus: 'FAILED',
          updatedAt: new Date(2026, 11, 29, 10, 5, 0),
        },
        now
      ).alertKind
    ).toBe('FAILED')

    // Overdue past 45m grace + 15m tolerance -> MISSED
    expect(
      evaluateAutomationAlert(
        {
          enabled: true,
          status: 'ACTIVE',
          schedule: dailySchedule,
          lastRunAt: new Date(2026, 11, 28, 10, 5, 0),
          lastRunStatus: 'COMPLETED',
          updatedAt: new Date(2026, 11, 28, 10, 5, 0),
        },
        now
      ).alertKind
    ).toBe('MISSED')

    // Healthy today run -> null
    expect(
      evaluateAutomationAlert(
        {
          enabled: true,
          status: 'ACTIVE',
          schedule: dailySchedule,
          lastRunAt: new Date(2026, 11, 29, 10, 5, 0),
          lastRunStatus: 'COMPLETED',
          updatedAt: new Date(2026, 11, 29, 10, 5, 0),
        },
        now
      ).alertKind
    ).toBeNull()

    // Paused -> null
    expect(
      evaluateAutomationAlert(
        {
          enabled: false,
          status: 'PAUSED',
          schedule: dailySchedule,
          lastRunAt: new Date(2026, 11, 20, 10, 5, 0),
          lastRunStatus: 'FAILED',
          updatedAt: new Date(2026, 11, 20, 10, 5, 0),
        },
        now
      ).alertKind
    ).toBeNull()

    // Running -> null
    expect(
      evaluateAutomationAlert(
        {
          enabled: true,
          status: 'ACTIVE',
          schedule: dailySchedule,
          lastRunAt: new Date(2026, 11, 28, 10, 5, 0),
          lastRunStatus: 'RUNNING',
          updatedAt: new Date(2026, 11, 29, 10, 0, 0),
        },
        now
      ).alertKind
    ).toBeNull()

    // Brand-new automation without lastRunAt -> null
    expect(
      evaluateAutomationAlert(
        {
          enabled: true,
          status: 'ACTIVE',
          schedule: dailySchedule,
          lastRunAt: null,
          lastRunStatus: null,
          updatedAt: new Date(2026, 11, 29, 11, 30, 0),
        },
        now
      ).alertKind
    ).toBeNull()
  })
})
