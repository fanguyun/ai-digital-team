import { createReadStream, existsSync, statSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { createInterface } from 'node:readline'

import Database from 'better-sqlite3'

import {
  digitalTeamAgents,
  isDigitalTeamProject,
  type DeepSeekSessionSnapshot,
  type DigitalTeamAgent,
} from './deepseekSessions'
import {
  extractRequestTitle,
  taskTitleKey,
  usableTaskTitle,
} from './sessionTaskTitle'

const ACTIVE_WINDOW_MS = 15 * 60 * 1000
const MAX_SESSIONS = 80
const SAFE_SESSION_ID = /^[a-zA-Z0-9._-]+$/

const USER_REQUEST_PATTERN = /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i
const AGY_META_BLOCKS =
  /<(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE)>[\s\S]*?<\/(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE)>/gi
const TEAM_REF_PATTERN =
  /personal-digital-team\/skills\/main-agent\/references\/([a-z0-9-]+-agent)\.md/i
const TEAM_MAIN_SKILL_PATTERN =
  /personal-digital-team\/skills\/main-agent\/SKILL\.md/i
const TEAM_AGENT_DOC_PATTERN = /\/agents\/([a-z0-9-]+-agent)\/AGENTS\.md/i

const tokenCount = (value: unknown): number | undefined => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined
}

export const antigravityBrainRoot = (): string =>
  process.env.ANTIGRAVITY_BRAIN_ROOT ||
  join(homedir(), '.gemini', 'antigravity', 'brain')

export const antigravityCliRoot = (): string =>
  process.env.ANTIGRAVITY_CLI_ROOT ||
  join(homedir(), '.gemini', 'antigravity-cli')

export const antigravityCliBrainRoot = (): string =>
  process.env.ANTIGRAVITY_CLI_BRAIN_ROOT || join(antigravityCliRoot(), 'brain')

/**
 * 判断指定会话 ID 是否存在于 agy CLI 本地会话目录中（仅 CLI 自身创建的会话可用 `agy --resume` 续接；
 * Antigravity 桌面端会话存放在 `~/.gemini/antigravity/conversations/`，CLI 无法直接 --resume）。
 */
export const hasAntigravityCliConversation = (
  sessionId: string,
  cliRoot = antigravityCliRoot()
): boolean => {
  const id = sessionId.trim()
  if (!id || id.includes('..') || !SAFE_SESSION_ID.test(id)) return false
  const candidates = [
    join(cliRoot, 'conversations', `${id}.db`),
    join(cliRoot, 'brain', id, '.system_generated', 'logs', 'transcript.jsonl'),
  ]
  return candidates.some((target) => {
    try {
      return statSync(target).isFile()
    } catch {
      return false
    }
  })
}

const findTranscriptInRoot = (
  id: string,
  root: string,
  preferFull = false
): string | null => {
  const candidates = preferFull
    ? ['transcript_full.jsonl', 'transcript.jsonl']
    : ['transcript.jsonl']
  for (const name of candidates) {
    const candidate = join(root, id, '.system_generated', 'logs', name)
    try {
      if (statSync(candidate).isFile()) return candidate
    } catch {
      continue
    }
  }
  return null
}

export const findAntigravityTranscriptFile = (
  sessionId: string,
  root?: string,
  options?: { preferFull?: boolean }
): string | null => {
  const id = sessionId.trim()
  if (!id || id.includes('..') || !SAFE_SESSION_ID.test(id)) return null
  const preferFull = Boolean(options?.preferFull)
  if (root !== undefined) {
    return findTranscriptInRoot(id, root, preferFull)
  }
  return (
    findTranscriptInRoot(id, antigravityBrainRoot(), preferFull) ||
    findTranscriptInRoot(id, antigravityCliBrainRoot(), preferFull)
  )
}

export const extractAntigravityUserText = (content: unknown): string => {
  if (typeof content !== 'string') return ''
  const match = content.match(USER_REQUEST_PATTERN)
  if (match?.[1]) return match[1].trim()
  return content.replace(AGY_META_BLOCKS, '').trim()
}

export const unquoteAntigravityArg = (value: unknown): string => {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (typeof parsed === 'string') return parsed
    } catch {
      return trimmed.slice(1, -1)
    }
  }
  return trimmed
}

const normalizedAgentSlug = (
  value: unknown,
  teamAgents: DigitalTeamAgent[]
): string | undefined => {
  const text = typeof value === 'string' ? value : ''
  if (!text || text.length > 2_000) return undefined
  const normalized = text.toLocaleLowerCase()
  for (const agent of teamAgents) {
    const aliases = [agent.slug, agent.name, agent.en].filter(
      (alias): alias is string => Boolean(alias)
    )
    if (
      aliases.some((alias) => normalized.includes(alias.toLocaleLowerCase()))
    ) {
      return agent.slug
    }
  }
  return undefined
}

