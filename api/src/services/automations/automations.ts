import { UserInputError } from '@cedarjs/graphql-server'

import { db } from 'src/lib/db'
import {
  discoverLocalAutomations,
  type LocalAutomationItem,
  type NormalizedScheduleSpec,
} from 'src/lib/localAutomations'
import {
  parseSessionReference,
  readSessionTurnTrace,
  type SessionTraceMessage,
} from 'src/lib/sessionTrace'
import { parseTaskRunOutput } from 'src/lib/taskOutput'
import {
  composeScheduledPrompt,
  deleteScenario,
  parseTemplateConfig,
  saveScenario,
  sendScenarioMessage,
  type ScenarioSchedule,
  type ScenarioScheduleFrequency,
  type ScenarioTemplateConfig,
} from 'src/services/scenarios/scenarios'
import { resolveOrAdoptWorkspaceProjectId } from 'src/services/workspaceProjects/workspaceProjects'

export type AutomationOutputItemDto = {
  id: string
  title: string
  preview: string
  content: string
  status: string
  origin: 'native' | 'flock' | 'trial'
  tool: string
  createdAt: Date
  threadKey: string | null
  runId: string | null
  taskId: string | null
}

const OUTPUT_MESSAGE_MAX = 60_000
const TURN_SPLIT_GAP_MS = 30 * 60_000

export type AutomationItemDto = {
  id: string
  source: 'flock' | 'codex' | 'antigravity' | 'deepseek-harness'
  editable: boolean
  scenarioId: string | null
  scenarioKey: string | null
  threadKey: string | null
  name: string
  description: string
  tool: string
  agentSlug: string
  projectId: string | null
  projectName: string | null
  readOnly: boolean
  fallbackTool?: string | null
  skills: string[]
  prompt: string
  status: string
  enabled: boolean
  schedule: NormalizedScheduleSpec
  lastRunAt: Date | null
  lastRunStatus: string | null
  lastRunId: string | null
  lastTaskId: string | null
  expectedLastRunAt?: Date | null
  alertKind?: 'FAILED' | 'MISSED' | null
  alertMessage?: string | null
  targetThreadId: string | null
  cwdPath: string | null
  configPath: string | null
  updatedAt: Date | null
}

const ALLOWED_TOOLS = new Set(['codex', 'deepseek-harness', 'antigravity'])
const ALLOWED_FREQUENCIES = new Set<ScenarioScheduleFrequency>([
  'DAILY',
  'WEEKLY',
  'INTERVAL_HOURS',
])
const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const NATIVE_PREFIXES = ['codex:', 'antigravity:', 'deepseek-harness:']

const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0')

const ALERT_GRACE_MS = 45 * 60 * 1000
const ALERT_TOLERANCE_MS = 15 * 60 * 1000

const formatAlertSlot = (date: Date) =>
  `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`

export const computeExpectedLastRunAt = (
  schedule: NormalizedScheduleSpec | null | undefined,
  now = new Date()
): Date | null => {
  if (!schedule || !schedule.kind) return null
  if (schedule.kind === 'INTERVAL_HOURS') {
    const hours = Math.max(1, Number(schedule.intervalHours) || 1)
    return new Date(now.getTime() - hours * 3600_000 - ALERT_GRACE_MS)
  }
  if (
    (schedule.kind === 'DAILY' ||
      schedule.kind === 'WEEKLY' ||
      schedule.kind === 'CRON') &&
    typeof schedule.hour === 'number'
  ) {
    const cutoff = new Date(now.getTime() - ALERT_GRACE_MS)
    const minute = typeof schedule.minute === 'number' ? schedule.minute : 0
    const allowedDays =
      schedule.kind === 'DAILY'
        ? null
        : Array.isArray(schedule.weekdays) && schedule.weekdays.length > 0
          ? schedule.weekdays
          : typeof schedule.weekday === 'number'
            ? [schedule.weekday]
            : null
    for (let offset = 0; offset <= 7; offset += 1) {
      const candidate = new Date(
        cutoff.getFullYear(),
        cutoff.getMonth(),
        cutoff.getDate() - offset,
        schedule.hour,
        minute,
        0,
        0
      )
      if (candidate.getTime() > cutoff.getTime()) continue
      if (allowedDays && !allowedDays.includes(candidate.getDay())) continue
      return candidate
    }
  }
  return null
}

export const evaluateAutomationAlert = (
  item: Pick<
    AutomationItemDto,
    | 'enabled'
    | 'status'
    | 'schedule'
    | 'lastRunAt'
    | 'lastRunStatus'
    | 'updatedAt'
  >,
  now = new Date()
): {
  expectedLastRunAt: Date | null
  alertKind: 'FAILED' | 'MISSED' | null
  alertMessage: string | null
} => {
  if (!item.enabled || item.status === 'PAUSED') {
    return { expectedLastRunAt: null, alertKind: null, alertMessage: null }
  }
  const expectedLastRunAt = computeExpectedLastRunAt(item.schedule, now)
  if (item.lastRunStatus === 'FAILED') {
    return {
      expectedLastRunAt,
      alertKind: 'FAILED',
      alertMessage: '最近一次定时执行失败，可查看历史输出或立即试跑重试。',
    }
  }
  if (item.lastRunStatus === 'RUNNING' || item.lastRunStatus === 'QUEUED') {
    return { expectedLastRunAt, alertKind: null, alertMessage: null }
  }
  if (!expectedLastRunAt) {
    return { expectedLastRunAt: null, alertKind: null, alertMessage: null }
  }
  const thresholdMs = expectedLastRunAt.getTime() - ALERT_TOLERANCE_MS
  const lastRunMs = item.lastRunAt ? new Date(item.lastRunAt).getTime() : NaN
  const isMissed = Number.isFinite(lastRunMs)
    ? lastRunMs < thresholdMs
    : Boolean(
        item.updatedAt && new Date(item.updatedAt).getTime() < thresholdMs
      )
  if (isMissed) {
    return {
      expectedLastRunAt,
      alertKind: 'MISSED',
      alertMessage: `超过预定周期未见产出（应于 ${formatAlertSlot(expectedLastRunAt)} 触发），可立即试跑。`,
    }
  }
  return { expectedLastRunAt, alertKind: null, alertMessage: null }
}

