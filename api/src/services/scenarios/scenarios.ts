import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { UserInputError } from '@cedarjs/graphql-server'

import {
  isVaultPath,
  readVaultOrRepoText,
  resolveVaultFile,
} from 'src/lib/artifactVault'
import { db } from 'src/lib/db'
import { probeGitRepository } from 'src/lib/gitWorktree'
import {
  findNativeLocalProjectById,
  formatSyntheticSessionRunId,
  loadAllNativeAgentStates,
  normalizeDirPath,
  slugifyLocalProject,
  type NativeAgentProject,
  type NativeAgentThread,
  type ResolvedLocalAgentProject,
} from 'src/lib/localAgentState'
import { searchLocalKnowledgeForPrompt } from 'src/lib/localKnowledge'
import {
  readTeamAgent,
  resolveRepoRoot,
  type RoleEvaluationToolId,
} from 'src/lib/roleEvaluationDispatch'
import {
  readThreadMessages,
  sessionIdFromLog,
} from 'src/lib/roleEvaluationSessions'
import {
  isInjectedUserMessage,
  parseSessionReference,
  readSessionTurnTrace,
} from 'src/lib/sessionTrace'
import {
  createResearchWorkflow,
  saveWorkflowTemplate,
  startWorkflow,
} from 'src/lib/workflowRuntime'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'
import { createWorkspaceProject } from 'src/services/workspaceProjects/workspaceProjects'

export type ScenarioQuickAction = {
  id: string
  label: string
  prompt: string
  kind: string
}

export type ScenarioGuardrailMode = 'NONE' | 'READ_ONLY' | 'REQUIRE_CONFIRM'

export type ScenarioParameter = {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select'
  placeholder: string
  defaultValue: string
  options: string[]
  required: boolean
}

export type ScenarioChainStep = {
  agentSlug: string
  name: string
  goal: string
}

export type ScenarioScheduleFrequency = 'DAILY' | 'WEEKLY' | 'INTERVAL_HOURS'

export type ScenarioSchedule = {
  enabled: boolean
  frequency: ScenarioScheduleFrequency
  hour: number
  minute: number
  weekday: number
  weekdays?: number[]
  intervalHours: number
  skills?: string[]
  prompt: string
  lastRunAt: string | null
  lastRunKey: string | null
}

export type ScenarioTemplateConfig = {
  guardrailMode: ScenarioGuardrailMode
  confirmNotice: string
  parameters: ScenarioParameter[]
  agentChain: ScenarioChainStep[]
  schedule: ScenarioSchedule | null
}

const ALLOWED_SCHEDULE_FREQUENCIES = new Set<ScenarioScheduleFrequency>([
  'DAILY',
  'WEEKLY',
  'INTERVAL_HOURS',
])

const clampInt = (
  value: unknown,
  min: number,
  max: number,
  fallback: number
) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(Math.max(Math.round(num), min), max)
}

export const defaultTemplateConfig = (): ScenarioTemplateConfig => ({
  guardrailMode: 'NONE',
  confirmNotice: '',
  parameters: [],
  agentChain: [],
  schedule: null,
})

const ALLOWED_TOOLS = new Set(['codex', 'deepseek-harness', 'antigravity'])
const ALLOWED_KINDS = new Set([
  'CHAT_AGENT',
  'OPS_K8S',
  'WORKFLOW',
  'AUTOMATION',
])
const ALLOWED_ICONS = new Set([
  'sparkles',
  'rocket',
  'briefcase',
  'code',
  'bot',
  'terminal',
  'file',
  'calendar',
])
const ALLOWED_QUICK_ACTION_KINDS = new Set([
  'prompt',
  'k8s-deploy',
  'k8s-logs',
  'k8s-health',
])
const SCENARIO_KEY_RE = /^[a-z0-9][a-z0-9-]{1,47}$/

const ACTIVE_TASK_STATUSES = new Set([
  'DRAFT',
  'DISPATCHED',
  'RUNNING',
  'QUEUED',
  'WAITING_CONFIRMATION',
  'AWAITING_APPROVAL',
  'AWAITING_REVIEW',
  'ENVIRONMENT_BLOCKED',
])

const MAX_OUTPUT_EXCERPT_CHARS = 3000
const MAX_HISTORY_MESSAGES = 6

const BUILTIN_SCENARIOS: ReadonlyArray<{
  key: string
  name: string
  description: string
  greeting: string
  placeholder: string
  icon: string
  kind: string
  agentSlug: string
  defaultTool: string
  workflowTemplateKey: string | null
  systemPrompt: string
  quickActions: ScenarioQuickAction[]
  readOnly: boolean
  sortOrder: number
}> = [
  {
    key: 'main-chat',
    name: '主聊天',
    description: '数字总机 · 自由对话与跨岗位调度',
    greeting:
      '你好，直接告诉我你想推进的事，我会结合当前上下文并路由给合适的数字员工持续执行。',
    placeholder: '先帮我拆解今天最重要的两件事并给出行动计划',
    icon: 'sparkles',
    kind: 'CHAT_AGENT',
    agentSlug: 'main-agent',
    defaultTool: 'codex',
    workflowTemplateKey: null,
    systemPrompt:
      '作为数字团队总机（Main Agent），请结合上下文拆解目标、明确假设，优先给出可执行、可验证的结果。',
    quickActions: [
      {
        id: 'main-today',
        label: '梳理今日重点',
        prompt:
          '请结合当前工作区状态，帮我梳理今天最值得优先推进的 3 件事及执行顺序。',
        kind: 'prompt',
      },
      {
        id: 'main-plan',
        label: '跨岗位方案评估',
        prompt:
          '请从产品、工程与风险三个视角评估我接下来想推进的需求，先列出关键假设和最小可行方案。',
        kind: 'prompt',
      },
      {
        id: 'main-todo',
        label: '整理本周待办',
        prompt:
          '请帮我整理本周待办清单，区分高优先级、可延后项与需要人工确认的事项。',
        kind: 'prompt',
      },
    ],
    readOnly: false,
    sortOrder: 10,
  },
  {
    key: 'k8s-ops',
    name: '运维助手（K8s）',
    description: '镜像部署校验、只读日志分析与健康简报',
    greeting:
      '你好，可以直接在对话里排查集群与服务问题，或点击右侧快捷执行打开 K8s 镜像部署、只读日志分析与健康简报。',
    placeholder: '帮我分析线上服务最近异常重启的常见排查顺序',
    icon: 'rocket',
    kind: 'OPS_K8S',
    agentSlug: 'platform-operations-agent',
    defaultTool: 'codex',
    workflowTemplateKey: null,
    systemPrompt:
      '作为平台与运维工程师，请默认只做只读诊断与风险提示；涉及镜像更新、重启或配置变更时，必须输出目标环境、完整命令、影响范围与回滚方案，等待人工确认。',
    quickActions: [
      {
        id: 'ops-deploy',
        label: '镜像部署与校验',
        prompt: '',
        kind: 'k8s-deploy',
      },
      {
        id: 'ops-logs',
        label: '只读日志分析',
        prompt: '',
        kind: 'k8s-logs',
      },
      {
        id: 'ops-health',
        label: '应用健康简报',
        prompt: '',
        kind: 'k8s-health',
      },
    ],
    readOnly: true,
    sortOrder: 20,
  },
  {
    key: 'project-briefing',
    name: '项目简报',
    description: '跟进项目进展、风险与交付汇总',
    greeting: '你好，想先了解哪个项目的进展？',
    placeholder: '先帮我看下 ai-digital-team 这周的进展',
    icon: 'briefcase',
    kind: 'CHAT_AGENT',
    agentSlug: 'project-manager-agent',
    defaultTool: 'codex',
    workflowTemplateKey: null,
    systemPrompt:
      '作为项目管理专家，请基于真实工作区与提交/任务记录输出简洁的项目简报，包含已完成项、进行中项、风险阻塞与下一步建议。',
    quickActions: [
      {
        id: 'brief-weekly',
        label: '本周项目进展简报',
        prompt:
          '请汇总当前项目本周的关键进展、已完成交付与待处理事项，输出简洁 Markdown 简报。',
        kind: 'prompt',
      },
      {
        id: 'brief-risk',
        label: '梳理风险与阻塞事项',
        prompt:
          '请只读检查当前项目的未完成工作与潜在风险，列出阻塞点和建议处理顺序。',
        kind: 'prompt',
      },
      {
        id: 'brief-delivery',
        label: '汇总近期交付成果',
        prompt: '请梳理近期交付的功能或修复，按影响范围和验证状态汇总。',
        kind: 'prompt',
      },
    ],
    readOnly: true,
    sortOrder: 30,
  },
  {
    key: 'code-review',
    name: '代码审查',
    description: '只读改动审查、风险分级与修复建议',
    greeting:
      '你好，告诉我目标项目与需要审查的改动范围，我会按严重级别输出问题清单与修复建议。',
    placeholder: '审查当前工作区最近一次改动的安全与回归风险',
    icon: 'code',
    kind: 'WORKFLOW',
    agentSlug: 'qa-security-engineer-agent',
    defaultTool: 'codex',
    workflowTemplateKey: 'code-review',
    systemPrompt:
      '请执行只读代码审查，重点关注正确性、边界条件、安全隐患与回归风险，按严重级别输出依据与可执行修复建议。',
    quickActions: [
      {
        id: 'review-uncommitted',
        label: '审查当前未提交改动',
        prompt:
          '请只读审查当前工作区所有未提交改动，按严重级别输出问题清单、文件位置与修复建议。',
        kind: 'prompt',
      },
      {
        id: 'review-regression',
        label: '检查关键逻辑与回归风险',
        prompt:
          '请针对最近一次改动进行回归风险检查，指出可能受影响的模块和缺失测试。',
        kind: 'prompt',
      },
      {
        id: 'review-release',
        label: '生成发版前自检清单',
        prompt:
          '请基于当前项目改动生成一份发版前自检清单，涵盖数据迁移、权限、配置与回滚方案。',
        kind: 'prompt',
      },
    ],
    readOnly: true,
    sortOrder: 40,
  },
]

const safeTrim = (value: unknown, max: number) => {
  const raw = typeof value === 'string' ? value.trim() : ''
  return raw.slice(0, max)
}

export const parseQuickActions = (
  raw: string | null | undefined
): ScenarioQuickAction[] => {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item) =>
          item && typeof item === 'object' && typeof item.label === 'string'
      )
      .map((item, idx) => ({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim()
            : `action-${idx + 1}`,
        label: String(item.label).trim().slice(0, 60),
        prompt:
          typeof item.prompt === 'string'
            ? item.prompt.trim().slice(0, 1500)
            : '',
        kind:
          typeof item.kind === 'string' &&
          ALLOWED_QUICK_ACTION_KINDS.has(item.kind.trim())
            ? item.kind.trim()
            : 'prompt',
      }))
      .filter((item) => item.label.length > 0)
  } catch {
    return []
  }
}

const parseMeta = (
  raw: string | null | undefined
): {
  tool: string | null
  agentSlug: string | null
  actionLabel: string | null
  source: string | null
  syncKey: string | null
} => {
  if (!raw) {
    return {
      tool: null,
      agentSlug: null,
      actionLabel: null,
      source: null,
      syncKey: null,
    }
  }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return {
        tool: null,
        agentSlug: null,
        actionLabel: null,
        source: null,
        syncKey: null,
      }
    }
    return {
      tool: typeof parsed.tool === 'string' ? parsed.tool : null,
      agentSlug: typeof parsed.agentSlug === 'string' ? parsed.agentSlug : null,
      actionLabel:
        typeof parsed.actionLabel === 'string' ? parsed.actionLabel : null,
      source: typeof parsed.source === 'string' ? parsed.source : null,
      syncKey: typeof parsed.syncKey === 'string' ? parsed.syncKey : null,
    }
  } catch {
    return {
      tool: null,
      agentSlug: null,
      actionLabel: null,
      source: null,
      syncKey: null,
    }
  }
}

const HARNESS_META_MESSAGE_RE = /^Time sampled while preparing turn/
const SYNC_MAX_SESSIONS = 5
const SYNC_MAX_MESSAGES_PER_SESSION = 20

const normalizeCompareText = (value: string) =>
  value.replace(/\s+/g, ' ').trim()