const parseRouteHeader = (
  value: unknown,
  teamAgents: DigitalTeamAgent[]
): { matched: boolean; agent?: string } => {
  const text = typeof value === 'string' ? value : ''
  const route = text.match(/本次使用：(.+?)(?:；|;|\n|$)/)?.[1]
  if (!route) return { matched: false }
  if (route.includes('未使用子 Agent')) {
    return { matched: true, agent: undefined }
  }
  return { matched: true, agent: normalizedAgentSlug(route, teamAgents) }
}

const extractWorkspaceLocation = (
  rawPath: string
): { cwdName?: string; cwdPath?: string } => {
  const normalized = rawPath.replace(/\\/g, '/').trim()
  if (!normalized.startsWith('/')) return {}
  if (
    normalized.includes('/.gemini/') ||
    normalized.includes('/.codex/') ||
    normalized.includes('/.dsh/') ||
    normalized.startsWith('/tmp/')
  ) {
    return {}
  }
  const userProject = normalized.match(/^(\/(?:Users|home)\/[^/]+\/([^/]+))/)
  if (userProject?.[1] && userProject?.[2] && !userProject[2].startsWith('.')) {
    return { cwdPath: userProject[1], cwdName: userProject[2] }
  }
  return {}
}

type AntigravityToolCall = {
  name?: unknown
  args?: Record<string, unknown>
}

type AntigravityRecord = {
  type?: unknown
  source?: unknown
  status?: unknown
  created_at?: unknown
  content?: unknown
  model?: unknown
  input_tokens?: unknown
  output_tokens?: unknown
  cache_read_tokens?: unknown
  tool_calls?: unknown
}

type AntigravityTurn = {
  turn: number
  title?: string
  primaryAgent?: string
  usedTeam: boolean
  startedAt?: number
  updatedAt?: number
  finished?: boolean
  modelId?: string
  inputTokens?: number
  outputTokens?: number
  cachedTokens?: number
}

const inspectToolCalls = (
  toolCalls: unknown,
  teamAgents: DigitalTeamAgent[]
): {
  usedTeam: boolean
  agent?: string
  cwdName?: string
  cwdPath?: string
  teamProject: boolean
} => {
  if (!Array.isArray(toolCalls)) {
    return { usedTeam: false, teamProject: false }
  }
  let usedTeam = false
  let agent: string | undefined
  let cwdName: string | undefined
  let cwdPath: string | undefined
  let teamProject = false

  for (const rawCall of toolCalls) {
    if (!rawCall || typeof rawCall !== 'object') continue
    const call = rawCall as AntigravityToolCall
    if (!call.args || typeof call.args !== 'object') continue

    for (const rawValue of Object.values(call.args)) {
      const value = unquoteAntigravityArg(rawValue)
      if (!value) continue

      const refMatch = value.match(TEAM_REF_PATTERN)
      if (refMatch?.[1]) {
        usedTeam = true
        agent ??= normalizedAgentSlug(refMatch[1], teamAgents)
      }
      if (TEAM_MAIN_SKILL_PATTERN.test(value)) {
        usedTeam = true
      }
      const agentDocMatch = value.match(TEAM_AGENT_DOC_PATTERN)
      if (agentDocMatch?.[1]) {
        usedTeam = true
        agent ??= normalizedAgentSlug(agentDocMatch[1], teamAgents)
      }

      const workspace = extractWorkspaceLocation(value)
      if (workspace.cwdName) {
        cwdName ??= workspace.cwdName
        cwdPath ??= workspace.cwdPath
        if (isDigitalTeamProject(workspace.cwdName)) teamProject = true
      }
    }
  }

  return { usedTeam, agent, cwdName, cwdPath, teamProject }
}