const formatWeekdays = (days: number[]): string => {
  const unique = [...new Set(days)]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b)
  if (!unique.length) return '每周一'
  if (unique.length === 7) return '每天'
  if (unique.length === 5 && unique.join(',') === '1,2,3,4,5') return '工作日'
  if (unique.length === 2 && unique.join(',') === '0,6') return '周末'
  return `每${unique.map((d) => WEEKDAY_LABELS[d]).join('、')}`
}

const formatFlockSchedule = (
  schedule: ScenarioSchedule
): NormalizedScheduleSpec => {
  const hh = pad2(schedule.hour)
  const mm = pad2(schedule.minute)
  if (schedule.frequency === 'WEEKLY') {
    const weekdays =
      Array.isArray(schedule.weekdays) && schedule.weekdays.length > 0
        ? [...schedule.weekdays].sort((a, b) => a - b)
        : [schedule.weekday]
    return {
      kind: 'WEEKLY',
      hour: schedule.hour,
      minute: schedule.minute,
      weekday: weekdays[0] ?? schedule.weekday,
      weekdays,
      intervalHours: null,
      timezone: null,
      rawExpression: `WEEKLY:${weekdays.join(',')}:${hh}:${mm}`,
      summary: `${formatWeekdays(weekdays)} ${hh}:${mm}`,
    }
  }
  if (schedule.frequency === 'INTERVAL_HOURS') {
    const hours = Math.max(1, schedule.intervalHours)
    return {
      kind: 'INTERVAL_HOURS',
      hour: null,
      minute: null,
      weekday: null,
      weekdays: [],
      intervalHours: hours,
      timezone: null,
      rawExpression: `INTERVAL:${hours}H`,
      summary: `每 ${hours} 小时`,
    }
  }
  return {
    kind: 'DAILY',
    hour: schedule.hour,
    minute: schedule.minute,
    weekday: null,
    weekdays: [],
    intervalHours: null,
    timezone: null,
    rawExpression: `DAILY:${hh}:${mm}`,
    summary: `每天 ${hh}:${mm}`,
  }
}

const isNativeAutomationId = (id: string): boolean =>
  NATIVE_PREFIXES.some((prefix) => id.startsWith(prefix))

const unwrapFlockScenarioId = (id: string): string =>
  id.startsWith('flock:') ? id.slice('flock:'.length).trim() : id.trim()

const safeThreadSubId = (source: string, externalId: string): string => {
  const raw = `auto-${source}-${externalId}`
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return (raw || 'auto-trial').slice(0, 64)
}

const toFlockDto = (
  row: {
    id: string
    key: string
    name: string
    description: string
    kind: string
    agentSlug: string
    defaultTool: string
    defaultProjectId: string | null
    readOnly: boolean
    templateConfigJson: string | null
    updatedAt: Date
  },
  projectNameById: Map<string, string>,
  latestMeta?: {
    lastRunAt: Date | null
    lastRunStatus: string | null
    lastRunId: string | null
    lastTaskId: string | null
  }
): AutomationItemDto | null => {
  const cfg = parseTemplateConfig(row.templateConfigJson)
  if (row.kind !== 'AUTOMATION' && !cfg.schedule) return null

  const schedule: ScenarioSchedule = cfg.schedule || {
    enabled: false,
    frequency: 'DAILY',
    hour: 9,
    minute: 0,
    weekday: 1,
    weekdays: [],
    intervalHours: 6,
    skills: [],
    prompt: '',
    lastRunAt: null,
    lastRunKey: null,
  }
  const configLastRunAt =
    schedule.lastRunAt && !Number.isNaN(Date.parse(schedule.lastRunAt))
      ? new Date(schedule.lastRunAt)
      : null

  return {
    id: `flock:${row.id}`,
    source: 'flock',
    editable: true,
    scenarioId: row.id,
    scenarioKey: row.key,
    threadKey: `scenario:${row.key}`,
    name: row.name,
    description: row.description || '',
    tool: ALLOWED_TOOLS.has(row.defaultTool) ? row.defaultTool : 'codex',
    agentSlug: row.agentSlug || 'main-agent',
    projectId: row.defaultProjectId || null,
    projectName: row.defaultProjectId
      ? projectNameById.get(row.defaultProjectId) || null
      : null,
    readOnly: Boolean(row.readOnly),
    fallbackTool:
      schedule.fallbackTool && schedule.fallbackTool !== row.defaultTool
        ? schedule.fallbackTool
        : null,
    skills: Array.isArray(schedule.skills) ? schedule.skills : [],
    prompt: schedule.prompt || '',
    status: schedule.enabled ? 'ACTIVE' : 'PAUSED',
    enabled: Boolean(schedule.enabled),
    schedule: formatFlockSchedule(schedule),
    lastRunAt: latestMeta?.lastRunAt || configLastRunAt,
    lastRunStatus: latestMeta?.lastRunStatus || null,
    lastRunId: latestMeta?.lastRunId || null,
    lastTaskId: latestMeta?.lastTaskId || null,
    targetThreadId: null,
    cwdPath: null,
    configPath: null,
    updatedAt: row.updatedAt || null,
  }
}