const syncExternalSessionMessages = async ({
  threadKey,
  scenarioId,
  taskRows,
  existingMessages,
}: {
  threadKey: string
  scenarioId: string | null
  taskRows: Array<{
    id: string
    agentSlug: string
    updatedAt: Date
    project?: { name: string; repoPath: string } | null
    runs?: Array<{
      id: string
      platform: string
      status: string
      summary: string | null
      logPath?: string | null
      externalReference?: string | null
    }>
  }>
  existingMessages: Array<{
    role: string
    content: string
    metaJson: string | null
  }>
}): Promise<number> => {
  const existingSyncKeys = new Set<string>()
  const existingUserTexts = new Set<string>()
  for (const msg of existingMessages) {
    const meta = parseMeta(msg.metaJson)
    if (meta.syncKey) existingSyncKeys.add(meta.syncKey)
    if (msg.role === 'user') {
      const normalized = normalizeCompareText(msg.content)
      if (normalized) existingUserTexts.add(normalized)
    }
  }

  const seenSessions = new Set<string>()
  const candidates = [...taskRows]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, SYNC_MAX_SESSIONS)

  let inserted = 0
  let repoRoot: string | null = null

  for (const task of candidates) {
    const latestRun = task.runs?.[0]
    if (!latestRun?.externalReference) continue
    const platform = latestRun.platform as RoleEvaluationToolId
    if (!ALLOWED_TOOLS.has(platform)) continue
    const { sessionId } = parseSessionReference(latestRun.externalReference)
    if (!sessionId) continue
    const sessionKey = `${platform}:${sessionId}`
    if (seenSessions.has(sessionKey)) continue
    seenSessions.add(sessionKey)

    let projectRoot = task.project?.repoPath || ''
    if (!projectRoot) {
      if (repoRoot === null) {
        try {
          repoRoot = resolveRepoRoot()
        } catch {
          repoRoot = ''
        }
      }
      projectRoot = repoRoot
    }

    let threadMsgs: Array<{
      role: 'user' | 'assistant'
      content: string
      createdAt: Date
    }> = []
    try {
      threadMsgs = await readThreadMessages({
        tool: platform,
        sessionId,
        projectRoot,
      })
    } catch {
      continue
    }
    if (!threadMsgs.length) continue

    let inExternalTurn = false
    const pendingToCreate: Array<{
      role: 'user' | 'assistant'
      content: string
      createdAt: Date
      syncKey: string
    }> = []

    for (let idx = 0; idx < threadMsgs.length; idx += 1) {
      const item = threadMsgs[idx]
      const content = (item.content || '').trim()
      if (!content) continue
      if (isInjectedUserMessage(item.role, content)) continue
      if (HARNESS_META_MESSAGE_RE.test(content)) continue

      if (item.role === 'user') {
        const isFlockPrompt =
          content.startsWith('My request:') ||
          content.startsWith('## 本轮续聊请求') ||
          existingUserTexts.has(normalizeCompareText(content))
        if (isFlockPrompt) {
          inExternalTurn = false
          continue
        }
        inExternalTurn = true
      } else if (!inExternalTurn) {
        continue
      }

      const hash = createHash('sha256')
        .update(`${item.role}\0${content}`)
        .digest('hex')
        .slice(0, 12)
      const syncKey = `${platform}:${sessionId}:${idx}:${hash}`
      if (existingSyncKeys.has(syncKey)) continue
      existingSyncKeys.add(syncKey)
      pendingToCreate.push({
        role: item.role,
        content,
        createdAt: item.createdAt,
        syncKey,
      })
    }

    for (const item of pendingToCreate.slice(-SYNC_MAX_MESSAGES_PER_SESSION)) {
      await db.scenarioMessage.create({
        data: {
          threadKey,
          scenarioId,
          role: item.role,
          content: item.content,
          taskId: task.id,
          createdAt: item.createdAt,
          metaJson: JSON.stringify({
            tool: platform,
            agentSlug: task.agentSlug,
            source: `synced:${platform}`,
            syncKey: item.syncKey,
          }),
        },
      })
      inserted += 1
    }
  }

  return inserted
}

const validateAgentSlug = (agentSlug: string) => {
  const repoRoot = resolveRepoRoot()
  const agent = readTeamAgent(agentSlug, repoRoot)
  if (!agent) {
    throw new UserInputError(`岗位清单里没有 ${agentSlug}`)
  }
  return agent
}

const buildTaskTitle = (content: string, prefix?: string) => {
  const firstLine =
    content
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean) || content.trim()
  const base = prefix ? `${prefix} · ${firstLine}` : firstLine
  return base.length > 48 ? `${base.slice(0, 47)}…` : base
}

const composeConversationBrief = ({
  systemPrompt,
  history,
  content,
  projectName,
  localKnowledge = [],
}: {
  systemPrompt: string
  history: Array<{ role: string; content: string }>
  content: string
  projectName?: string | null
  localKnowledge?: Array<{ title: string; path: string; excerpt: string }>
}) => {
  const parts: string[] = []
  if (systemPrompt.trim()) {
    parts.push(`## 场景指令\n${systemPrompt.trim()}`)
  }
  if (projectName) {
    parts.push(`## 当前目标项目\n${projectName}`)
  }
  if (localKnowledge.length > 0) {
    const kbLines = localKnowledge.map(
      (item, idx) =>
        `### [LKB-${idx + 1}] ${item.title} (${item.path})\n${item.excerpt}`
    )
    parts.push(
      `## 项目知识库参考（本地沉淀，仅作只读参考）\n${kbLines.join('\n\n')}`
    )
  }
  if (history.length > 0) {
    const lines = history.map((msg) => {
      const label = msg.role === 'user' ? '用户' : '助手'
      const snippet =
        msg.content.length > 280 ? `${msg.content.slice(0, 279)}…` : msg.content
      return `- ${label}：${snippet.replace(/\n+/g, ' ')}`
    })
    parts.push(`## 最近对话上下文\n${lines.join('\n')}`)
  }
  parts.push(`## 本轮请求\n${content.trim()}`)
  const combined = parts.join('\n\n')
  return combined.length > 3950 ? `${combined.slice(0, 3949)}…` : combined
}

const readReportExcerpt = (
  reportPath: string | null | undefined,
  projectRoot?: string | null
) => {
  if (!reportPath) return null
  try {
    const content = readVaultOrRepoText(reportPath, {
      projectRoot,
      repoRoot: resolveRepoRoot(),
      maxBytes: 24 * 1024,
    }).trim()
    if (!content) return null
    return content.length > MAX_OUTPUT_EXCERPT_CHARS
      ? `${content.slice(0, MAX_OUTPUT_EXCERPT_CHARS)}\n\n…（已截断，完整内容请点「查看任务详情」）`
      : content
  } catch {
    return null
  }
}

export const ensureBuiltinScenarios = async () => {
  for (const preset of BUILTIN_SCENARIOS) {
    const existing = await db.scenario.findUnique({
      where: { key: preset.key },
    })
    if (!existing) {
      await db.scenario.create({
        data: {
          key: preset.key,
          name: preset.name,
          description: preset.description,
          greeting: preset.greeting,
          placeholder: preset.placeholder,
          icon: preset.icon,
          kind: preset.kind,
          agentSlug: preset.agentSlug,
          defaultTool: preset.defaultTool,
          defaultProjectId: null,
          workflowTemplateKey: preset.workflowTemplateKey,
          systemPrompt: preset.systemPrompt,
          quickActionsJson: JSON.stringify(preset.quickActions),
          readOnly: preset.readOnly,
          builtin: true,
          sortOrder: preset.sortOrder,
        },
      })
    }
  }
}