export const summarizeAntigravityLines = (
  lines: Iterable<string>,
  sessionId: string,
  now = Date.now(),
  teamAgents = digitalTeamAgents()
): DeepSeekSessionSnapshot[] => {
  let cwdName: string | undefined
  let cwdPath: string | undefined
  let teamProject = false
  let sessionUsedTeam = false
  let current: AntigravityTurn | null = null
  const turns: AntigravityTurn[] = []

  for (const line of lines) {
    if (!line.trim()) continue
    let record: AntigravityRecord
    try {
      record = JSON.parse(line) as AntigravityRecord
    } catch {
      continue
    }
    if (!record || typeof record !== 'object') continue

    const timestamp =
      typeof record.created_at === 'string'
        ? Date.parse(record.created_at)
        : undefined
    const validTimestamp =
      timestamp !== undefined && Number.isFinite(timestamp)
        ? timestamp
        : undefined

    if (record.type === 'USER_INPUT') {
      if (current) current.finished = true
      const userText = extractAntigravityUserText(record.content)
      const title =
        extractRequestTitle(userText) ||
        usableTaskTitle(userText, { truncate: true })
      current = {
        turn: turns.length + 1,
        title,
        usedTeam: false,
        startedAt: validTimestamp,
        updatedAt: validTimestamp,
      }
      turns.push(current)
      continue
    }

    if (!current) continue
    if (validTimestamp !== undefined) {
      current.startedAt ??= validTimestamp
      current.updatedAt = validTimestamp
    }

    if (record.type !== 'PLANNER_RESPONSE') continue

    const model =
      typeof record.model === 'string' && record.model.trim()
        ? record.model.trim()
        : undefined
    if (model) current.modelId = model

    const eventInput = tokenCount(record.input_tokens)
    const eventOutput = tokenCount(record.output_tokens)
    const eventCached = tokenCount(record.cache_read_tokens)
    if (eventInput !== undefined) {
      current.inputTokens = (current.inputTokens ?? 0) + eventInput
    }
    if (eventOutput !== undefined) {
      current.outputTokens = (current.outputTokens ?? 0) + eventOutput
    }
    if (eventCached !== undefined) {
      current.cachedTokens = (current.cachedTokens ?? 0) + eventCached
    }

    const toolInfo = inspectToolCalls(record.tool_calls, teamAgents)
    if (toolInfo.cwdName) cwdName ??= toolInfo.cwdName
    if (toolInfo.cwdPath) cwdPath ??= toolInfo.cwdPath
    if (toolInfo.teamProject) teamProject = true
    if (toolInfo.usedTeam) {
      current.usedTeam = true
      sessionUsedTeam = true
    }
    if (toolInfo.agent) current.primaryAgent ??= toolInfo.agent

    const hasToolCalls =
      Array.isArray(record.tool_calls) && record.tool_calls.length > 0
    const contentText =
      typeof record.content === 'string' ? record.content.trim() : ''
    if (contentText) {
      const route = parseRouteHeader(contentText, teamAgents)
      if (route.matched) {
        current.usedTeam = true
        sessionUsedTeam = true
        if (route.agent) current.primaryAgent = route.agent
      }
    }

    if (hasToolCalls) {
      current.finished = false
    } else if (record.status === 'DONE' && contentText) {
      current.finished = true
    }
  }

  const byTitle = new Map<string, DeepSeekSessionSnapshot>()

  for (const turn of turns) {
    if (!turn.title) continue
    if (!teamProject && !sessionUsedTeam && !turn.usedTeam) continue
    const titleKey = taskTitleKey(turn.title)
    if (!titleKey) continue

    const started = new Date(turn.startedAt ?? now)
    const updated = new Date(turn.updatedAt ?? turn.startedAt ?? now)
    const running = !turn.finished && now - updated.getTime() < ACTIVE_WINDOW_MS
    const existing = byTitle.get(titleKey)

    if (existing) {
      byTitle.set(titleKey, {
        ...existing,
        sessionId: `${sessionId}:${turn.turn}`,
        cwdName: cwdName || existing.cwdName,
        cwdPath: cwdPath || existing.cwdPath,
        primaryAgent: turn.primaryAgent || existing.primaryAgent,
        startedAt:
          started.getTime() < existing.startedAt.getTime()
            ? started
            : existing.startedAt,
        updatedAt:
          updated.getTime() >= existing.updatedAt.getTime()
            ? updated
            : existing.updatedAt,
        status: running ? 'RUNNING' : 'COMPLETED',
        stage: running ? 'EXECUTION' : 'DELIVERY',
        modelId: turn.modelId || existing.modelId,
        inputTokens:
          turn.inputTokens !== undefined
            ? turn.inputTokens
            : existing.inputTokens,
        outputTokens:
          turn.outputTokens !== undefined
            ? turn.outputTokens
            : existing.outputTokens,
        cachedTokens:
          turn.cachedTokens !== undefined
            ? turn.cachedTokens
            : existing.cachedTokens,
      })
      continue
    }

    byTitle.set(titleKey, {
      sessionId: `${sessionId}:${turn.turn}`,
      platform: 'antigravity',
      title: turn.title,
      cwdName,
      cwdPath,
      primaryAgent: turn.primaryAgent || 'main-agent',
      startedAt: started,
      updatedAt: updated,
      status: running ? 'RUNNING' : 'COMPLETED',
      stage: running ? 'EXECUTION' : 'DELIVERY',
      modelId: turn.modelId,
      inputTokens: turn.inputTokens,
      outputTokens: turn.outputTokens,
      cachedTokens: turn.cachedTokens,
    })
  }

  return [...byTitle.values()]
}