const normalizePath = (value: string | null | undefined): string =>
  String(value || '')
    .trim()
    .replace(/\/+$/, '')

const stripMarkdownLite = (value: string): string =>
  value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/[*_~>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const ROUTE_HEADER_LINE_RE = /^\s*本次使用[：:]/

const stripLeadingRouteLines = (value: string): string => {
  const lines = String(value || '').split(/\r?\n/)
  let idx = 0
  while (idx < lines.length) {
    const line = lines[idx]
    if (!line.trim()) {
      idx += 1
      continue
    }
    if (ROUTE_HEADER_LINE_RE.test(line)) {
      idx += 1
      continue
    }
    break
  }
  return lines.slice(idx).join('\n').trim()
}

export const extractOutputTitle = (
  content: string,
  fallback: string
): string => {
  const body = stripLeadingRouteLines(String(content || ''))
  const head = body.slice(0, 1000)
  const headingMatch = head.match(/^#{1,3}\s+(.+)$/m)
  if (headingMatch?.[1]) {
    const cleaned = stripMarkdownLite(headingMatch[1]).slice(0, 80)
    if (cleaned) return cleaned
  }
  const bookTitleMatch = head.match(/《([^》\n]{2,60})》/)
  if (bookTitleMatch?.[0]) {
    return bookTitleMatch[0]
  }
  const firstLine = body
    .split(/\r?\n/)
    .map((line) => stripMarkdownLite(line))
    .find(Boolean)
  if (firstLine) return firstLine.slice(0, 60)
  return fallback || '执行输出'
}

export const extractOutputPreview = (content: string): string => {
  const body = stripLeadingRouteLines(String(content || ''))
  const cleaned = stripMarkdownLite(body)
  return cleaned.length > 180 ? `${cleaned.slice(0, 180)}…` : cleaned
}

const buildAntigravityMatchTokens = (item: LocalAutomationItem): string[] => {
  const tokens = new Set<string>()
  const baseName = String(item.name || '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .trim()
  if (baseName.length >= 2) tokens.add(baseName.toLowerCase())
  const bookMatches = String(item.prompt || '').match(/《[^》\n|｜]{2,40}/g)
  if (bookMatches) {
    for (const raw of bookMatches) {
      const cleaned = raw.replace(/^《/, '').trim().toLowerCase()
      if (cleaned.length >= 2) tokens.add(cleaned)
    }
  }
  const promptPrefix = String(item.prompt || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20)
    .toLowerCase()
  if (promptPrefix.length >= 8) tokens.add(promptPrefix)
  return [...tokens]
}

const findMatchedAntigravityRuns = async (item: LocalAutomationItem) => {
  if (!db.taskRun?.findMany) return []
  const tokens = buildAntigravityMatchTokens(item)
  if (!tokens.length) return []
  try {
    const runs = await db.taskRun.findMany({
      where: { platform: 'antigravity' },
      orderBy: [{ updatedAt: 'desc' }],
      take: 80,
      select: {
        id: true,
        title: true,
        summary: true,
        status: true,
        taskId: true,
        externalReference: true,
        updatedAt: true,
      },
    })
    return runs.filter((run) => {
      const haystack = `${run.title || ''} ${run.summary || ''}`.toLowerCase()
      return tokens.some((token) => haystack.includes(token))
    })
  } catch {
    return []
  }
}

export const extractTurnOutputs = (
  messages: SessionTraceMessage[],
  meta: {
    idPrefix: string
    fallbackTitle: string
    tool: string
    origin: 'native' | 'flock' | 'trial'
    threadKey: string | null
    runId: string | null
    taskId: string | null
    status?: string
  }
): AutomationOutputItemDto[] => {
  const ordered = [...messages]
    .filter((msg) => msg && typeof msg.content === 'string')
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    )

  const buckets: SessionTraceMessage[] = []
  let currentAssistant: SessionTraceMessage | null = null

  for (const msg of ordered) {
    const content = msg.content.trim()
    if (!content) continue
    if (msg.role === 'user') {
      if (currentAssistant) {
        buckets.push(currentAssistant)
        currentAssistant = null
      }
      continue
    }
    if (currentAssistant) {
      const prevTs = new Date(currentAssistant.createdAt).getTime()
      const currTs = new Date(msg.createdAt).getTime()
      if (
        Number.isFinite(prevTs) &&
        Number.isFinite(currTs) &&
        currTs - prevTs >= TURN_SPLIT_GAP_MS
      ) {
        buckets.push(currentAssistant)
      }
    }
    currentAssistant = { ...msg, content }
  }
  if (currentAssistant) buckets.push(currentAssistant)

  return buckets
    .map((entry, index) => {
      const createdAt =
        entry.createdAt instanceof Date
          ? entry.createdAt
          : new Date(entry.createdAt)
      return {
        id: `${meta.idPrefix}:${index}:${createdAt.getTime()}`,
        title: extractOutputTitle(entry.content, meta.fallbackTitle),
        preview: extractOutputPreview(entry.content),
        content: entry.content.slice(0, OUTPUT_MESSAGE_MAX),
        status: meta.status || 'COMPLETED',
        origin: meta.origin,
        tool: meta.tool,
        createdAt,
        threadKey: meta.threadKey,
        runId: meta.runId,
        taskId: meta.taskId,
      }
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}

const loadThreadTaskOutputs = async ({
  threadKey,
  origin,
  fallbackTool,
  fallbackName,
  limit,
}: {
  threadKey: string
  origin: 'flock' | 'trial'
  fallbackTool: string
  fallbackName: string
  limit: number
}): Promise<AutomationOutputItemDto[]> => {
  if (!db.scenarioMessage?.findMany) return []
  const msgs = await db.scenarioMessage.findMany({
    where: {
      threadKey,
      taskId: { not: null },
    },
    orderBy: [{ createdAt: 'desc' }],
    take: limit * 3,
    select: {
      id: true,
      role: true,
      content: true,
      taskId: true,
      createdAt: true,
    },
  })

  const assistantByTask = new Map<string, string>()
  const seenTaskIds = new Set<string>()
  const orderedTaskIds: string[] = []
  for (const msg of msgs) {
    if (!msg.taskId) continue
    if (msg.role === 'assistant' && !assistantByTask.has(msg.taskId)) {
      assistantByTask.set(msg.taskId, msg.content || '')
    }
    if (!seenTaskIds.has(msg.taskId)) {
      seenTaskIds.add(msg.taskId)
      orderedTaskIds.push(msg.taskId)
    }
  }
  const targetTaskIds = orderedTaskIds.slice(0, limit)
  if (!targetTaskIds.length || !db.task?.findMany) return []

  const tasks = await db.task.findMany({
    where: { id: { in: targetTaskIds } },
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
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
          completedAt: true,
          updatedAt: true,
        },
      },
    },
  })
  const taskById = new Map(tasks.map((t) => [t.id, t]))

  const outputs: AutomationOutputItemDto[] = []
  for (const taskId of targetTaskIds) {
    const task = taskById.get(taskId)
    if (!task) continue
    const latestRun = task.runs?.[0]
    const runTool = latestRun?.platform || fallbackTool || 'codex'
    let content = ''

    if (latestRun?.logPath) {
      try {
        const parsed = parseTaskRunOutput({
          logPath: latestRun.logPath,
          tool: runTool as 'codex' | 'deepseek-harness' | 'antigravity',
        })
        if (parsed.finalText?.trim()) {
          content = parsed.finalText.trim()
        } else if (parsed.summary?.trim()) {
          content = parsed.summary.trim()
        }
      } catch {
        // 日志读取失败时回退到会话轨迹或摘要
      }
    }

    if (!content && latestRun?.externalReference) {
      const { sessionId, turn } = parseSessionReference(
        latestRun.externalReference
      )
      if (sessionId) {
        try {
          const trace = await readSessionTurnTrace({
            tool: runTool,
            sessionId,
            turn,
            projectRoot: '',
            limits: {
              messages: 40,
              tools: 0,
              messageChars: OUTPUT_MESSAGE_MAX,
            },
          })
          const lastAssistant = [...trace.messages]
            .reverse()
            .find((m) => m.role === 'assistant' && m.content.trim())
          if (lastAssistant?.content) {
            content = lastAssistant.content.trim()
          }
        } catch {
          // 轨迹读取失败时继续回退
        }
      }
    }

    if (!content) {
      content = (latestRun?.summary || assistantByTask.get(taskId) || '').trim()
    }
    if (!content) continue

    const createdAt =
      latestRun?.completedAt || latestRun?.updatedAt || task.updatedAt
    outputs.push({
      id: `${origin}:${task.id}`,
      title: extractOutputTitle(content, task.title || fallbackName),
      preview: extractOutputPreview(content),
      content: content.slice(0, OUTPUT_MESSAGE_MAX),
      status: latestRun?.status || task.status || 'COMPLETED',
      origin,
      tool: runTool,
      createdAt: createdAt instanceof Date ? createdAt : new Date(createdAt),
      threadKey,
      runId: latestRun?.id ?? null,
      taskId: task.id,
    })
  }

  return outputs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}

const matchProjectByCwd = (
  cwdPath: string | null,
  projects: Array<{ id: string; name: string; repoPath: string }>
) => {
  const target = normalizePath(cwdPath)
  if (!target) return null
  return (
    projects.find((p) => normalizePath(p.repoPath) === target) ||
    projects.find((p) => target.startsWith(`${normalizePath(p.repoPath)}/`)) ||
    null
  )
}

const toNativeDto = async (
  item: LocalAutomationItem,
  projects: Array<{ id: string; name: string; repoPath: string }>
): Promise<AutomationItemDto> => {
  const matchedProject = matchProjectByCwd(item.cwdPath, projects)
  let threadKey: string | null = null
  let lastRunAt: Date | null = null
  let lastRunStatus: string | null = null
  let lastRunId: string | null = null
  let lastTaskId: string | null = null

  if (item.targetThreadId && db.taskRun?.findFirst) {
    try {
      const matchedRun = await db.taskRun.findFirst({
        where: {
          externalReference: { contains: item.targetThreadId },
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          taskId: true,
          status: true,
          updatedAt: true,
        },
      })
      if (matchedRun) {
        threadKey = `run:${matchedRun.id}`
        lastRunId = matchedRun.id
        lastTaskId = matchedRun.taskId ?? null
        lastRunStatus = matchedRun.status
        lastRunAt = matchedRun.updatedAt
      }
    } catch {
      // 查询关联运行失败时不阻断列表展示
    }
  }
  if (!threadKey && item.source === 'antigravity') {
    const matchedRuns = await findMatchedAntigravityRuns(item)
    const latest = matchedRuns[0]
    if (latest) {
      threadKey = `run:${latest.id}`
      lastRunId = latest.id
      lastTaskId = latest.taskId ?? null
      lastRunStatus = latest.status
      lastRunAt = latest.updatedAt
    }
  }

  if (
    !lastRunAt &&
    item.lastDeliveredAt &&
    !Number.isNaN(Date.parse(item.lastDeliveredAt))
  ) {
    lastRunAt = new Date(item.lastDeliveredAt)
  }

  return {
    id: item.id,
    source: item.source,
    editable: false,
    scenarioId: null,
    scenarioKey: null,
    threadKey,
    name: item.name,
    description: item.description,
    tool: item.tool,
    agentSlug: 'main-agent',
    projectId: matchedProject?.id || null,
    projectName: matchedProject?.name || null,
    readOnly: true,
    fallbackTool: null,
    skills: [],
    prompt: item.prompt,
    status: item.status,
    enabled: item.enabled,
    schedule: item.schedule,
    lastRunAt,
    lastRunStatus,
    lastRunId,
    lastTaskId,
    targetThreadId: item.targetThreadId,
    cwdPath: item.cwdPath,
    configPath: item.configPath,
    updatedAt:
      item.updatedAt && !Number.isNaN(Date.parse(item.updatedAt))
        ? new Date(item.updatedAt)
        : null,
  }
}

export const automations = async (): Promise<AutomationItemDto[]> => {
  const [scenarioRows, projects, localItems] = await Promise.all([
    db.scenario?.findMany?.({
      orderBy: [{ updatedAt: 'desc' }],
    }) ?? Promise.resolve([]),
    db.workspaceProject?.findMany?.({
      select: { id: true, name: true, repoPath: true },
    }) ?? Promise.resolve([]),
    discoverLocalAutomations(),
  ])

  const projectNameById = new Map(projects.map((p) => [p.id, p.name]))

  const flockCandidates = scenarioRows.filter((row) => {
    if (row.kind === 'AUTOMATION') return true
    const cfg = parseTemplateConfig(
      (row as { templateConfigJson?: string | null }).templateConfigJson
    )
    return Boolean(cfg.schedule)
  })

  const latestByScenarioId = new Map<
    string,
    {
      lastRunAt: Date | null
      lastRunStatus: string | null
      lastRunId: string | null
      lastTaskId: string | null
    }
  >()

  if (flockCandidates.length && db.scenarioMessage?.findMany) {
    try {
      const scenarioIds = flockCandidates.map((r) => r.id)
      const recentMsgs = await db.scenarioMessage.findMany({
        where: {
          scenarioId: { in: scenarioIds },
          taskId: { not: null },
        },
        orderBy: [{ createdAt: 'desc' }],
        take: 100,
        select: { scenarioId: true, taskId: true, createdAt: true },
      })
      const latestMsgByScenario = new Map<
        string,
        { taskId: string; createdAt: Date }
      >()
      for (const msg of recentMsgs) {
        if (!msg.scenarioId || !msg.taskId) continue
        if (!latestMsgByScenario.has(msg.scenarioId)) {
          latestMsgByScenario.set(msg.scenarioId, {
            taskId: msg.taskId,
            createdAt: msg.createdAt,
          })
        }
      }
      const taskIds = [
        ...new Set([...latestMsgByScenario.values()].map((m) => m.taskId)),
      ]
      const taskRows =
        taskIds.length && db.task?.findMany
          ? await db.task.findMany({
              where: { id: { in: taskIds } },
              select: {
                id: true,
                status: true,
                updatedAt: true,
                runs: {
                  orderBy: { startedAt: 'desc' },
                  take: 1,
                  select: { id: true, status: true, updatedAt: true },
                },
              },
            })
          : []
      const taskById = new Map(taskRows.map((t) => [t.id, t]))
      for (const [scId, info] of latestMsgByScenario.entries()) {
        const task = taskById.get(info.taskId)
        const latestRun = task?.runs?.[0]
        latestByScenarioId.set(scId, {
          lastRunAt: latestRun?.updatedAt || task?.updatedAt || info.createdAt,
          lastRunStatus: latestRun?.status || task?.status || null,
          lastRunId: latestRun?.id || null,
          lastTaskId: task?.id || info.taskId,
        })
      }
    } catch {
      // 状态补充失败不影响主列表返回
    }
  }

  const flockItems = flockCandidates
    .map((row) =>
      toFlockDto(
        row as Parameters<typeof toFlockDto>[0],
        projectNameById,
        latestByScenarioId.get(row.id)
      )
    )
    .filter((item): item is AutomationItemDto => Boolean(item))

  const nativeItems = await Promise.all(
    localItems.map((item) => toNativeDto(item, projects))
  )

  const now = new Date()
  return [...flockItems, ...nativeItems].map((item) => ({
    ...item,
    ...evaluateAutomationAlert(item, now),
  }))
}

export const saveAutomation = async ({
  input,
}: {
  input: {
    id?: string | null
    name: string
    description?: string | null
    tool: string
    agentSlug?: string | null
    projectId?: string | null
    readOnly?: boolean | null
    enabled?: boolean | null
    fallbackTool?: string | null
    frequency: string
    hour?: number | null
    minute?: number | null
    weekday?: number | null
    weekdays?: number[] | null
    intervalHours?: number | null
    skills?: string[] | null
    prompt: string
  }
}): Promise<AutomationItemDto> => {
  const name = String(input?.name || '').trim()
  if (!name) throw new UserInputError('请填写自动化任务名称')

  const tool = String(input?.tool || '').trim()
  if (!ALLOWED_TOOLS.has(tool)) {
    throw new UserInputError(`不支持的执行引擎：${tool}`)
  }

  const rawFreq = String(input?.frequency || 'DAILY')
    .trim()
    .toUpperCase()
  const frequency = ALLOWED_FREQUENCIES.has(
    rawFreq as ScenarioScheduleFrequency
  )
    ? (rawFreq as ScenarioScheduleFrequency)
    : null
  if (!frequency) {
    throw new UserInputError(`不支持的触发周期：${rawFreq}`)
  }

  const prompt = String(input?.prompt || '').trim()
  if (!prompt) throw new UserInputError('请填写自动化执行提示词')

  const rawId = input?.id ? String(input.id).trim() : ''
  if (rawId && isNativeAutomationId(rawId)) {
    throw new UserInputError('原生自动化为只读发现，暂不支持直接编辑')
  }
  const existingId = rawId ? unwrapFlockScenarioId(rawId) : null
  const existing = existingId
    ? await db.scenario.findUnique({ where: { id: existingId } })
    : null
  if (existingId && !existing) {
    throw new UserInputError('自动化任务不存在')
  }

  const existingCfg = existing
    ? parseTemplateConfig(
        (existing as { templateConfigJson?: string | null }).templateConfigJson
      )
    : null

  const weekdays = Array.isArray(input.weekdays)
    ? [
        ...new Set(
          input.weekdays
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        ),
      ].sort((a, b) => a - b)
    : []
  const resolvedWeekdays =
    frequency === 'WEEKLY'
      ? weekdays.length > 0
        ? weekdays
        : [
            Number.isInteger(Number(input.weekday))
              ? Math.min(Math.max(Number(input.weekday), 0), 6)
              : 1,
          ]
      : []

  const skills = Array.isArray(input.skills)
    ? [
        ...new Set(
          input.skills.map((s) => String(s || '').trim()).filter(Boolean)
        ),
      ].slice(0, 10)
    : []

  const readOnly =
    input.readOnly === undefined || input.readOnly === null
      ? existing
        ? Boolean(existing.readOnly)
        : true
      : Boolean(input.readOnly)
  const enabled =
    input.enabled === undefined || input.enabled === null
      ? true
      : Boolean(input.enabled)

  const key = existing ? existing.key : `auto-${Date.now().toString(36)}`
  const resolvedProjectId =
    input.projectId !== undefined
      ? input.projectId
        ? await resolveOrAdoptWorkspaceProjectId(input.projectId)
        : null
      : existing?.defaultProjectId || null

  const rawFallback =
    input.fallbackTool !== undefined
      ? String(input.fallbackTool || '').trim()
      : existingCfg?.schedule?.fallbackTool || ''
  const fallbackTool =
    rawFallback && ALLOWED_TOOLS.has(rawFallback) && rawFallback !== tool
      ? rawFallback
      : null

  const saved = await saveScenario({
    input: {
      id: existing?.id || null,
      key,
      name,
      description: input.description ?? existing?.description ?? '',
      icon: existing?.icon || 'calendar',
      kind: existing ? existing.kind : 'AUTOMATION',
      agentSlug: input.agentSlug || existing?.agentSlug || 'main-agent',
      defaultTool: tool,
      defaultProjectId: resolvedProjectId,
      systemPrompt: existing?.systemPrompt || '',
      readOnly,
      templateConfig: {
        guardrailMode: existingCfg?.guardrailMode || 'NONE',
        confirmNotice: existingCfg?.confirmNotice || '',
        parameters: existingCfg?.parameters || [],
        agentChain: existingCfg?.agentChain || [],
        schedule: {
          enabled,
          frequency,
          hour: input.hour ?? 9,
          minute: input.minute ?? 0,
          weekday: resolvedWeekdays[0] ?? input.weekday ?? 1,
          weekdays: resolvedWeekdays,
          intervalHours: input.intervalHours ?? 6,
          skills,
          prompt,
          fallbackTool,
        },
      },
    },
  })

  const projects =
    (await db.workspaceProject?.findMany?.({
      select: { id: true, name: true },
    })) ?? []
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]))
  const row = await db.scenario.findUnique({ where: { id: saved.id } })
  const dto = row
    ? toFlockDto(row as Parameters<typeof toFlockDto>[0], projectNameById)
    : null
  if (!dto) {
    throw new UserInputError('保存自动化任务失败')
  }
  return dto
}