const toScenarioDto = (
  row: {
    id: string
    key: string
    name: string
    description: string
    greeting: string
    placeholder: string
    icon: string
    kind: string
    agentSlug: string
    defaultTool: string
    defaultProjectId: string | null
    workflowTemplateKey: string | null
    systemPrompt: string
    quickActionsJson: string
    templateConfigJson?: string | null
    readOnly: boolean
    builtin: boolean
    sortOrder: number
    createdAt: Date
    updatedAt: Date
  },
  stats?: {
    lastMessagePreview: string | null
    lastActivityAt: Date | null
    activeTaskCount: number
  }
) => ({
  id: row.id,
  key: row.key,
  name: row.name,
  description: row.description,
  greeting: row.greeting,
  placeholder: row.placeholder,
  icon: row.icon,
  kind: row.kind,
  agentSlug: row.agentSlug,
  defaultTool: row.defaultTool,
  defaultProjectId: row.defaultProjectId,
  workflowTemplateKey: row.workflowTemplateKey,
  systemPrompt: row.systemPrompt,
  quickActions: parseQuickActions(row.quickActionsJson),
  templateConfig: parseTemplateConfig(row.templateConfigJson),
  readOnly: row.readOnly,
  builtin: row.builtin,
  sortOrder: row.sortOrder,
  lastMessagePreview: stats?.lastMessagePreview ?? null,
  lastActivityAt: stats?.lastActivityAt ?? null,
  activeTaskCount: stats?.activeTaskCount ?? 0,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

const loadThreadStats = async (threadKeys: string[]) => {
  const stats = new Map<
    string,
    {
      lastMessagePreview: string | null
      firstUserTitle: string | null
      lastActivityAt: Date | null
      activeTaskCount: number
      messageCount: number
      taskIds: Set<string>
      latestPlatform: string | null
    }
  >()
  if (!threadKeys.length) return stats

  const messages = await db.scenarioMessage.findMany({
    where: { threadKey: { in: threadKeys } },
    orderBy: { createdAt: 'desc' },
    select: {
      threadKey: true,
      role: true,
      content: true,
      taskId: true,
      createdAt: true,
    },
  })

  const taskIdsByThread = new Map<string, Set<string>>()
  const allTaskIds = new Set<string>()

  for (const msg of messages) {
    const existing = stats.get(msg.threadKey)
    if (!existing) {
      const compact = msg.content.replace(/\s+/g, ' ').trim()
      stats.set(msg.threadKey, {
        lastMessagePreview:
          compact.length > 60 ? `${compact.slice(0, 59)}…` : compact,
        firstUserTitle:
          msg.role === 'user' && compact
            ? compact.length > 36
              ? `${compact.slice(0, 35)}…`
              : compact
            : null,
        lastActivityAt: msg.createdAt,
        activeTaskCount: 0,
        messageCount: 1,
        taskIds: msg.taskId ? new Set([msg.taskId]) : new Set(),
        latestPlatform: null,
      })
    } else {
      existing.messageCount += 1
      if (msg.taskId) existing.taskIds.add(msg.taskId)
      if (msg.role === 'user') {
        const compact = msg.content.replace(/\s+/g, ' ').trim()
        if (compact) {
          existing.firstUserTitle =
            compact.length > 36 ? `${compact.slice(0, 35)}…` : compact
        }
      }
    }
    if (msg.taskId) {
      allTaskIds.add(msg.taskId)
      if (!taskIdsByThread.has(msg.threadKey)) {
        taskIdsByThread.set(msg.threadKey, new Set())
      }
      taskIdsByThread.get(msg.threadKey)!.add(msg.taskId)
    }
  }

  if (allTaskIds.size > 0) {
    const tasks = await db.task.findMany({
      where: { id: { in: [...allTaskIds] }, archivedAt: null },
      select: {
        id: true,
        status: true,
        runs: {
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: { platform: true },
        },
      },
    })
    const activeIds = new Set(
      tasks
        .filter((task) => ACTIVE_TASK_STATUSES.has(task.status))
        .map((task) => task.id)
    )
    const platformByTaskId = new Map<string, string | null>()
    for (const task of tasks) {
      platformByTaskId.set(task.id, task.runs?.[0]?.platform ?? null)
    }
    for (const [key, taskIds] of taskIdsByThread.entries()) {
      let count = 0
      let latestPlatform: string | null = null
      for (const id of taskIds) {
        if (activeIds.has(id)) count += 1
        if (!latestPlatform) {
          latestPlatform = platformByTaskId.get(id) ?? null
        }
      }
      const entry = stats.get(key)
      if (entry) {
        entry.activeTaskCount = count
        entry.latestPlatform = latestPlatform
      }
    }
  }

  return stats
}

const readLiveActivity = async (task: {
  status: string
  project?: { name: string; repoPath: string } | null
  runs?: Array<{
    platform: string
    logPath?: string | null
    externalReference?: string | null
  }>
}): Promise<string | null> => {
  if (!ACTIVE_TASK_STATUSES.has(task.status)) return null
  const latestRun = task.runs?.[0]
  if (!latestRun) return null
  const platform = latestRun.platform as RoleEvaluationToolId
  if (!ALLOWED_TOOLS.has(platform)) return null

  let repoRoot = ''
  try {
    repoRoot = resolveRepoRoot()
  } catch {
    return null
  }
  const projectRoot = task.project?.repoPath || repoRoot

  let sessionId = parseSessionReference(latestRun.externalReference).sessionId
  if (!sessionId && latestRun.logPath) {
    try {
      const logAbs = isVaultPath(latestRun.logPath)
        ? resolveVaultFile(latestRun.logPath, { repoRoot, allowMissing: true })
        : path.join(repoRoot, latestRun.logPath)
      sessionId = sessionIdFromLog(logAbs, platform) || ''
    } catch {
      sessionId = ''
    }
  }
  if (!sessionId) return null

  try {
    const trace = await readSessionTurnTrace({
      tool: platform,
      sessionId,
      projectRoot,
      limits: { messages: 6, tools: 8 },
    })
    const lastTool = trace.tools.at(-1)
    if (lastTool) {
      const label = lastTool.detail
        ? `${lastTool.name}: ${lastTool.detail}`
        : lastTool.name
      return label.length > 80 ? `${label.slice(0, 79)}…` : label
    }
    const lastAssistant = [...trace.messages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.content.trim())
    if (lastAssistant) {
      const line =
        lastAssistant.content
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find(Boolean) || ''
      return line.length > 80 ? `${line.slice(0, 79)}…` : line || null
    }
  } catch {
    return null
  }
  return null
}

const mapTaskSummary = (
  task: {
    id: string
    title: string
    status: string
    agentSlug: string
    readOnly: boolean
    mode: string
    projectId: string | null
    planPath?: string | null
    updatedAt: Date
    project?: { name: string; repoPath: string } | null
    workflow?: { templateKey: string } | null
    artifacts?: Array<{
      id: string
      path?: string | null
      kind?: string | null
      label?: string | null
      lastRunId?: string | null
    }>
    runs?: Array<{
      id: string
      platform: string
      status: string
      summary: string | null
      logPath?: string | null
      externalReference?: string | null
    }>
  },
  latestActivity: string | null = null
) => {
  const latestRun = task.runs?.[0] || null
  const reportArtifact =
    task.artifacts?.find(
      (item) =>
        item?.path &&
        (item.kind === 'report' || /\.md$/i.test(String(item.path)))
    ) || null
  const reportCandidate = reportArtifact?.path || task.planPath || null
  const latestOutput = reportCandidate
    ? readReportExcerpt(reportCandidate, task.project?.repoPath)
    : null
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    agentSlug: task.agentSlug,
    readOnly: task.readOnly,
    mode: task.mode,
    projectId: task.projectId,
    projectName: task.project?.name ?? null,
    latestRunId: latestRun?.id ?? null,
    latestRunPlatform: latestRun?.platform ?? null,
    latestRunStatus: latestRun?.status ?? null,
    latestRunExternalReference: latestRun?.externalReference ?? null,
    latestSummary: latestRun?.summary ?? null,
    latestOutput,
    latestActivity,
    artifactCount: task.artifacts?.length ?? 0,
    workflowTemplateKey: task.workflow?.templateKey ?? null,
    updatedAt: task.updatedAt,
  }
}

const THREAD_SUB_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/

export const parseThreadKey = (threadKey: string) => {
  const key = String(threadKey || '').trim()
  if (key.startsWith('scenario:')) {
    const scenarioKey = key.slice('scenario:'.length).trim()
    if (!scenarioKey) {
      throw new UserInputError('场景标识不能为空')
    }
    return { kind: 'scenario' as const, threadKey: key, scenarioKey }
  }
  if (key.startsWith('project:')) {
    const rest = key.slice('project:'.length).trim()
    if (!rest) {
      throw new UserInputError('项目会话标识不能为空')
    }
    const colonIdx = rest.startsWith('local:')
      ? rest.indexOf(':', 'local:'.length)
      : rest.indexOf(':')
    if (colonIdx === -1) {
      return {
        kind: 'project' as const,
        threadKey: key,
        projectId: rest,
        subId: null as string | null,
      }
    }
    const projectId = rest.slice(0, colonIdx).trim()
    const subId = rest.slice(colonIdx + 1).trim()
    if (!projectId || !THREAD_SUB_ID_RE.test(subId)) {
      throw new UserInputError('项目线程标识格式无效')
    }
    return {
      kind: 'project' as const,
      threadKey: key,
      projectId,
      subId,
    }
  }
  if (key.startsWith('thread:')) {
    const subId = key.slice('thread:'.length).trim()
    if (!THREAD_SUB_ID_RE.test(subId)) {
      throw new UserInputError('独立线程标识格式无效')
    }
    return {
      kind: 'thread' as const,
      threadKey: key,
      subId,
    }
  }
  throw new UserInputError(
    '会话标识无效，需以 scenario:、project: 或 thread: 开头'
  )
}

const resolveThreadTarget = async (threadKey: string) => {
  const parsed = parseThreadKey(threadKey)
  if (parsed.kind === 'scenario') {
    await ensureBuiltinScenarios()
    const scenario = await db.scenario.findUnique({
      where: { key: parsed.scenarioKey },
    })
    if (!scenario) {
      throw new UserInputError(`场景不存在：${parsed.scenarioKey}`)
    }
    return {
      kind: 'scenario' as const,
      threadKey: parsed.threadKey,
      scenario,
      project: null,
      subId: null as string | null,
    }
  }
  if (parsed.kind === 'project') {
    if (parsed.projectId.startsWith('local:')) {
      const registered =
        (await db.workspaceProject?.findMany?.({
          select: {
            id: true,
            key: true,
            name: true,
            repoPath: true,
            defaultBranch: true,
          },
        })) ?? []
      const local = findNativeLocalProjectById(
        parsed.projectId,
        registered.map((p) => p.repoPath)
      )
      if (!local) {
        throw new UserInputError('未找到对应的本地 Agent 项目')
      }
      const normLocal = normalizeDirPath(local.rootPath)
      if (normLocal) {
        let best: (typeof registered)[number] | null = null
        let bestLen = -1
        for (const item of registered) {
          const root = normalizeDirPath(item.repoPath)
          if (!root) continue
          if (
            normLocal === root ||
            normLocal.startsWith(`${root}${path.sep}`)
          ) {
            if (root.length > bestLen) {
              bestLen = root.length
              best = item
            }
          }
        }
        if (best) {
          return {
            kind: 'project' as const,
            threadKey: parsed.threadKey,
            scenario: null,
            project: best,
            subId: parsed.subId,
          }
        }
      }
      return {
        kind: 'project' as const,
        threadKey: parsed.threadKey,
        scenario: null,
        project: {
          id: local.projectId,
          key: local.projectKey,
          name: local.projectName,
          repoPath: local.rootPath || '',
          defaultBranch: '',
        },
        subId: parsed.subId,
      }
    }
    const project = await db.workspaceProject.findUnique({
      where: { id: parsed.projectId },
    })
    if (!project) {
      throw new UserInputError('目标项目不存在')
    }
    return {
      kind: 'project' as const,
      threadKey: parsed.threadKey,
      scenario: null,
      project,
      subId: parsed.subId,
    }
  }
  return {
    kind: 'thread' as const,
    threadKey: parsed.threadKey,
    scenario: null,
    project: null,
    subId: parsed.subId,
  }
}

export const scenarioWorkspace = async () => {
  await ensureBuiltinScenarios()
  const LOCAL_RUN_PLATFORMS = ['codex', 'antigravity', 'deepseek-harness']
  const MAX_LOCAL_THREADS_PER_GROUP = 60

  const [scenarioRows, projects, discoveredRows, recentRuns] =
    await Promise.all([
      db.scenario.findMany({
        orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
      }),
      db.workspaceProject.findMany({
        orderBy: { createdAt: 'asc' },
      }),
      db.scenarioMessage.findMany({
        where: {
          OR: [
            { threadKey: { startsWith: 'project:' } },
            { threadKey: { startsWith: 'thread:' } },
          ],
        },
        distinct: ['threadKey'],
        select: { threadKey: true },
      }),
      db.taskRun?.findMany
        ? db.taskRun.findMany({
            where: { platform: { in: LOCAL_RUN_PLATFORMS } },
            orderBy: [{ updatedAt: 'desc' }],
            take: 300,
            select: {
              id: true,
              title: true,
              platform: true,
              externalReference: true,
              primaryAgent: true,
              status: true,
              summary: true,
              taskId: true,
              projectKey: true,
              projectName: true,
              dispatchContext: true,
              startedAt: true,
              updatedAt: true,
              task: { select: { projectId: true } },
            },
          })
        : Promise.resolve([]),
    ])

  const allKeys = new Set<string>([
    ...scenarioRows.map((row) => `scenario:${row.key}`),
    ...projects.map((project) => `project:${project.id}`),
  ])
  for (const row of discoveredRows || []) {
    if (row?.threadKey) allKeys.add(row.threadKey)
  }

  const statsMap = await loadThreadStats([...allKeys])

  const scenarios = scenarioRows
    .filter((row) => row.kind !== 'AUTOMATION')
    .map((row) => toScenarioDto(row, statsMap.get(`scenario:${row.key}`)))

  type ThreadItemDto = {
    threadKey: string
    title: string
    projectId: string | null
    source: 'scenario' | 'local-run'
    platform: string | null
    runId: string | null
    taskId: string | null
    status: string | null
    lastMessagePreview: string | null
    lastActivityAt: Date | null
    activeTaskCount: number
    messageCount: number
    nativeOrder?: number | null
  }

  const projectThreadsByProject = new Map<string, ThreadItemDto[]>()
  const standaloneThreads: ThreadItemDto[] = []

  const knownProjectIds = new Set(projects.map((p) => p.id))
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]))
  const scenarioTaskIds = new Set<string>()

  for (const key of allKeys) {
    const stat = statsMap.get(key)
    if (!stat || stat.messageCount <= 0) continue
    for (const tid of stat.taskIds || []) scenarioTaskIds.add(tid)

    let parsed
    try {
      parsed = parseThreadKey(key)
    } catch {
      continue
    }

    if (
      parsed.kind === 'project' &&
      (knownProjectIds.has(parsed.projectId) ||
        parsed.projectId.startsWith('local:'))
    ) {
      const list = projectThreadsByProject.get(parsed.projectId) || []
      list.push({
        threadKey: key,
        title:
          stat.firstUserTitle ||
          stat.lastMessagePreview ||
          projectNameById.get(parsed.projectId) ||
          parsed.projectId.replace(/^local:/, '') ||
          '项目线程',
        projectId: parsed.projectId,
        source: 'scenario',
        platform: stat.latestPlatform ?? null,
        runId: null,
        taskId: null,
        status: null,
        lastMessagePreview: stat.lastMessagePreview,
        lastActivityAt: stat.lastActivityAt,
        activeTaskCount: stat.activeTaskCount,
        messageCount: stat.messageCount,
      })
      projectThreadsByProject.set(parsed.projectId, list)
    } else if (parsed.kind === 'thread') {
      standaloneThreads.push({
        threadKey: key,
        title: stat.firstUserTitle || stat.lastMessagePreview || '新线程',
        projectId: null,
        source: 'scenario',
        platform: stat.latestPlatform ?? null,
        runId: null,
        taskId: null,
        status: null,
        lastMessagePreview: stat.lastMessagePreview,
        lastActivityAt: stat.lastActivityAt,
        activeTaskCount: stat.activeTaskCount,
        messageCount: stat.messageCount,
      })
    }
  }

  // Match local CLI/client TaskRun threads into corresponding projects or standalone
  const matchProjectForRun = (run: {
    task?: { projectId?: string | null } | null
    projectKey?: string | null
    projectName?: string | null
  }): string | null => {
    const directId = run.task?.projectId
    if (directId && knownProjectIds.has(directId)) return directId

    const keyNeedle = String(run.projectKey || '')
      .trim()
      .toLowerCase()
    const nameNeedle = String(run.projectName || '')
      .trim()
      .toLowerCase()

    if (keyNeedle) {
      const byKey = projects.find(
        (p) =>
          p.key.toLowerCase() === keyNeedle ||
          path.basename(p.repoPath || '').toLowerCase() === keyNeedle
      )
      if (byKey) return byKey.id
    }
    if (nameNeedle) {
      const byName = projects.find((p) => p.name.toLowerCase() === nameNeedle)
      if (byName) return byName.id
    }
    return null
  }

  const GENERIC_LOCAL_PROJECT_NAMES = new Set([
    '',
    '.',
    '..',
    '/',
    'tmp',
    'temp',
    'users',
    'desktop',
    'downloads',
    'documents',
    'home',
    'root',
    path.basename(os.homedir()).toLowerCase(),
  ])

  const inferDiscoveredLocalProject = (run: {
    projectKey?: string | null
    projectName?: string | null
    summary?: string | null
  }): { projectId: string; projectKey: string; projectName: string } | null => {
    const rawKey = String(run.projectKey || '').trim()
    const rawName = String(run.projectName || '').trim()
    let key = rawKey || rawName
    let name = rawName || rawKey

    if (!key && !name) {
      const summaryMatch = String(run.summary || '')
        .trim()
        .match(/^(?:Codex|DeepSeek Harness|Antigravity)\s*·\s*(.+)$/i)
      if (summaryMatch?.[1]) {
        const extracted = summaryMatch[1].trim()
        key = extracted
        name = extracted
      }
    }

    if (!key && !name) return null
    const lowerKey = key.toLowerCase()
    const lowerName = name.toLowerCase()
    if (
      GENERIC_LOCAL_PROJECT_NAMES.has(lowerKey) ||
      GENERIC_LOCAL_PROJECT_NAMES.has(lowerName)
    ) {
      return null
    }
    const slug =
      lowerKey
        .replace(/[^a-z0-9\u4e00-\u9fa5._-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'workspace'
    return {
      projectId: `local:${slug}`,
      projectKey: key,
      projectName: name,
    }
  }

  const localGroups = new Map<
    string,
    {
      run: {
        id: string
        title: string
        platform: string
        status: string
        summary?: string | null
        taskId?: string | null
        projectKey?: string | null
        projectName?: string | null
        updatedAt: Date
        startedAt: Date
        task?: { projectId?: string | null } | null
      }
      turnCount: number
      hasActive: boolean
      sessionIds: Set<string>
    }
  >()

  const extractContinuedFrom = (dispatchContext: unknown): string | null => {
    if (
      !dispatchContext ||
      typeof dispatchContext !== 'object' ||
      Array.isArray(dispatchContext)
    ) {
      return null
    }
    const raw = (dispatchContext as Record<string, unknown>)
      .continuedFromSessionId
    return typeof raw === 'string' && raw.trim() ? raw.trim() : null
  }

  for (const run of recentRuns || []) {
    if (run.taskId && scenarioTaskIds.has(run.taskId)) continue
    const ref = parseSessionReference(run.externalReference)
    const continuedFrom = extractContinuedFrom(
      (run as { dispatchContext?: unknown }).dispatchContext
    )
    const groupKey = run.taskId
      ? `task:${run.taskId}`
      : ref.sessionId
        ? `${run.platform}:${ref.sessionId}`
        : `run:${run.id}`
    const isActive = ACTIVE_TASK_STATUSES.has(run.status)
    const existing = localGroups.get(groupKey)
    if (!existing) {
      const sessionIds = new Set<string>()
      if (ref.sessionId) sessionIds.add(ref.sessionId)
      if (continuedFrom) sessionIds.add(continuedFrom)
      localGroups.set(groupKey, {
        run,
        turnCount: 1,
        hasActive: isActive,
        sessionIds,
      })
    } else {
      existing.turnCount += 1
      if (isActive) existing.hasActive = true
      if (ref.sessionId) existing.sessionIds.add(ref.sessionId)
      if (continuedFrom) existing.sessionIds.add(continuedFrom)
    }
  }

  const localStandalone: ThreadItemDto[] = []
  const localByProject = new Map<string, ThreadItemDto[]>()
  const registeredProjectPlatforms = new Map<string, Set<string>>()
  const registeredProjectPositions = new Map<string, Record<string, number>>()
  const discoveredProjects = new Map<
    string,
    {
      projectId: string
      projectKey: string
      projectName: string
      rootPath: string | null
      platforms: Set<string>
      positionsByPlatform: Record<string, number>
      minPosition: number
      threads: ThreadItemDto[]
    }
  >()
  const discoveredKeyById = new Map<string, string>()

  const registeredWithPaths = projects
    .map((project) => ({
      id: project.id,
      normalizedPath: normalizeDirPath(project.repoPath),
    }))
    .filter((item) => Boolean(item.normalizedPath))

  const matchRegisteredProjectByPath = (
    dirPath: string | null | undefined
  ): string | null => {
    const normalized = normalizeDirPath(dirPath)
    if (!normalized) return null
    let best: { id: string; len: number } | null = null
    for (const item of registeredWithPaths) {
      if (
        normalized === item.normalizedPath ||
        normalized.startsWith(`${item.normalizedPath}${path.sep}`)
      ) {
        if (!best || item.normalizedPath.length > best.len) {
          best = { id: item.id, len: item.normalizedPath.length }
        }
      }
    }
    return best?.id ?? null
  }

  const ensureDiscoveredBucket = (opts: {
    projectId: string
    projectKey: string
    projectName: string
    rootPath?: string | null
    platform?: string | null
    position?: number
  }) => {
    const normalizedRoot = normalizeDirPath(opts.rootPath)
    const mapKey = normalizedRoot
      ? `path:${normalizedRoot.toLowerCase()}`
      : discoveredKeyById.get(opts.projectId) || opts.projectId
    let bucket = discoveredProjects.get(mapKey)
    if (!bucket) {
      const idBase =
        opts.projectId || `local:${slugifyLocalProject(opts.projectKey)}`
      // Ensure unique projectId across buckets with different paths but identical basename
      let uniqueId = idBase
      if (
        discoveredKeyById.has(uniqueId) &&
        discoveredKeyById.get(uniqueId) !== mapKey
      ) {
        let suffix = 2
        while (discoveredKeyById.has(`${idBase}-${suffix}`)) suffix += 1
        uniqueId = `${idBase}-${suffix}`
      }
      bucket = {
        projectId: uniqueId,
        projectKey: opts.projectKey,
        projectName: opts.projectName,
        rootPath: normalizedRoot || null,
        platforms: new Set<string>(),
        positionsByPlatform: {},
        minPosition:
          typeof opts.position === 'number'
            ? opts.position
            : Number.MAX_SAFE_INTEGER,
        threads: [],
      }
      discoveredProjects.set(mapKey, bucket)
      discoveredKeyById.set(uniqueId, mapKey)
    }
    if (opts.platform) bucket.platforms.add(opts.platform)
    if (typeof opts.position === 'number') {
      if (opts.platform && bucket.positionsByPlatform[opts.platform] == null) {
        bucket.positionsByPlatform[opts.platform] = opts.position
      }
      if (opts.position < bucket.minPosition) {
        bucket.minPosition = opts.position
      }
    }
    return bucket
  }

  const bareSessionKey = (platform: string, rawSessionId: string) => {
    const base =
      platform === 'deepseek-harness'
        ? rawSessionId.replace(/^session-/, '')
        : rawSessionId
    return `${platform}:${base}`
  }

  const localGroupBySession = new Map<
    string,
    {
      groupKey: string
      group: {
        run: {
          id: string
          title: string
          platform: string
          status: string
          summary?: string | null
          taskId?: string | null
          projectKey?: string | null
          projectName?: string | null
          updatedAt: Date
          startedAt: Date
          task?: { projectId?: string | null } | null
        }
        turnCount: number
        hasActive: boolean
        sessionIds: Set<string>
      }
    }
  >()
  for (const [groupKey, group] of localGroups.entries()) {
    for (const sid of group.sessionIds) {
      localGroupBySession.set(bareSessionKey(group.run.platform, sid), {
        groupKey,
        group,
      })
    }
  }

  const consumedLocalGroups = new Set<string>()
  const nativeStates = loadAllNativeAgentStates()
  const allNativeProjects: NativeAgentProject[] = [
    ...nativeStates.codex.projects,
    ...nativeStates.dsh.projects,
    ...nativeStates.antigravity.projects,
  ]
  const allNativeThreads: NativeAgentThread[] = [
    ...nativeStates.codex.threads,
    ...nativeStates.dsh.threads,
    ...nativeStates.antigravity.threads,
  ]

  // 1) Register authoritative native projects first (including empty projects)
  for (const np of allNativeProjects) {
    const regId = matchRegisteredProjectByPath(np.rootPath)
    if (regId) {
      const set = registeredProjectPlatforms.get(regId) || new Set<string>()
      set.add(np.platform)
      registeredProjectPlatforms.set(regId, set)
      const posMap = registeredProjectPositions.get(regId) || {}
      if (posMap[np.platform] == null) posMap[np.platform] = np.position
      registeredProjectPositions.set(regId, posMap)
      continue
    }
    const baseKey = path.basename(np.rootPath) || np.name
    ensureDiscoveredBucket({
      projectId: `local:${slugifyLocalProject(baseKey)}`,
      projectKey: baseKey,
      projectName: np.name || baseKey,
      rootPath: np.rootPath,
      platform: np.platform,
      position: np.position,
    })
  }

  // 2) Merge authoritative native threads (deduplicated against TaskRun by platform:sessionId)
  for (const nt of allNativeThreads) {
    const sessionLookupKey = bareSessionKey(nt.platform, nt.sessionId)
    const matchedLocal = localGroupBySession.get(sessionLookupKey)
    if (matchedLocal) {
      if (consumedLocalGroups.has(matchedLocal.groupKey)) continue
      consumedLocalGroups.add(matchedLocal.groupKey)
    }

    const regId = matchRegisteredProjectByPath(nt.projectPath)
    const syntheticRunId = formatSyntheticSessionRunId(
      nt.platform,
      nt.sessionId
    )
    const useExistingRun = Boolean(matchedLocal)
    const dbRun = matchedLocal?.group.run
    const dbRunMs = dbRun
      ? new Date(dbRun.updatedAt || dbRun.startedAt).getTime()
      : 0
    const ntMs = nt.updatedAt.getTime()
    const dbIsTerminalFailure = Boolean(
      dbRun &&
      !matchedLocal!.group.hasActive &&
      (dbRun.status === 'FAILED' || dbRun.status === 'CANCELLED') &&
      dbRunMs >= ntMs
    )
    const runId = useExistingRun ? dbRun!.id : syntheticRunId
    const taskId = useExistingRun ? (dbRun!.taskId ?? null) : null
    const isRunning =
      nt.status === 'RUNNING' || Boolean(matchedLocal?.group.hasActive)
    const status = useExistingRun
      ? matchedLocal!.group.hasActive
        ? dbRun!.status
        : dbIsTerminalFailure
          ? dbRun!.status
          : nt.status
      : nt.status
    const rawDbSummary = String(dbRun?.summary || '')
      .replace(/\s+/g, ' ')
      .trim()
    const lastMessagePreview =
      dbIsTerminalFailure && rawDbSummary
        ? rawDbSummary.length > 60
          ? `${rawDbSummary.slice(0, 59)}…`
          : rawDbSummary
        : nt.summary
    const turnCount = useExistingRun
      ? Math.max(matchedLocal!.group.turnCount, nt.turnCount)
      : nt.turnCount

    const dto: ThreadItemDto = {
      threadKey: `run:${runId}`,
      title: nt.title,
      projectId: regId,
      source: 'local-run',
      platform: nt.platform,
      runId,
      taskId,
      status,
      lastMessagePreview,
      lastActivityAt: matchedLocal?.group.hasActive
        ? new Date(Math.max(dbRunMs, ntMs))
        : nt.updatedAt,
      activeTaskCount: isRunning ? 1 : 0,
      messageCount: turnCount,
      nativeOrder: nt.nativeOrder,
    }

    if (regId) {
      const set = registeredProjectPlatforms.get(regId) || new Set<string>()
      set.add(nt.platform)
      registeredProjectPlatforms.set(regId, set)
      const list = localByProject.get(regId) || []
      if (list.length < MAX_LOCAL_THREADS_PER_GROUP) {
        list.push(dto)
        localByProject.set(regId, list)
      }
    } else if (nt.projectPath) {
      const baseKey =
        path.basename(nt.projectPath) || nt.projectName || 'workspace'
      const bucket = ensureDiscoveredBucket({
        projectId: `local:${slugifyLocalProject(baseKey)}`,
        projectKey: baseKey,
        projectName: nt.projectName || baseKey,
        rootPath: nt.projectPath,
        platform: nt.platform,
      })
      if (bucket.threads.length < MAX_LOCAL_THREADS_PER_GROUP) {
        bucket.threads.push(dto)
      }
    } else if (localStandalone.length < MAX_LOCAL_THREADS_PER_GROUP) {
      localStandalone.push(dto)
    }
  }

  // 3) Process remaining unconsumed TaskRun localGroups (backward-compat & non-indexed sessions)
  for (const [groupKey, group] of localGroups.entries()) {
    if (consumedLocalGroups.has(groupKey)) continue
    const run = group.run
    const matchedProjectId = matchProjectForRun(run)
    const discoveredProject = matchedProjectId
      ? null
      : inferDiscoveredLocalProject(run)
    const rawTitle = String(run.title || '')
      .replace(/\s+/g, ' ')
      .trim()
    const compactTitle =
      rawTitle.length > 42
        ? `${rawTitle.slice(0, 41)}…`
        : rawTitle || '本机会话'
    const rawSummary = String(run.summary || '')
      .replace(/\s+/g, ' ')
      .trim()
    const dto: ThreadItemDto = {
      threadKey: `run:${run.id}`,
      title: compactTitle,
      projectId: matchedProjectId,
      source: 'local-run',
      platform: run.platform,
      runId: run.id,
      taskId: run.taskId ?? null,
      status: run.status,
      lastMessagePreview: rawSummary
        ? rawSummary.length > 60
          ? `${rawSummary.slice(0, 59)}…`
          : rawSummary
        : null,
      lastActivityAt: run.updatedAt || run.startedAt,
      activeTaskCount: group.hasActive ? 1 : 0,
      messageCount: group.turnCount,
    }
    if (matchedProjectId) {
      const set =
        registeredProjectPlatforms.get(matchedProjectId) || new Set<string>()
      set.add(run.platform)
      registeredProjectPlatforms.set(matchedProjectId, set)
      const list = localByProject.get(matchedProjectId) || []
      if (list.length < MAX_LOCAL_THREADS_PER_GROUP) {
        list.push(dto)
        localByProject.set(matchedProjectId, list)
      }
    } else if (discoveredProject) {
      const bucket = ensureDiscoveredBucket({
        projectId: discoveredProject.projectId,
        projectKey: discoveredProject.projectKey,
        projectName: discoveredProject.projectName,
        platform: run.platform,
      })
      if (bucket.threads.length < MAX_LOCAL_THREADS_PER_GROUP) {
        bucket.threads.push(dto)
      }
    } else if (localStandalone.length < MAX_LOCAL_THREADS_PER_GROUP) {
      localStandalone.push(dto)
    }
  }

  for (const [projId, localList] of localByProject.entries()) {
    const existing = projectThreadsByProject.get(projId) || []
    projectThreadsByProject.set(projId, [...existing, ...localList])
  }
  for (const [projId, persistedList] of projectThreadsByProject.entries()) {
    if (!projId.startsWith('local:')) continue
    const mapKey = discoveredKeyById.get(projId)
    const bucket = mapKey ? discoveredProjects.get(mapKey) : null
    if (bucket) {
      bucket.threads.push(...persistedList)
    } else {
      const label = projId.replace(/^local:/, '') || 'workspace'
      const createdBucket = ensureDiscoveredBucket({
        projectId: projId,
        projectKey: label,
        projectName: label,
      })
      createdBucket.threads.push(...persistedList)
    }
  }
  standaloneThreads.push(...localStandalone)

  const sortByLatest = <T extends { lastActivityAt: Date | null }>(
    a: T,
    b: T
  ) =>
    (b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0) -
    (a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0)

  standaloneThreads.sort(sortByLatest)

  const registeredProjectThreads = projects.map((project) => {
    const defaultKey = `project:${project.id}`
    const threads = (projectThreadsByProject.get(project.id) || []).sort(
      sortByLatest
    )
    const latest = threads[0]
    const totalActive = threads.reduce(
      (sum, item) => sum + item.activeTaskCount,
      0
    )
    const platforms = registeredProjectPlatforms.get(project.id) || new Set()
    for (const t of threads) {
      if (t.platform) platforms.add(t.platform)
    }
    return {
      projectId: project.id,
      projectKey: project.key,
      projectName: project.name,
      rootPath: project.repoPath || null,
      defaultBranch: project.defaultBranch,
      gitValid: true,
      platforms: [...platforms],
      nativePositions: registeredProjectPositions.get(project.id) || {},
      threadKey: defaultKey,
      lastMessagePreview: latest?.lastMessagePreview ?? null,
      lastActivityAt: latest?.lastActivityAt ?? null,
      activeTaskCount: totalActive,
      threads,
    }
  })

  const discoveredProjectThreads = [...discoveredProjects.values()]
    .map((entry) => {
      const threads = [...entry.threads].sort(sortByLatest)
      const latest = threads[0]
      const totalActive = threads.reduce(
        (sum, item) => sum + item.activeTaskCount,
        0
      )
      return {
        projectId: entry.projectId,
        projectKey: entry.projectKey,
        projectName: entry.projectName,
        rootPath: entry.rootPath || null,
        defaultBranch: '',
        gitValid: false,
        platforms: [...entry.platforms],
        nativePositions: entry.positionsByPlatform,
        minPosition: entry.minPosition,
        threadKey: `local-project:${entry.projectKey}`,
        lastMessagePreview: latest?.lastMessagePreview ?? null,
        lastActivityAt: latest?.lastActivityAt ?? null,
        activeTaskCount: totalActive,
        threads,
      }
    })
    .sort((a, b) => {
      const aHas = a.threads.length > 0 ? 1 : 0
      const bHas = b.threads.length > 0 ? 1 : 0
      if (aHas !== bHas) return bHas - aHas
      const timeDiff =
        (b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0) -
        (a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0)
      if (timeDiff !== 0) return timeDiff
      return a.minPosition - b.minPosition
    })
    .map(({ minPosition: _minPosition, ...rest }) => rest)

  const projectThreads = [
    ...registeredProjectThreads,
    ...discoveredProjectThreads,
  ]

  return { scenarios, projectThreads, standaloneThreads }
}

export const scenarioThread = async ({
  threadKey,
  limit = 80,
}: {
  threadKey: string
  limit?: number | null
}) => {
  const target = await resolveThreadTarget(threadKey)
  const take = Math.max(10, Math.min(200, limit || 80))

  const messagesDesc = await db.scenarioMessage.findMany({
    where: { threadKey: target.threadKey },
    orderBy: { createdAt: 'desc' },
    take,
  })
  let messages = messagesDesc.reverse()

  const taskIds = [
    ...new Set(
      messages
        .map((msg) => msg.taskId)
        .filter((id): id is string => Boolean(id))
    ),
  ]

  const taskRows =
    taskIds.length > 0
      ? await db.task.findMany({
          where: { id: { in: taskIds }, archivedAt: null },
          include: {
            project: { select: { name: true, repoPath: true } },
            workflow: { select: { templateKey: true } },
            artifacts: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                path: true,
                kind: true,
                label: true,
                lastRunId: true,
              },
            },
            runs: {
              orderBy: { startedAt: 'desc' },
              take: 1,
              select: {
                id: true,
                platform: true,
                status: true,
                summary: true,
                logPath: true,
                externalReference: true,
              },
            },
          },
        })
      : []

  if (taskRows.length > 0) {
    const syncedCount = await syncExternalSessionMessages({
      threadKey: target.threadKey,
      scenarioId: target.kind === 'scenario' ? target.scenario.id : null,
      taskRows,
      existingMessages: messages,
    }).catch(() => 0)
    if (syncedCount > 0) {
      const refreshedDesc = await db.scenarioMessage.findMany({
        where: { threadKey: target.threadKey },
        orderBy: { createdAt: 'desc' },
        take,
      })
      messages = refreshedDesc.reverse()
    }
  }

  const taskSummaries = await Promise.all(
    taskRows.map(async (row) =>
      mapTaskSummary(row, await readLiveActivity(row))
    )
  )
  const taskMap = new Map(taskSummaries.map((item) => [item.id, item]))

  const sortedTasks = [...taskSummaries].sort((a, b) => {
    const aActive = ACTIVE_TASK_STATUSES.has(a.status) ? 0 : 1
    const bActive = ACTIVE_TASK_STATUSES.has(b.status) ? 0 : 1
    if (aActive !== bActive) return aActive - bActive
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })

  const statsMap = await loadThreadStats([target.threadKey])

  if (target.kind === 'scenario') {
    const scenario = toScenarioDto(
      target.scenario,
      statsMap.get(target.threadKey)
    )
    return {
      threadKey: target.threadKey,
      title: scenario.name,
      subtitle: scenario.description,
      greeting:
        scenario.greeting ||
        `你好，告诉我你想在「${scenario.name}」里推进什么任务。`,
      placeholder:
        scenario.placeholder || `在「${scenario.name}」中描述你的目标…`,
      scenario,
      projectId: scenario.defaultProjectId,
      projectName: null,
      messages: messages.map((msg) => {
        const meta = parseMeta(msg.metaJson)
        return {
          id: msg.id,
          threadKey: msg.threadKey,
          scenarioId: msg.scenarioId,
          role: msg.role,
          content: msg.content,
          taskId: msg.taskId,
          runbookRunId: msg.runbookRunId,
          tool: meta.tool,
          agentSlug: meta.agentSlug,
          actionLabel: meta.actionLabel,
          source: meta.source,
          task: msg.taskId ? (taskMap.get(msg.taskId) ?? null) : null,
          createdAt: msg.createdAt,
        }
      }),
      tasks: sortedTasks,
    }
  }

  if (target.kind === 'thread') {
    const threadStat = statsMap.get(target.threadKey)
    return {
      threadKey: target.threadKey,
      title: threadStat?.firstUserTitle || '新线程',
      subtitle: '独立线程 · 未绑定项目',
      greeting: '你好，这是一个独立线程，直接告诉我你想查什么或处理什么。',
      placeholder: '输入你想推进的任务或问题…',
      scenario: null,
      projectId: null,
      projectName: null,
      messages: messages.map((msg) => {
        const meta = parseMeta(msg.metaJson)
        return {
          id: msg.id,
          threadKey: msg.threadKey,
          scenarioId: msg.scenarioId,
          role: msg.role,
          content: msg.content,
          taskId: msg.taskId,
          runbookRunId: msg.runbookRunId,
          tool: meta.tool,
          agentSlug: meta.agentSlug,
          actionLabel: meta.actionLabel,
          source: meta.source,
          task: msg.taskId ? (taskMap.get(msg.taskId) ?? null) : null,
          createdAt: msg.createdAt,
        }
      }),
      tasks: sortedTasks,
    }
  }

  const project = target.project
  const projectStat = statsMap.get(target.threadKey)
  return {
    threadKey: target.threadKey,
    title:
      target.subId && projectStat?.firstUserTitle
        ? projectStat.firstUserTitle
        : project.name,
    subtitle: `${project.name} · 默认分支 ${project.defaultBranch}`,
    greeting: `你好，当前已绑定项目「${project.name}」（${project.defaultBranch}），直接告诉我你想查什么或改什么。`,
    placeholder: `先帮我看下 ${project.name} 最近的改动与待办`,
    scenario: null,
    projectId: project.id,
    projectName: project.name,
    messages: messages.map((msg) => {
      const meta = parseMeta(msg.metaJson)
      return {
        id: msg.id,
        threadKey: msg.threadKey,
        scenarioId: msg.scenarioId,
        role: msg.role,
        content: msg.content,
        taskId: msg.taskId,
        runbookRunId: msg.runbookRunId,
        tool: meta.tool,
        agentSlug: meta.agentSlug,
        actionLabel: meta.actionLabel,
        source: meta.source,
        task: msg.taskId ? (taskMap.get(msg.taskId) ?? null) : null,
        createdAt: msg.createdAt,
      }
    }),
    tasks: sortedTasks,
  }
}