const findRecentTranscripts = async (root: string) => {
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return []
  }

  const found: Array<{ sessionId: string; path: string; modifiedAt: number }> =
    []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (!SAFE_SESSION_ID.test(entry.name)) continue
    const transcriptPath = join(
      root,
      entry.name,
      '.system_generated',
      'logs',
      'transcript.jsonl'
    )
    try {
      const fileStat = await stat(transcriptPath)
      if (fileStat.isFile()) {
        found.push({
          sessionId: basename(entry.name),
          path: transcriptPath,
          modifiedAt: fileStat.mtimeMs,
        })
      }
    } catch {
      continue
    }
  }

  return found
    .sort((left, right) => right.modifiedAt - left.modifiedAt)
    .slice(0, MAX_SESSIONS)
}

const AGY_ACTIVE_STATUSES = new Set([
  'CASCADE_RUN_STATUS_RUNNING',
  'CASCADE_RUN_STATUS_BUSY',
  'CASCADE_RUN_STATUS_CANCELING',
])

/** 读取 Antigravity 本地会话库里的运行状态；数据库不可用时返回 null，退回 transcript 推断 */
const loadAntigravitySummaryStatuses = (): Map<string, boolean> | null => {
  if (process.env.NODE_ENV === 'test' && !process.env.ANTIGRAVITY_SUMMARIES_DB) {
    return null
  }
  const dbPath =
    process.env.ANTIGRAVITY_SUMMARIES_DB ||
    join(homedir(), '.gemini', 'antigravity', 'conversation_summaries.db')
  if (!existsSync(dbPath)) return null
  let db: Database.Database | null = null
  try {
    db = new Database(dbPath, { readonly: true, fileMustExist: true })
    const rows = db
      .prepare(
        'SELECT conversation_id, status FROM conversation_summaries WHERE non_top_level = 0'
      )
      .all() as Array<{ conversation_id: string; status: string | null }>
    return new Map(
      rows.map((row) => [
        row.conversation_id,
        AGY_ACTIVE_STATUSES.has(String(row.status || '')),
      ])
    )
  } catch {
    return null
  } finally {
    try {
      db?.close()
    } catch {
      // ignore close errors
    }
  }
}

export const loadAntigravitySessions = async (
  root?: string,
  now = Date.now()
): Promise<DeepSeekSessionSnapshot[]> => {
  if (process.env.NODE_ENV === 'test' && !process.env.ANTIGRAVITY_BRAIN_ROOT) {
    return []
  }
  const teamAgents = digitalTeamAgents()
  const roots =
    root !== undefined
      ? [root]
      : [antigravityBrainRoot(), antigravityCliBrainRoot()]
  const bySessionId = new Map<
    string,
    { sessionId: string; path: string; modifiedAt: number }
  >()
  for (const dir of roots) {
    for (const entry of await findRecentTranscripts(dir)) {
      const prev = bySessionId.get(entry.sessionId)
      if (!prev || entry.modifiedAt > prev.modifiedAt) {
        bySessionId.set(entry.sessionId, entry)
      }
    }
  }
  const entries = [...bySessionId.values()]
    .sort((left, right) => right.modifiedAt - left.modifiedAt)
    .slice(0, MAX_SESSIONS)

  const snapshots: DeepSeekSessionSnapshot[] = []
  for (const entry of entries) {
    const lines: string[] = []
    try {
      const stream = createInterface({
        input: createReadStream(entry.path, 'utf8'),
      })
      for await (const line of stream) lines.push(line)
    } catch {
      continue
    }
    snapshots.push(
      ...summarizeAntigravityLines(lines, entry.sessionId, now, teamAgents)
    )
  }
  // 本地 Antigravity 的运行状态以它自己的会话库为准：
  // 已回到 IDLE 但 transcript 最后一轮停在工具调用/用户输入时，不能再当作运行中。
  const summaryStatuses = loadAntigravitySummaryStatuses()
  if (summaryStatuses) {
    for (const snapshot of snapshots) {
      const baseId = snapshot.sessionId.split(':')[0]
      const active = summaryStatuses.get(baseId)
      if (active === undefined) continue
      if (active) {
        snapshot.status = 'RUNNING'
        snapshot.stage = 'EXECUTION'
        continue
      }
      if (snapshot.status !== 'RUNNING') continue
      const idleMs = now - snapshot.updatedAt.getTime()
      // 刚启动的 10 秒内给会话库状态更新留出余量；超过后仍未完成且已 IDLE，视为本地执行失败
      if (idleMs >= 10_000) {
        snapshot.status = 'FAILED'
        snapshot.stage = 'DELIVERY'
      }
    }
  }
  return snapshots
}