export const toggleAutomation = async ({
  id,
  enabled,
}: {
  id: string
  enabled: boolean
}): Promise<AutomationItemDto> => {
  const rawId = String(id || '').trim()
  if (isNativeAutomationId(rawId)) {
    throw new UserInputError(
      '原生自动化当前为只读展示，请在对应工具内启停，或点击「立即运行」在 Flock 中试跑'
    )
  }
  const scenarioId = unwrapFlockScenarioId(rawId)
  const existing = await db.scenario.findUnique({ where: { id: scenarioId } })
  if (!existing) throw new UserInputError('自动化任务不存在')

  const cfg = parseTemplateConfig(
    (existing as { templateConfigJson?: string | null }).templateConfigJson
  )
  const schedule: ScenarioSchedule = cfg.schedule || {
    enabled: false,
    frequency: 'DAILY',
    hour: 9,
    minute: 0,
    weekday: 1,
    weekdays: [],
    intervalHours: 6,
    skills: [],
    prompt: '',
    lastRunAt: null,
    lastRunKey: null,
  }
  if (enabled && !schedule.prompt.trim()) {
    throw new UserInputError('请先填写自动化提示词后再启用')
  }

  const nextCfg: ScenarioTemplateConfig = {
    ...cfg,
    schedule: {
      ...schedule,
      enabled: Boolean(enabled),
    },
  }
  const updated = await db.scenario.update({
    where: { id: existing.id },
    data: { templateConfigJson: JSON.stringify(nextCfg) },
  })
  const projects =
    (await db.workspaceProject?.findMany?.({
      select: { id: true, name: true },
    })) ?? []
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]))
  const dto = toFlockDto(
    updated as Parameters<typeof toFlockDto>[0],
    projectNameById
  )
  if (!dto) throw new UserInputError('更新自动化状态失败')
  return dto
}