export const parseTemplateConfig = (
  raw: string | null | undefined
): ScenarioTemplateConfig => {
  if (!raw) return defaultTemplateConfig()
  try {
    const parsed = JSON.parse(raw) as Partial<ScenarioTemplateConfig>
    if (!parsed || typeof parsed !== 'object') return defaultTemplateConfig()
    const guardrailMode = ALLOWED_GUARDRAIL_MODES.has(
      parsed.guardrailMode as ScenarioGuardrailMode
    )
      ? (parsed.guardrailMode as ScenarioGuardrailMode)
      : 'NONE'
    const confirmNotice = safeTrim(parsed.confirmNotice, 400)
    const parameters: ScenarioParameter[] = Array.isArray(parsed.parameters)
      ? parsed.parameters
          .filter(
            (item) =>
              item &&
              typeof item === 'object' &&
              typeof item.key === 'string' &&
              PARAM_KEY_RE.test(item.key.trim())
          )
          .slice(0, 6)
          .map((item) => ({
            key: safeTrim(item.key, 32),
            label: safeTrim(item.label, 40) || safeTrim(item.key, 32),
            type: ALLOWED_PARAM_TYPES.has(item.type) ? item.type : 'text',
            placeholder: safeTrim(item.placeholder, 120),
            defaultValue: safeTrim(item.defaultValue, 400),
            options: Array.isArray(item.options)
              ? item.options
                  .map((opt) => safeTrim(opt, 60))
                  .filter(Boolean)
                  .slice(0, 12)
              : [],
            required: Boolean(item.required),
          }))
      : []
    const agentChain: ScenarioChainStep[] = Array.isArray(parsed.agentChain)
      ? parsed.agentChain
          .filter(
            (step) =>
              step &&
              typeof step === 'object' &&
              typeof step.agentSlug === 'string' &&
              step.agentSlug.trim().length > 0
          )
          .slice(0, 3)
          .map((step, idx) => ({
            agentSlug: safeTrim(step.agentSlug, 120),
            name: safeTrim(step.name, 40) || `步骤 ${idx + 1}`,
            goal: safeTrim(step.goal, 800),
          }))
      : []
    const schedule =
      parsed.schedule && typeof parsed.schedule === 'object'
        ? (() => {
            const weekday = clampInt(parsed.schedule.weekday, 0, 6, 1)
            const weekdays = Array.isArray(parsed.schedule.weekdays)
              ? [
                  ...new Set(
                    parsed.schedule.weekdays
                      .map((d) => Number(d))
                      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
                  ),
                ].sort((a, b) => a - b)
              : []
            const skills = Array.isArray(parsed.schedule.skills)
              ? [
                  ...new Set(
                    parsed.schedule.skills
                      .map((s) => safeTrim(s, 80))
                      .filter(Boolean)
                  ),
                ].slice(0, 10)
              : []
            return {
              enabled: Boolean(parsed.schedule.enabled),
              frequency: ALLOWED_SCHEDULE_FREQUENCIES.has(
                parsed.schedule.frequency as ScenarioScheduleFrequency
              )
                ? (parsed.schedule.frequency as ScenarioScheduleFrequency)
                : 'DAILY',
              hour: clampInt(parsed.schedule.hour, 0, 23, 9),
              minute: clampInt(parsed.schedule.minute, 0, 59, 0),
              weekday,
              weekdays,
              intervalHours: clampInt(parsed.schedule.intervalHours, 1, 24, 6),
              skills,
              prompt: safeTrim(parsed.schedule.prompt, 1500),
              lastRunAt:
                typeof parsed.schedule.lastRunAt === 'string' &&
                parsed.schedule.lastRunAt.trim()
                  ? parsed.schedule.lastRunAt.trim()
                  : null,
              lastRunKey:
                typeof parsed.schedule.lastRunKey === 'string' &&
                parsed.schedule.lastRunKey.trim()
                  ? parsed.schedule.lastRunKey.trim()
                  : null,
            }
          })()
        : null
    return { guardrailMode, confirmNotice, parameters, agentChain, schedule }
  } catch {
    return defaultTemplateConfig()
  }
}

