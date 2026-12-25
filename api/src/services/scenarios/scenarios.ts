import { createHash } from 'node:crypto'

import path from 'node:path'

import { UserInputError } from '@cedarjs/graphql-server'

import {
  isVaultPath,
  readVaultOrRepoText,
  resolveVaultFile,
} from 'src/lib/artifactVault'
import { db } from 'src/lib/db'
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
import { createResearchWorkflow, startWorkflow } from 'src/lib/workflowRuntime'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

export type ScenarioQuickAction = {
  id: string
  label: string
  prompt: string
  kind: string
}

const ALLOWED_TOOLS = new Set(['codex', 'deepseek-harness', 'antigravity'])
const ALLOWED_KINDS = new Set(['CHAT_AGENT', 'OPS_K8S', 'WORKFLOW'])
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
}: {
  systemPrompt: string
  history: Array<{ role: string; content: string }>
  content: string
  projectName?: string | null
}) => {
  const parts: string[] = []
  if (systemPrompt.trim()) {
    parts.push(`## 场景指令\n${systemPrompt.trim()}`)
  }
  if (projectName) {
    parts.push(`## 当前目标项目\n${projectName}`)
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
      lastActivityAt: Date | null
      activeTaskCount: number
    }
  >()
  if (!threadKeys.length) return stats

  const messages = await db.scenarioMessage.findMany({
    where: { threadKey: { in: threadKeys } },
    orderBy: { createdAt: 'desc' },
    select: {
      threadKey: true,
      content: true,
      taskId: true,
      createdAt: true,
    },
  })

  const taskIdsByThread = new Map<string, Set<string>>()
  const allTaskIds = new Set<string>()

  for (const msg of messages) {
    if (!stats.has(msg.threadKey)) {
      const compact = msg.content.replace(/\s+/g, ' ').trim()
      stats.set(msg.threadKey, {
        lastMessagePreview:
          compact.length > 60 ? `${compact.slice(0, 59)}…` : compact,
        lastActivityAt: msg.createdAt,
        activeTaskCount: 0,
      })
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
      select: { id: true, status: true },
    })
    const activeIds = new Set(
      tasks
        .filter((task) => ACTIVE_TASK_STATUSES.has(task.status))
        .map((task) => task.id)
    )
    for (const [key, taskIds] of taskIdsByThread.entries()) {
      let count = 0
      for (const id of taskIds) {
        if (activeIds.has(id)) count += 1
      }
      const entry = stats.get(key)
      if (entry) entry.activeTaskCount = count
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

const resolveThreadTarget = async (threadKey: string) => {
  const key = threadKey.trim()
  if (key.startsWith('scenario:')) {
    await ensureBuiltinScenarios()
    const scenarioKey = key.slice('scenario:'.length).trim()
    const scenario = await db.scenario.findUnique({
      where: { key: scenarioKey },
    })
    if (!scenario) {
      throw new UserInputError(`场景不存在：${scenarioKey}`)
    }
    return {
      kind: 'scenario' as const,
      threadKey: key,
      scenario,
      project: null,
    }
  }
  if (key.startsWith('project:')) {
    const projectId = key.slice('project:'.length).trim()
    const project = await db.workspaceProject.findUnique({
      where: { id: projectId },
    })
    if (!project) {
      throw new UserInputError('目标项目不存在')
    }
    return { kind: 'project' as const, threadKey: key, scenario: null, project }
  }
  throw new UserInputError('会话标识无效，需以 scenario: 或 project: 开头')
}

export const scenarioWorkspace = async () => {
  await ensureBuiltinScenarios()
  const [scenarioRows, projects] = await Promise.all([
    db.scenario.findMany({
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    }),
    db.workspaceProject.findMany({
      orderBy: { createdAt: 'asc' },
    }),
  ])

  const threadKeys = [
    ...scenarioRows.map((row) => `scenario:${row.key}`),
    ...projects.map((project) => `project:${project.id}`),
  ]
  const statsMap = await loadThreadStats(threadKeys)

  const scenarios = scenarioRows.map((row) =>
    toScenarioDto(row, statsMap.get(`scenario:${row.key}`))
  )

  const projectThreads = projects.map((project) => {
    const threadKey = `project:${project.id}`
    const stat = statsMap.get(threadKey)
    return {
      projectId: project.id,
      projectKey: project.key,
      projectName: project.name,
      defaultBranch: project.defaultBranch,
      gitValid: true,
      threadKey,
      lastMessagePreview: stat?.lastMessagePreview ?? null,
      lastActivityAt: stat?.lastActivityAt ?? null,
      activeTaskCount: stat?.activeTaskCount ?? 0,
    }
  })

  return { scenarios, projectThreads }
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

  const project = target.project
  return {
    threadKey: target.threadKey,
    title: project.name,
    subtitle: `项目对话 · 默认分支 ${project.defaultBranch}`,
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
  const workflowTemplateKey =
    kind === 'WORKFLOW'
      ? safeTrim(input?.workflowTemplateKey, 80) || null
      : safeTrim(input?.workflowTemplateKey, 80) || null
  const systemPrompt = safeTrim(input?.systemPrompt, 2000)
  const readOnly =
    input?.readOnly === undefined || input?.readOnly === null
      ? kind !== 'CHAT_AGENT'
      : Boolean(input.readOnly)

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

  if (input?.id) {
    const existing = await db.scenario.findUnique({ where: { id: input.id } })
    if (!existing) throw new UserInputError('场景不存在')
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
        readOnly,
      },
    })
    return toScenarioDto(updated)
  }

  let key = safeTrim(input?.key, 48).toLowerCase()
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
  }
}) => {
  const target = await resolveThreadTarget(input.threadKey)
  const content = safeTrim(input?.content, 4000)
  if (!content) throw new UserInputError('请输入你想执行的指令')

  const scenario = target.kind === 'scenario' ? target.scenario : null
  const agentSlug =
    safeTrim(input?.agentSlug, 120) || scenario?.agentSlug || 'main-agent'
  validateAgentSlug(agentSlug)

  const rawTool = safeTrim(input?.tool, 40) || scenario?.defaultTool || 'codex'
  if (!ALLOWED_TOOLS.has(rawTool)) {
    throw new UserInputError(`不支持的执行引擎：${rawTool}`)
  }
  const tool = rawTool

  const projectId =
    safeTrim(input?.projectId, 64) ||
    target.project?.id ||
    scenario?.defaultProjectId ||
    null

  let projectName: string | null = target.project?.name ?? null
  if (!projectName && projectId) {
    const project = await db.workspaceProject.findUnique({
      where: { id: projectId },
      select: { name: true },
    })
    projectName = project?.name ?? null
  }

  const readOnly =
    input?.readOnly === undefined || input?.readOnly === null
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

  const composedBrief = composeConversationBrief({
    systemPrompt: scenario?.systemPrompt || '',
    history,
    content,
    projectName,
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
      (scenario?.kind === 'WORKFLOW' ? scenario.workflowTemplateKey : null))

  let linkedTaskId: string | null = null
  let assistantContent = ''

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
      const created = await createResearchWorkflow({
        templateKey: effectiveWorkflowKey,
        title,
        questions: composedBrief,
        scope: projectName || '当前工作区范围',
        projectId: projectId || undefined,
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
        projectId: projectId || undefined,
      },
    })
    linkedTaskId = created.id
    try {
      await dispatchTask({ id: created.id, tool, mode })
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