export const deleteAutomation = async ({ id }: { id: string }) => {
  const rawId = String(id || '').trim()
  if (isNativeAutomationId(rawId)) {
    throw new UserInputError('原生自动化为只读发现，请在对应工具内管理删除')
  }
  const scenarioId = unwrapFlockScenarioId(rawId)
  const existing = await db.scenario.findUnique({ where: { id: scenarioId } })
  if (!existing) throw new UserInputError('自动化任务不存在')

  if (existing.kind === 'AUTOMATION') {
    await deleteScenario({ id: existing.id })
    return true
  }

  const cfg = parseTemplateConfig(
    (existing as { templateConfigJson?: string | null }).templateConfigJson
  )
  const nextCfg: ScenarioTemplateConfig = {
    ...cfg,
    schedule: null,
  }
  await db.scenario.update({
    where: { id: existing.id },
    data: { templateConfigJson: JSON.stringify(nextCfg) },
  })
  return true
}

export const runAutomationNow = async ({
  id,
  tool,
}: {
  id: string
  tool?: string | null
}) => {
  const rawId = String(id || '').trim()
  const overrideTool = tool ? String(tool).trim() : ''
  if (overrideTool && !ALLOWED_TOOLS.has(overrideTool)) {
    throw new UserInputError(`不支持的执行引擎：${overrideTool}`)
  }

  if (isNativeAutomationId(rawId)) {
    const localItems = await discoverLocalAutomations()
    const target = localItems.find((item) => item.id === rawId)
    if (!target) {
      throw new UserInputError('未找到对应的原生自动化配置')
    }
    if (!target.prompt.trim()) {
      throw new UserInputError('该原生自动化缺少可执行提示词')
    }
    const projects =
      (await db.workspaceProject?.findMany?.({
        select: { id: true, name: true, repoPath: true },
      })) ?? []
    const matchedProject = matchProjectByCwd(target.cwdPath, projects)
    const runTool = overrideTool || target.tool
    const threadKey = `thread:${safeThreadSubId(target.source, target.externalId)}`
    const thread = await sendScenarioMessage({
      input: {
        threadKey,
        content: target.prompt,
        tool: runTool,
        agentSlug: 'main-agent',
        projectId: matchedProject?.id || undefined,
        readOnly: true,
        actionLabel: '定时巡检',
        confirmed: true,
      },
    })
    const latestTask = thread?.tasks?.[0]
    return {
      taskId: latestTask?.id ?? null,
      runId: latestTask?.latestRunId ?? null,
      threadKey,
      title: latestTask?.title || target.name,
      tool: runTool,
    }
  }

  const scenarioId = unwrapFlockScenarioId(rawId)
  const existing = await db.scenario.findUnique({ where: { id: scenarioId } })
  if (!existing) throw new UserInputError('自动化任务不存在')

  const cfg = parseTemplateConfig(
    (existing as { templateConfigJson?: string | null }).templateConfigJson
  )
  const prompt = cfg.schedule?.prompt?.trim()
  if (!prompt) {
    throw new UserInputError('该自动化任务尚未配置执行提示词')
  }

  const now = new Date()
  if (cfg.schedule) {
    const nextCfg: ScenarioTemplateConfig = {
      ...cfg,
      schedule: {
        ...cfg.schedule,
        lastRunAt: now.toISOString(),
      },
    }
    await db.scenario.update({
      where: { id: existing.id },
      data: { templateConfigJson: JSON.stringify(nextCfg) },
    })
  }

  const runTool = overrideTool || existing.defaultTool || 'codex'
  const threadKey = `scenario:${existing.key}`
  const thread = await sendScenarioMessage({
    input: {
      threadKey,
      content: composeScheduledPrompt(prompt, cfg.schedule?.skills),
      tool: runTool,
      agentSlug: existing.agentSlug || 'main-agent',
      projectId: existing.defaultProjectId || undefined,
      readOnly:
        existing.kind === 'AUTOMATION' ? Boolean(existing.readOnly) : true,
      actionLabel: '定时巡检',
      confirmed: true,
    },
  })
  const latestTask = thread?.tasks?.[0]
  return {
    taskId: latestTask?.id ?? null,
    runId: latestTask?.latestRunId ?? null,
    threadKey,
    title: latestTask?.title || existing.name,
    tool: runTool,
  }
}