const ALLOWED_GUARDRAIL_MODES = new Set<ScenarioGuardrailMode>([
  'NONE',
  'READ_ONLY',
  'REQUIRE_CONFIRM',
])
const ALLOWED_PARAM_TYPES = new Set<'text' | 'textarea' | 'select'>([
  'text',
  'textarea',
  'select',
])
const PARAM_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/

const normalizeTemplateConfig = (
  input:
    | {
        guardrailMode?: string | null
        confirmNotice?: string | null
        parameters?: Array<{
          key: string
          label: string
          type?: string | null
          placeholder?: string | null
          defaultValue?: string | null
          options?: string[] | null
          required?: boolean | null
        }> | null
        agentChain?: Array<{
          agentSlug: string
          name?: string | null
          goal?: string | null
        }> | null
        schedule?: {
          enabled?: boolean | null
          frequency?: string | null
          hour?: number | null
          minute?: number | null
          weekday?: number | null
          weekdays?: number[] | null
          intervalHours?: number | null
          skills?: string[] | null
          prompt?: string | null
        } | null
      }
    | null
    | undefined,
  existingSchedule?: ScenarioSchedule | null
): ScenarioTemplateConfig => {
  if (!input || typeof input !== 'object') return defaultTemplateConfig()
  const rawMode =
    typeof input.guardrailMode === 'string'
      ? input.guardrailMode.trim().toUpperCase()
      : 'NONE'
  if (!ALLOWED_GUARDRAIL_MODES.has(rawMode as ScenarioGuardrailMode)) {
    throw new UserInputError(`不支持的执行护栏模式：${rawMode}`)
  }
  const guardrailMode = rawMode as ScenarioGuardrailMode
  const confirmNotice = safeTrim(input.confirmNotice, 400)

  const seenKeys = new Set<string>()
  const parameters: ScenarioParameter[] = []
  if (Array.isArray(input.parameters)) {
    if (input.parameters.length > 6) {
      throw new UserInputError('单个场景最多支持 6 个参数变量')
    }
    for (const rawParam of input.parameters) {
      const key = safeTrim(rawParam?.key, 32)
      if (!key) continue
      if (!PARAM_KEY_RE.test(key)) {
        throw new UserInputError(
          `参数标识「${key}」格式无效，需以字母开头，仅含字母/数字/_/-`
        )
      }
      if (seenKeys.has(key)) {
        throw new UserInputError(`参数标识「${key}」重复`)
      }
      seenKeys.add(key)
      const label = safeTrim(rawParam?.label, 40) || key
      const rawType = safeTrim(rawParam?.type, 16) || 'text'
      if (!ALLOWED_PARAM_TYPES.has(rawType as 'text' | 'textarea' | 'select')) {
        throw new UserInputError(`参数「${label}」类型无效：${rawType}`)
      }
      const options = Array.isArray(rawParam?.options)
        ? rawParam.options
            .map((opt) => safeTrim(opt, 60))
            .filter(Boolean)
            .slice(0, 12)
        : []
      parameters.push({
        key,
        label,
        type: rawType as 'text' | 'textarea' | 'select',
        placeholder: safeTrim(rawParam?.placeholder, 120),
        defaultValue: safeTrim(rawParam?.defaultValue, 400),
        options,
        required: Boolean(rawParam?.required),
      })
    }
  }

  const agentChain: ScenarioChainStep[] = []
  if (Array.isArray(input.agentChain)) {
    if (input.agentChain.length > 3) {
      throw new UserInputError('多岗位串联最多支持 3 个步骤')
    }
    if (input.agentChain.length === 1) {
      throw new UserInputError('多岗位串联至少需要 2 个步骤，单岗位请直接清空')
    }
    input.agentChain.forEach((rawStep, idx) => {
      const stepSlug = safeTrim(rawStep?.agentSlug, 120)
      if (!stepSlug) {
        throw new UserInputError(`串联步骤 ${idx + 1} 必须选择岗位`)
      }
      validateAgentSlug(stepSlug)
      agentChain.push({
        agentSlug: stepSlug,
        name: safeTrim(rawStep?.name, 40) || `步骤 ${idx + 1}`,
        goal: safeTrim(rawStep?.goal, 800),
      })
    })
  }

  let schedule: ScenarioSchedule | null = existingSchedule ?? null
  if (input.schedule !== undefined) {
    if (input.schedule === null) {
      schedule = null
    } else {
      const rawFreq =
        typeof input.schedule.frequency === 'string'
          ? input.schedule.frequency.trim().toUpperCase()
          : 'DAILY'
      const frequency = ALLOWED_SCHEDULE_FREQUENCIES.has(
        rawFreq as ScenarioScheduleFrequency
      )
        ? (rawFreq as ScenarioScheduleFrequency)
        : 'DAILY'
      const enabled = Boolean(input.schedule.enabled)
      const prompt = safeTrim(input.schedule.prompt, 1500)
      if (enabled && !prompt) {
        throw new UserInputError('开启定时巡检时必须填写巡检指令')
      }
      const weekday = clampInt(input.schedule.weekday, 0, 6, 1)
      const weekdays = Array.isArray(input.schedule.weekdays)
        ? [
            ...new Set(
              input.schedule.weekdays
                .map((d) => Number(d))
                .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
            ),
          ].sort((a, b) => a - b)
        : (existingSchedule?.weekdays ?? [])
      const skills = Array.isArray(input.schedule.skills)
        ? [
            ...new Set(
              input.schedule.skills.map((s) => safeTrim(s, 80)).filter(Boolean)
            ),
          ].slice(0, 10)
        : (existingSchedule?.skills ?? [])
      schedule = {
        enabled,
        frequency,
        hour: clampInt(input.schedule.hour, 0, 23, 9),
        minute: clampInt(input.schedule.minute, 0, 59, 0),
        weekday: weekdays[0] ?? weekday,
        weekdays,
        intervalHours: clampInt(input.schedule.intervalHours, 1, 24, 6),
        skills,
        prompt,
        lastRunAt: existingSchedule?.lastRunAt ?? null,
        lastRunKey: existingSchedule?.lastRunKey ?? null,
      }
    }
  }

  return { guardrailMode, confirmNotice, parameters, agentChain, schedule }
}

export const renderTemplatePrompt = (
  content: string,
  parameters: ScenarioParameter[],
  rawValues?: unknown
): string => {
  if (!parameters.length) return content
  const valuesObj =
    rawValues && typeof rawValues === 'object' && !Array.isArray(rawValues)
      ? (rawValues as Record<string, unknown>)
      : null
  const hasPlaceholders = /\{\{\s*[a-zA-Z][a-zA-Z0-9_-]{0,31}\s*\}\}/.test(
    content
  )
  // 普通自由聊天未传参数且指令中没有占位符时，直接原样放行，不阻塞对话
  if (!valuesObj && !hasPlaceholders) return content

  const resolvedMap = new Map<string, string>()
  const missingRequired: string[] = []
  for (const param of parameters) {
    const raw = valuesObj?.[param.key]
    const value =
      typeof raw === 'string'
        ? raw.trim()
        : raw == null
          ? param.defaultValue.trim()
          : String(raw).trim()
    if (param.required && !value) {
      missingRequired.push(param.label)
    }
    resolvedMap.set(param.key, value)
  }

  if (missingRequired.length > 0) {
    throw new UserInputError(`请先填写必填参数：${missingRequired.join('、')}`)
  }

  const referenced = new Set<string>()
  const replaced = content.replace(
    /\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,31})\s*\}\}/g,
    (match, key: string) => {
      if (!resolvedMap.has(key)) return match
      referenced.add(key)
      return resolvedMap.get(key) ?? ''
    }
  )

  const extraLines: string[] = []
  for (const param of parameters) {
    if (referenced.has(param.key)) continue
    const val = resolvedMap.get(param.key)
    if (!val) continue
    extraLines.push(`- ${param.label}：${val}`)
  }

  if (!extraLines.length) return replaced.trim()
  return `${replaced.trim()}\n\n## 参数输入\n${extraLines.join('\n')}`.trim()
}