export const automationOutputs = async ({
  id,
  limit = 20,
}: {
  id: string
  limit?: number | null
}): Promise<AutomationOutputItemDto[]> => {
  const rawId = String(id || '').trim()
  if (!rawId) throw new UserInputError('缺少自动化任务标识')
  const take = Math.min(Math.max(Number(limit || 20), 1), 50)

  if (isNativeAutomationId(rawId)) {
    const localItems = await discoverLocalAutomations()
    const item = localItems.find((entry) => entry.id === rawId)
    if (!item) throw new UserInputError('未找到对应的原生自动化配置')

    const outputs: AutomationOutputItemDto[] = []
    const sessionIds = new Set<string>()
    const matchedRunBySession = new Map<
      string,
      { id: string; taskId: string | null; status: string }
    >()

    if (item.targetThreadId) sessionIds.add(item.targetThreadId)
    for (const sid of item.involvedSessionIds || []) {
      if (sid) sessionIds.add(sid)
    }

    if (item.source === 'antigravity' && sessionIds.size === 0) {
      const matchedRuns = await findMatchedAntigravityRuns(item)
      for (const run of matchedRuns) {
        const { sessionId } = parseSessionReference(run.externalReference)
        if (!sessionId) continue
        sessionIds.add(sessionId)
        if (!matchedRunBySession.has(sessionId)) {
          matchedRunBySession.set(sessionId, {
            id: run.id,
            taskId: run.taskId ?? null,
            status: run.status || 'COMPLETED',
          })
        }
      }
    }

    for (const sessionId of sessionIds) {
      if (matchedRunBySession.has(sessionId) || !db.taskRun?.findFirst) continue
      try {
        const matchedRun = await db.taskRun.findFirst({
          where: { externalReference: { contains: sessionId } },
          orderBy: { updatedAt: 'desc' },
          select: { id: true, taskId: true, status: true },
        })
        if (matchedRun) {
          matchedRunBySession.set(sessionId, {
            id: matchedRun.id,
            taskId: matchedRun.taskId ?? null,
            status: matchedRun.status || 'COMPLETED',
          })
        }
      } catch {
        // 忽略关联运行查询错误
      }
    }

    for (const sessionId of sessionIds) {
      try {
        const trace = await readSessionTurnTrace({
          tool: item.tool,
          sessionId,
          projectRoot: item.cwdPath || '',
          preferFull: item.source === 'antigravity',
          limits: {
            messages: 200,
            tools: 0,
            messageChars: OUTPUT_MESSAGE_MAX,
          },
        })
        const matchedRun = matchedRunBySession.get(sessionId)
        outputs.push(
          ...extractTurnOutputs(trace.messages, {
            idPrefix: `native:${item.source}:${sessionId}`,
            fallbackTitle: item.name,
            tool: item.tool,
            origin: 'native',
            threadKey: matchedRun ? `run:${matchedRun.id}` : null,
            runId: matchedRun?.id ?? null,
            taskId: matchedRun?.taskId ?? null,
            status: matchedRun?.status || 'COMPLETED',
          })
        )
      } catch {
        // 单个会话读取失败不影响其余输出汇总
      }
    }

    const trialThreadKey = `thread:${safeThreadSubId(item.source, item.externalId)}`
    const trialOutputs = await loadThreadTaskOutputs({
      threadKey: trialThreadKey,
      origin: 'trial',
      fallbackTool: item.tool,
      fallbackName: item.name,
      limit: take,
    })

    const deduped = new Map<string, AutomationOutputItemDto>()
    for (const entry of [...outputs, ...trialOutputs]) {
      if (!deduped.has(entry.id)) deduped.set(entry.id, entry)
    }
    return [...deduped.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, take)
  }

  const scenarioId = unwrapFlockScenarioId(rawId)
  const existing = await db.scenario.findUnique({ where: { id: scenarioId } })
  if (!existing) throw new UserInputError('自动化任务不存在')

  return loadThreadTaskOutputs({
    threadKey: `scenario:${existing.key}`,
    origin: 'flock',
    fallbackTool: existing.defaultTool || 'codex',
    fallbackName: existing.name,
    limit: take,
  })
}