export const saveScenario = async ({
  input,
}: {
  input: {
    id?: string | null
    key?: string | null
    name: string
    description?: string | null
    greeting?: string | null
    placeholder?: string | null
    icon?: string | null
    kind?: string | null
    agentSlug?: string | null
    defaultTool?: string | null
    defaultProjectId?: string | null
    workflowTemplateKey?: string | null
    systemPrompt?: string | null
    quickActions?: Array<{
      id?: string | null
      label: string
      prompt: string
      kind?: string | null
    }> | null
    templateConfig?: {
      guardrailMode?: string | null
      confirmNotice?: string | null
      parameters?: Array<{
        key: string
        label: string
        type?: string | null
        placeholder?: string | null
        defaultValue?: string | null
        options?: string[] | null
        required?: boolean | null
      }> | null
      agentChain?: Array<{
        agentSlug: string
        name?: string | null
        goal?: string | null
      }> | null
      schedule?: {
        enabled?: boolean | null
        frequency?: string | null
        hour?: number | null
        minute?: number | null
        weekday?: number | null
        weekdays?: number[] | null
        intervalHours?: number | null
        skills?: string[] | null
        prompt?: string | null
      } | null
    } | null
    readOnly?: boolean | null
  }
}) => {
  const name = safeTrim(input?.name, 60)
  if (!name) throw new UserInputError('场景名称不能为空')

  const description = safeTrim(input?.description, 200)
  const greeting = safeTrim(input?.greeting, 500)
  const placeholder = safeTrim(input?.placeholder, 200)
  const icon =
    input?.icon && ALLOWED_ICONS.has(input.icon.trim())
      ? input.icon.trim()
      : 'sparkles'
  const kind =
    input?.kind && ALLOWED_KINDS.has(input.kind.trim())
      ? input.kind.trim()
      : 'CHAT_AGENT'
  const agentSlug = safeTrim(input?.agentSlug, 120) || 'main-agent'
  validateAgentSlug(agentSlug)

  const defaultTool =
    input?.defaultTool && ALLOWED_TOOLS.has(input.defaultTool.trim())
      ? input.defaultTool.trim()
      : 'codex'

  const defaultProjectId = safeTrim(input?.defaultProjectId, 64) || null
  const systemPrompt = safeTrim(input?.systemPrompt, 2000)

  const existing = input?.id
    ? await db.scenario.findUnique({ where: { id: input.id } })
    : null
  if (input?.id && !existing) {
    throw new UserInputError('场景不存在')
  }

  let key = existing ? existing.key : safeTrim(input?.key, 48).toLowerCase()
  if (!existing) {
    if (!key) {
      key = `custom-${Date.now().toString(36)}`
    }
    if (!SCENARIO_KEY_RE.test(key)) {
      throw new UserInputError('场景标识需为 2～48 位小写字母、数字或连字符')
    }
    const duplicate = await db.scenario.findUnique({ where: { key } })
    if (duplicate) {
      throw new UserInputError(`场景标识「${key}」已存在，请更换`)
    }
  }

  const existingTemplateConfig = existing
    ? parseTemplateConfig(
        (existing as { templateConfigJson?: string | null }).templateConfigJson
      )
    : defaultTemplateConfig()
  const templateConfig =
    input?.templateConfig !== undefined
      ? normalizeTemplateConfig(
          input.templateConfig,
          existingTemplateConfig.schedule
        )
      : existingTemplateConfig

  let workflowTemplateKey = safeTrim(input?.workflowTemplateKey, 80) || null
  const chainTemplateKey = `sc-${key}`.slice(0, 48)
  if (templateConfig.agentChain.length >= 2) {
    await saveWorkflowTemplate({
      input: {
        key: chainTemplateKey,
        name: `${name}（串联）`.slice(0, 60),
        description: description || `${name} 多岗位串联流程`,
        defaultTool,
        enabled: true,
        steps: templateConfig.agentChain.map((step, idx) => ({
          key: `step${idx + 1}`,
          name: step.name || `步骤 ${idx + 1}`,
          kind: 'AGENT',
          agentSlug: step.agentSlug,
          prompt:
            step.goal ||
            `作为 ${step.agentSlug} 完成第 ${idx + 1} 步并输出清晰、可核验的结论。`,
          ...(idx > 0 ? { inputFrom: [`step${idx}`] } : {}),
        })),
      },
    })
    workflowTemplateKey = chainTemplateKey
  } else if (workflowTemplateKey === chainTemplateKey) {
    workflowTemplateKey = null
  }

  const readOnly =
    templateConfig.guardrailMode === 'READ_ONLY'
      ? true
      : input?.readOnly === undefined || input?.readOnly === null
        ? kind !== 'CHAT_AGENT'
        : Boolean(input.readOnly)

  if (templateConfig.schedule?.enabled && !readOnly) {
    throw new UserInputError('仅只读场景支持开启定时巡检')
  }

  const quickActions: ScenarioQuickAction[] = Array.isArray(input?.quickActions)
    ? input.quickActions
        .map((item, idx) => ({
          id: safeTrim(item?.id, 60) || `action-${idx + 1}`,
          label: safeTrim(item?.label, 60),
          prompt: safeTrim(item?.prompt, 1500),
          kind:
            item?.kind && ALLOWED_QUICK_ACTION_KINDS.has(item.kind.trim())
              ? item.kind.trim()
              : 'prompt',
        }))
        .filter((item) => item.label.length > 0)
    : []

  if (existing) {
    const updated = await db.scenario.update({
      where: { id: existing.id },
      data: {
        name,
        description,
        greeting,
        placeholder,
        icon,
        kind,
        agentSlug,
        defaultTool,
        defaultProjectId,
        workflowTemplateKey,
        systemPrompt,
        quickActionsJson: JSON.stringify(quickActions),
        templateConfigJson: JSON.stringify(templateConfig),
        readOnly,
      },
    })
    return toScenarioDto(updated)
  }

  const created = await db.scenario.create({
    data: {
      key,
      name,
      description,
      greeting,
      placeholder,
      icon,
      kind,
      agentSlug,
      defaultTool,
      defaultProjectId,
      workflowTemplateKey,
      systemPrompt,
      quickActionsJson: JSON.stringify(quickActions),
      templateConfigJson: JSON.stringify(templateConfig),
      readOnly,
      builtin: false,
      sortOrder: 100,
    },
  })
  return toScenarioDto(created)
}

export const deleteScenario = async ({ id }: { id: string }) => {
  const existing = await db.scenario.findUnique({ where: { id } })
  if (!existing) throw new UserInputError('场景不存在')
  if (existing.builtin) {
    throw new UserInputError('内置场景不可删除，仅支持编辑自定义配置')
  }
  await db.scenario.delete({ where: { id: existing.id } })
  return true
}

export const sendScenarioMessage = async ({
  input,
}: {
  input: {
    threadKey: string
    content: string
    tool?: string | null
    agentSlug?: string | null
    projectId?: string | null
    readOnly?: boolean | null
    mode?: string | null
    continueTaskId?: string | null
    workflowTemplateKey?: string | null
    actionLabel?: string | null
    parameterValues?: unknown
    confirmed?: boolean | null
  }
}) => {
  const target = await resolveThreadTarget(input.threadKey)
  const rawContent = safeTrim(input?.content, 4000)
  if (!rawContent) throw new UserInputError('请输入你想执行的指令')

  const scenario = target.kind === 'scenario' ? target.scenario : null
  const templateConfig = parseTemplateConfig(
    (scenario as { templateConfigJson?: string | null } | null)
      ?.templateConfigJson
  )
  const content = renderTemplatePrompt(
    rawContent,
    templateConfig.parameters,
    input?.parameterValues
  )
  if (templateConfig.guardrailMode === 'REQUIRE_CONFIRM' && !input?.confirmed) {
    throw new UserInputError(
      templateConfig.confirmNotice || '该场景已启用二次确认护栏，请确认后再派发'
    )
  }

  const agentSlug =
    safeTrim(input?.agentSlug, 120) || scenario?.agentSlug || 'main-agent'
  validateAgentSlug(agentSlug)

  const rawTool = safeTrim(input?.tool, 40) || scenario?.defaultTool || 'codex'
  if (!ALLOWED_TOOLS.has(rawTool)) {
    throw new UserInputError(`不支持的执行引擎：${rawTool}`)
  }
  const tool = rawTool

  const rawProjectId =
    safeTrim(input?.projectId, 128) ||
    target.project?.id ||
    scenario?.defaultProjectId ||
    null

  let projectId: string | null = null
  let projectName: string | null = target.project?.name ?? null
  let projectKey: string | null =
    (target.project as { key?: string | null } | null)?.key ?? null
  let unregisteredLocal: ResolvedLocalAgentProject | null = null

  if (rawProjectId?.startsWith('local:')) {
    const registered =
      (await db.workspaceProject?.findMany?.({
        select: { id: true, key: true, name: true, repoPath: true },
      })) ?? []
    const resolvedLocal = findNativeLocalProjectById(
      rawProjectId,
      registered.map((p) => p.repoPath)
    )
    if (!resolvedLocal) {
      throw new UserInputError(
        '未找到对应的本地 Agent 项目，请刷新工作台后重试'
      )
    }

    const normalizedLocalRoot = normalizeDirPath(resolvedLocal.rootPath)
    let matchedRegistered: (typeof registered)[number] | null = null
    if (normalizedLocalRoot) {
      let bestLen = -1
      for (const item of registered) {
        const itemRoot = normalizeDirPath(item.repoPath)
        if (!itemRoot) continue
        if (
          normalizedLocalRoot === itemRoot ||
          normalizedLocalRoot.startsWith(`${itemRoot}${path.sep}`)
        ) {
          if (itemRoot.length > bestLen) {
            bestLen = itemRoot.length
            matchedRegistered = item
          }
        }
      }
    }

    if (matchedRegistered) {
      projectId = matchedRegistered.id
      projectKey = matchedRegistered.key
      projectName = matchedRegistered.name
    } else {
      if (!resolvedLocal.rootPath || !existsSync(resolvedLocal.rootPath)) {
        throw new UserInputError('该本地项目目录不存在或不可访问')
      }
      unregisteredLocal = resolvedLocal
      projectName = resolvedLocal.projectName
      projectKey = resolvedLocal.projectKey
    }
  } else {
    projectId = rawProjectId
    if ((!projectName || !projectKey) && projectId) {
      const project = await db.workspaceProject.findUnique({
        where: { id: projectId },
        select: { key: true, name: true },
      })
      projectName = projectName || project?.name || null
      projectKey = projectKey || project?.key || null
    }
  }

  const readOnly =
    templateConfig.guardrailMode === 'READ_ONLY'
      ? true
      : input?.readOnly === undefined || input?.readOnly === null
        ? scenario
          ? scenario.readOnly
          : false
        : Boolean(input.readOnly)
  const mode = input?.mode === 'plan' ? 'plan' : 'auto'
  const actionLabel = safeTrim(input?.actionLabel, 60) || null

  const recentDesc = await db.scenarioMessage.findMany({
    where: { threadKey: target.threadKey },
    orderBy: { createdAt: 'desc' },
    take: MAX_HISTORY_MESSAGES,
    select: { role: true, content: true },
  })
  const history = recentDesc.reverse()

  await db.scenarioMessage.create({
    data: {
      threadKey: target.threadKey,
      scenarioId: scenario?.id ?? null,
      role: 'user',
      content,
      metaJson: JSON.stringify({ tool, agentSlug, actionLabel }),
    },
  })

  let localKnowledge: Array<{ title: string; path: string; excerpt: string }> =
    []
  try {
    localKnowledge = searchLocalKnowledgeForPrompt({
      projectKey,
      query: content,
      limit: 3,
    })
  } catch {
    localKnowledge = []
  }

  const composedBrief = composeConversationBrief({
    systemPrompt: scenario?.systemPrompt || '',
    history,
    content,
    projectName,
    localKnowledge,
  })
  const title = buildTaskTitle(
    content,
    scenario?.name || projectName || undefined
  )

  const continueTaskId = safeTrim(input?.continueTaskId, 64) || null
  const requestedWorkflowKey = safeTrim(input?.workflowTemplateKey, 80) || null
  const effectiveWorkflowKey =
    !continueTaskId &&
    (requestedWorkflowKey ||
      (scenario?.kind === 'WORKFLOW' ? scenario.workflowTemplateKey : null) ||
      (templateConfig.agentChain.length >= 2 && scenario
        ? scenario.workflowTemplateKey || `sc-${scenario.key}`.slice(0, 48)
        : null))

  let linkedTaskId: string | null = null
  let assistantContent = ''

  const resolveLocalProjectForWriteOrWorkflow = async (
    local: ResolvedLocalAgentProject
  ): Promise<{ dbProjectId: string | null }> => {
    if (!local.rootPath) return { dbProjectId: null }
    const probe = await probeGitRepository(local.rootPath)
    if (!probe.valid) {
      return { dbProjectId: null }
    }
    const existing = await db.workspaceProject?.findUnique?.({
      where: { repoPath: probe.resolvedPath },
      select: { id: true, key: true, name: true },
    })
    if (existing) {
      projectKey = existing.key
      projectName = existing.name
      return { dbProjectId: existing.id }
    }
    try {
      const createdProj = await createWorkspaceProject({
        input: {
          name: local.projectName,
          repoPath: local.rootPath,
        },
      })
      projectKey = createdProj.key
      projectName = createdProj.name
      return { dbProjectId: createdProj.id }
    } catch (error) {
      const retried = await db.workspaceProject?.findUnique?.({
        where: { repoPath: probe.resolvedPath },
        select: { id: true, key: true, name: true },
      })
      if (retried) {
        projectKey = retried.key
        projectName = retried.name
        return { dbProjectId: retried.id }
      }
      throw error
    }
  }

  if (continueTaskId) {
    const existingTask = await db.task.findUnique({
      where: { id: continueTaskId },
      include: { workflow: { select: { id: true } } },
    })
    if (!existingTask) {
      throw new UserInputError('要续跑的事项不存在')
    }
    if (existingTask.workflow) {
      throw new UserInputError(
        '工作流事项请在任务详情中按步骤推进，不支持普通续跑'
      )
    }
    linkedTaskId = existingTask.id
    try {
      await dispatchTask({
        id: existingTask.id,
        tool,
        mode,
        note: content,
      })
      assistantContent = `已基于事项「${existingTask.title}」继续派发执行（${tool}），你可以随时在此追问或查看下方状态卡片。`
    } catch (error) {
      const reason = error instanceof Error ? error.message : '派发失败'
      assistantContent = `续跑派发未成功：${reason}。已保留你的指令，可切换引擎或进入任务详情排查。`
    }
  } else if (effectiveWorkflowKey) {
    try {
      let workflowProjectId = projectId
      if (unregisteredLocal) {
        const resolved =
          await resolveLocalProjectForWriteOrWorkflow(unregisteredLocal)
        workflowProjectId = resolved.dbProjectId
      }
      const created = await createResearchWorkflow({
        templateKey: effectiveWorkflowKey,
        title,
        questions: composedBrief,
        scope: projectName || '当前工作区范围',
        projectId: workflowProjectId || undefined,
      })
      linkedTaskId = created.id
      try {
        await startWorkflow({ taskId: created.id, version: 1, tool })
        assistantContent = `已启动工作流「${title}」（模板：${effectiveWorkflowKey} · 引擎：${tool}），可在下方卡片或右侧「事项」中实时跟进步骤进度。`
      } catch (startError) {
        const reason =
          startError instanceof Error ? startError.message : '启动失败'
        assistantContent = `工作流草稿已创建，但启动未成功：${reason}。你可以在任务详情中重新启动。`
      }
    } catch (wfError) {
      const reason =
        wfError instanceof Error ? wfError.message : '创建工作流失败'
      assistantContent = `无法启动工作流（${effectiveWorkflowKey}）：${reason}。请检查模板配置或切换为普通对话场景。`
    }
  } else {
    let taskProjectId = projectId
    let useSharedUnregistered = false
    if (unregisteredLocal) {
      if (readOnly || mode === 'plan') {
        taskProjectId = null
        useSharedUnregistered = true
      } else {
        const resolved =
          await resolveLocalProjectForWriteOrWorkflow(unregisteredLocal)
        if (resolved.dbProjectId) {
          taskProjectId = resolved.dbProjectId
        } else {
          taskProjectId = null
          useSharedUnregistered = true
        }
      }
    }
    const created = await createTask({
      input: {
        title,
        brief: composedBrief,
        acceptance: readOnly
          ? '基于真实上下文执行只读分析，输出清晰、可核验的 Markdown 结论。'
          : '完成目标需求，给出改动说明、风险点与验证结果。',
        agentSlug,
        priority: 'P1',
        readOnly,
        useKnowledge: true,
        mode,
        projectId: taskProjectId || undefined,
        ...(useSharedUnregistered ? { isolationMode: 'shared' } : {}),
      },
    })
    linkedTaskId = created.id
    try {
      await dispatchTask({
        id: created.id,
        tool,
        mode,
        ...(useSharedUnregistered && unregisteredLocal?.rootPath
          ? {
              cwdOverride: unregisteredLocal.rootPath,
              originProjectKey: unregisteredLocal.projectId,
              originProjectName: unregisteredLocal.projectName,
              preserveUnregisteredProject: true,
            }
          : {}),
      })
      assistantContent = `已接手并派发执行「${title}」（${tool}），结果生成后会同步展示在下方卡片和右侧「事项」栏。`
    } catch (dispatchError) {
      const reason =
        dispatchError instanceof Error ? dispatchError.message : '派发失败'
      assistantContent = `事项已创建，但派发未成功：${reason}。你可以切换执行引擎后在任务详情中重试。`
    }
  }

  await db.scenarioMessage.create({
    data: {
      threadKey: target.threadKey,
      scenarioId: scenario?.id ?? null,
      role: 'assistant',
      content: assistantContent,
      taskId: linkedTaskId,
      metaJson: JSON.stringify({ tool, agentSlug, actionLabel }),
    },
  })

  return scenarioThread({ threadKey: target.threadKey })
}

export const clearScenarioThread = async ({
  threadKey,
}: {
  threadKey: string
}) => {
  const target = await resolveThreadTarget(threadKey)
  await db.scenarioMessage.deleteMany({
    where: { threadKey: target.threadKey },
  })
  return true
}

const localDateKey = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const computeScheduleBucket = (
  schedule: ScenarioSchedule | null | undefined,
  now: Date
): string | null => {
  if (!schedule?.enabled || !schedule.prompt.trim()) return null
  const hh = schedule.hour
  const mm = schedule.minute
  if (schedule.frequency === 'DAILY') {
    const due =
      now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)
    return due ? `daily:${localDateKey(now)}:${hh}:${mm}` : null
  }
  if (schedule.frequency === 'WEEKLY') {
    const days =
      Array.isArray(schedule.weekdays) && schedule.weekdays.length > 0
        ? schedule.weekdays
        : [schedule.weekday]
    if (!days.includes(now.getDay())) return null
    const due =
      now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)
    return due ? `weekly:${localDateKey(now)}:${hh}:${mm}` : null
  }
  const intervalMs = Math.max(1, schedule.intervalHours) * 3_600_000
  if (schedule.lastRunAt) {
    const elapsed = now.getTime() - Date.parse(schedule.lastRunAt)
    if (Number.isFinite(elapsed) && elapsed < intervalMs) return null
  }
  const bucketIndex = Math.floor(now.getTime() / intervalMs)
  return `interval:${schedule.intervalHours}:${bucketIndex}`
}

export const composeScheduledPrompt = (
  prompt: string,
  skills?: string[] | null
): string => {
  const cleanSkills = Array.isArray(skills)
    ? skills.map((s) => safeTrim(s, 80)).filter(Boolean)
    : []
  if (!cleanSkills.length) return prompt
  const skillLines = cleanSkills.map((name) => `- ${name}`).join('\n')
  return `请优先使用以下本地 Skill（如可用）：\n${skillLines}\n\n${prompt}`
}

export const sweepScheduledScenarios = async ({
  now = new Date(),
}: { now?: Date } = {}) => {
  let scenarioTriggered = 0
  let todoTriggered = 0

  const allScenarios = (await db.scenario?.findMany?.()) ?? []
  const scenarioByKey = new Map(allScenarios.map((item) => [item.key, item]))

  for (const scenario of allScenarios) {
    const cfg = parseTemplateConfig(
      (scenario as { templateConfigJson?: string | null }).templateConfigJson
    )
    const isAutomation = scenario.kind === 'AUTOMATION'
    const isReadOnly =
      Boolean(scenario.readOnly) || cfg.guardrailMode === 'READ_ONLY'
    if ((!isAutomation && !isReadOnly) || !cfg.schedule?.enabled) continue
    const bucket = computeScheduleBucket(cfg.schedule, now)
    if (!bucket || cfg.schedule.lastRunKey === bucket) continue

    const updatedCfg: ScenarioTemplateConfig = {
      ...cfg,
      schedule: {
        ...cfg.schedule,
        lastRunAt: now.toISOString(),
        lastRunKey: bucket,
      },
    }
    await db.scenario.update({
      where: { id: scenario.id },
      data: { templateConfigJson: JSON.stringify(updatedCfg) },
    })

    try {
      await sendScenarioMessage({
        input: {
          threadKey: `scenario:${scenario.key}`,
          content: composeScheduledPrompt(
            cfg.schedule.prompt,
            cfg.schedule.skills
          ),
          ...(isAutomation
            ? {
                tool: scenario.defaultTool,
                agentSlug: scenario.agentSlug,
                projectId: scenario.defaultProjectId || undefined,
                readOnly: Boolean(scenario.readOnly),
              }
            : {
                readOnly: true,
              }),
          actionLabel: '定时巡检',
          confirmed: true,
        },
      })
      scenarioTriggered += 1
    } catch {
      // 单场景失败不影响其他定时任务推进
    }
  }

  const dueTodos =
    (await db.calendarTodo?.findMany?.({
      where: {
        status: 'TODO',
        linkedTaskId: null,
        autoDispatchScenarioKey: { not: null },
        dueAt: { lte: now },
      },
    })) ?? []

  for (const todo of dueTodos) {
    const targetKey = todo.autoDispatchScenarioKey?.trim()
    if (!targetKey) continue
    const scenario = scenarioByKey.get(targetKey)
    if (!scenario) continue
    const cfg = parseTemplateConfig(
      (scenario as { templateConfigJson?: string | null }).templateConfigJson
    )
    const isReadOnly =
      Boolean(scenario.readOnly) || cfg.guardrailMode === 'READ_ONLY'
    if (!isReadOnly) continue

    const claimed = await db.calendarTodo.updateMany({
      where: { id: todo.id, status: 'TODO', linkedTaskId: null },
      data: { status: 'DELEGATED' },
    })
    if (claimed.count === 0) continue

    try {
      const prompt = [
        `待办到点自动执行：${todo.title}`,
        todo.notes ? `补充说明：${todo.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')
      const thread = await sendScenarioMessage({
        input: {
          threadKey: `scenario:${scenario.key}`,
          content: prompt,
          projectId: todo.projectId || undefined,
          readOnly: true,
          actionLabel: '待办自动触发',
          confirmed: true,
        },
      })
      const latestTaskId = thread?.tasks?.[0]?.id ?? null
      if (latestTaskId) {
        await db.calendarTodo.update({
          where: { id: todo.id },
          data: { linkedTaskId: latestTaskId },
        })
      }
      todoTriggered += 1
    } catch {
      // 派发失败时保持已认领状态，避免 30s 周期内无限重试
    }
  }

  return { scenarioTriggered, todoTriggered }
}

const DIGEST_ACTION_LABELS = new Set(['定时巡检', '待办自动触发'])

export const scenarioScheduledDigests = async ({
  limit = 20,
}: {
  limit?: number | null
} = {}) => {
  const take = Math.min(Math.max(Number(limit || 20), 1), 50)
  const messages =
    (await db.scenarioMessage?.findMany?.({
      where: {
        role: 'assistant',
        OR: [
          { metaJson: { contains: '定时巡检' } },
          { metaJson: { contains: '待办自动触发' } },
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take * 2,
      include: { scenario: { select: { name: true } } },
    })) ?? []

  const taskIds = [
    ...new Set(
      messages
        .map((msg) => msg.taskId)
        .filter((id): id is string => Boolean(id))
    ),
  ]
  const tasks = taskIds.length
    ? ((await db.task?.findMany?.({
        where: { id: { in: taskIds } },
        select: {
          id: true,
          title: true,
          status: true,
          archivedAt: true,
          agentSlug: true,
          updatedAt: true,
          project: { select: { name: true } },
          runs: {
            orderBy: { startedAt: 'desc' },
            take: 1,
            select: {
              id: true,
              platform: true,
              status: true,
              summary: true,
            },
          },
        },
      })) ?? [])
    : []
  const taskMap = new Map(tasks.map((task) => [task.id, task]))

  const digests = []
  for (const msg of messages) {
    const meta = parseMeta(msg.metaJson)
    if (!meta.actionLabel || !DIGEST_ACTION_LABELS.has(meta.actionLabel)) {
      continue
    }
    const linkedTask = msg.taskId ? taskMap.get(msg.taskId) : undefined
    if (linkedTask?.archivedAt) continue
    const latestRun = linkedTask?.runs?.[0]
    digests.push({
      id: msg.id,
      taskId: msg.taskId ?? null,
      threadKey: msg.threadKey,
      scenarioName: msg.scenario?.name || msg.threadKey,
      actionLabel: meta.actionLabel,
      title: linkedTask?.title || msg.scenario?.name || meta.actionLabel,
      status: linkedTask?.status || 'DONE',
      tool: meta.tool || latestRun?.platform || null,
      agentSlug: meta.agentSlug || linkedTask?.agentSlug || null,
      projectName: linkedTask?.project?.name || null,
      summary: latestRun?.summary || msg.content,
      latestRunId: latestRun?.id || null,
      createdAt: msg.createdAt,
      updatedAt: linkedTask?.updatedAt || msg.createdAt,
    })
    if (digests.length >= take) break
  }

  return digests
}
