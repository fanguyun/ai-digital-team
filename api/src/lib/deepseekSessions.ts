import { existsSync, readFileSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

import { parseDeepSeekTelemetryLine } from '../../../scripts/runtime-telemetry.mjs'

import {
  extractRequestTitle,
  taskTitleKey,
  usableTaskTitle,
} from './sessionTaskTitle'
import { readZstdLines } from './zstdLines'

const ACTIVE_WINDOW_MS = 15 * 60 * 1000
const MAX_SESSIONS = 200

export type DeepSeekSessionSnapshot = {
  sessionId: string
  platform: 'codex' | 'deepseek-harness' | 'antigravity'
  title: string
  cwdName?: string
  cwdPath?: string
  primaryAgent: string
  startedAt: Date
  updatedAt: Date
  status: 'RUNNING' | 'COMPLETED' | 'FAILED'
  stage: 'EXECUTION' | 'DELIVERY'
  modelId?: string
  inputTokens?: number
  outputTokens?: number
  cachedTokens?: number
}

export type DigitalTeamAgent = {
  slug: string
  name?: string
  en?: string
}

export const isDigitalTeamProject = (cwd?: string) => {
  const name = cwd ? basename(cwd) : ''
  return name === 'ai-digital-team' || name === 'personal-digital-team'
}

const sessionIdFromPath = (path: string) =>
  path.match(
    /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  )?.[1]

export const digitalTeamAgents = (): DigitalTeamAgent[] => {
  const manifestPath = [
    join(process.cwd(), 'agents', 'manifest.json'),
    join(process.cwd(), '..', 'agents', 'manifest.json'),
  ].find((path) => existsSync(path))
  if (!manifestPath) return []
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    agents?: Array<{ slug?: string; name?: string; en?: string }>
  }
  return (manifest.agents || []).filter(
    (agent): agent is DigitalTeamAgent =>
      typeof agent.slug === 'string' && agent.slug.endsWith('-agent')
  )
}

export const digitalTeamSlugs = () =>
  new Set(digitalTeamAgents().map((agent) => agent.slug))

const PRESET_AGENT_ALIASES: Record<string, string> = {
  'digital-gm': 'main-agent',
  'digital-team': 'main-agent',
  'personal-digital-team': 'main-agent',
}

const normalizeTeamAgent = (
  value: unknown,
  teamSlugs: Set<string>,
  teamAgents: DigitalTeamAgent[] = []
) => {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const raw = value.trim()
  const normalized = raw.split(':').at(-1)?.trim()
  if (!normalized) return undefined
  const lower = normalized.toLocaleLowerCase()
  const alias = PRESET_AGENT_ALIASES[lower]
  if (alias && teamSlugs.has(alias)) return alias
  if (teamSlugs.has(normalized)) return normalized
  const rawLower = raw.toLocaleLowerCase()
  for (const agent of teamAgents) {
    const aliases = [agent.slug, agent.name, agent.en].filter(
      (candidate): candidate is string => Boolean(candidate)
    )
    if (
      aliases.some((candidate) =>
        rawLower.includes(candidate.toLocaleLowerCase())
      )
    ) {
      return agent.slug
    }
  }
  return undefined
}

const extractMessageText = (content: unknown): string => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part) {
        const text = (part as { text?: unknown }).text
        return typeof text === 'string' ? text : ''
      }
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

const parseRouteHeader = (
  value: unknown,
  teamSlugs: Set<string>,
  teamAgents: DigitalTeamAgent[]
): { matched: boolean; agent?: string } => {
  const text = extractMessageText(value)
  const route = text.match(/本次使用[：:](.+?)(?:；|;|\n|$)/)?.[1]?.trim()
  if (!route) return { matched: false }
  if (route.includes('未使用子 Agent')) {
    return { matched: true, agent: undefined }
  }
  return {
    matched: true,
    agent: normalizeTeamAgent(route, teamSlugs, teamAgents),
  }
}

const skillNameFromCall = (record: {
  type?: string
  data?: { name?: string; arguments?: unknown }
}): string | undefined => {
  if (record.type !== 'tool/call' || record.data?.name !== 'skill')
    return undefined
  const rawArguments = record.data.arguments
  let args = rawArguments
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args)
    } catch {
      return typeof rawArguments === 'string' ? rawArguments : undefined
    }
  }
  if (typeof args === 'string') return args
  if (!args || typeof args !== 'object') return undefined
  const name =
    'name' in args ? args.name : 'skill' in args ? args.skill : undefined
  return typeof name === 'string' ? name : undefined
}

const shortRequest = (value: unknown) => {
  if (typeof value !== 'string') return undefined
  return (
    extractRequestTitle(value) || usableTaskTitle(value, { truncate: false })
  )
}

const userRequest = (data?: {
  content?: Array<{ type?: string; text?: string }>
}) => {
  const text = (data?.content || [])
    .filter((part) => part?.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join(' ')
  return shortRequest(text)
}

type OpenTurn = {
  turn: number
  title?: string
  primaryAgent?: string
  usedSkill: boolean
  ended?: boolean
  startedAt?: number
  updatedAt?: number
  modelId?: string
  inputTokens?: number
  outputTokens?: number
  cachedTokens?: number
}

export const summarizeDeepSeekLines = (
  lines: Iterable<string>,
  sessionId: string,
  now = Date.now(),
  teamSlugs = digitalTeamSlugs(),
  teamAgents = digitalTeamAgents()
): DeepSeekSessionSnapshot[] => {
  let cwdName: string | undefined
  let cwdPath: string | undefined
  let teamProject = false
  let sessionAgent: string | undefined
  let sessionUsedTeam = false
  let current: OpenTurn | null = null
  const turns: OpenTurn[] = []

  const openTurn = (turn: number, timestamp?: number) => {
    if (current && !current.ended) {
      current.ended = true
    }
    current = {
      turn,
      primaryAgent: sessionAgent,
      usedSkill: Boolean(sessionAgent || sessionUsedTeam),
      startedAt: timestamp,
      updatedAt: timestamp,
    }
    turns.push(current)
  }

  for (const line of lines) {
    if (!line.trim()) continue
    let record: {
      type?: string
      time?: number
      createdAt?: number
      cwd?: string
      agentPreset?: string
      data?: {
        title?: string
        name?: string
        arguments?: unknown
        turn?: number
        content?: Array<{ type?: string; text?: string }> | string
        message?: {
          content?: Array<{ type?: string; text?: string }> | string
        }
      }
    }
    try {
      record = JSON.parse(line)
    } catch {
      continue
    }

    const timestamp =
      typeof record.time === 'number'
        ? record.time
        : typeof record.createdAt === 'number'
          ? record.createdAt
          : undefined

    if (record.type === 'session') {
      if (typeof record.cwd === 'string' && record.cwd.trim()) {
        cwdPath = record.cwd.trim()
        cwdName = basename(cwdPath)
        teamProject = isDigitalTeamProject(cwdPath)
      }
      sessionAgent = normalizeTeamAgent(
        record.agentPreset,
        teamSlugs,
        teamAgents
      )
      if (sessionAgent) sessionUsedTeam = true
      continue
    }

    if (record.type === 'turn/start') {
      openTurn(record.data?.turn || turns.length + 1, timestamp)
      continue
    }

    if (record.type === 'turn/end') {
      if (current) {
        current.ended = true
        if (timestamp !== undefined) current.updatedAt = timestamp
      }
      continue
    }

    if (
      !current &&
      (record.type === 'user/message' || record.type === 'tool/call')
    ) {
      openTurn(turns.length + 1, timestamp)
    }
    if (!current) continue
    if (timestamp !== undefined) {
      current.startedAt ??= timestamp
      current.updatedAt = timestamp
    }

    if (record.type === 'user/message') {
      current.title ??= userRequest(
        Array.isArray(record.data?.content)
          ? { content: record.data.content }
          : undefined
      )
    }

    if (record.type === 'assistant/message') {
      const route = parseRouteHeader(
        record.data?.message?.content ?? record.data?.content,
        teamSlugs,
        teamAgents
      )
      if (route.matched) {
        current.usedSkill = true
        sessionUsedTeam = true
        if (route.agent) current.primaryAgent = route.agent
      }
    }

    const skillName = normalizeTeamAgent(
      skillNameFromCall(record),
      teamSlugs,
      teamAgents
    )
    if (skillName) {
      current.usedSkill = true
      sessionUsedTeam = true
      current.primaryAgent ??= skillName
    }

    const usage = parseDeepSeekTelemetryLine(line) as
      | {
          modelId?: string
          inputTokens?: number
          outputTokens?: number
          cachedTokens?: number
        }
      | undefined
    if (!usage) continue
    if (usage.modelId) current.modelId = usage.modelId
    if (usage.inputTokens !== undefined) {
      current.inputTokens = (current.inputTokens ?? 0) + usage.inputTokens
    }
    if (usage.outputTokens !== undefined) {
      current.outputTokens = (current.outputTokens ?? 0) + usage.outputTokens
    }
    if (usage.cachedTokens !== undefined) {
      current.cachedTokens = (current.cachedTokens ?? 0) + usage.cachedTokens
    }
  }

  const seenTitles = new Set<string>()
  return turns
    .filter((turn) => turn.title && (teamProject || sessionUsedTeam || turn.usedSkill))
    .filter((turn) => {
      if (!turn.title) return false
      const titleKey = taskTitleKey(turn.title)
      if (!titleKey || seenTitles.has(titleKey)) return false
      seenTitles.add(titleKey)
      return true
    })
    .map((turn) => {
      const started = new Date(turn.startedAt ?? now)
      const updated = new Date(turn.updatedAt ?? turn.startedAt ?? now)
      // turn/end 是明确的收尾信号；没有它时退回"最近活动窗口"判断
      const running = !turn.ended && now - updated.getTime() < ACTIVE_WINDOW_MS
      return {
        sessionId: `${sessionId}:${turn.turn}`,
        platform: 'deepseek-harness' as const,
        title: turn.title,
        cwdName,
        cwdPath,
        primaryAgent: turn.primaryAgent || 'main-agent',
        startedAt: started,
        updatedAt: updated,
        status: running ? ('RUNNING' as const) : ('COMPLETED' as const),
        stage: running ? ('EXECUTION' as const) : ('DELIVERY' as const),
        modelId: turn.modelId,
        inputTokens: turn.inputTokens,
        outputTokens: turn.outputTokens,
        cachedTokens: turn.cachedTokens,
      }
    })
}

const findSessionFiles = async (root: string) => {
  const matches: string[] = []
  const directories = [root]
  while (directories.length > 0) {
    const directory = directories.pop()
    if (!directory) break
    let entries
    try {
      entries = await readdir(directory, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) directories.push(path)
      if (entry.isFile() && entry.name === 'session.v4.jsonl.zstd')
        matches.push(path)
    }
  }

  const ranked = await Promise.all(
    matches.map(async (path) => ({
      path,
      modifiedAt: (await stat(path)).mtimeMs,
    }))
  )
  return ranked
    .sort((left, right) => right.modifiedAt - left.modifiedAt)
    .slice(0, MAX_SESSIONS)
    .map((entry) => entry.path)
}

export const sessionRoot = () =>
  process.env.DEEPSEEK_SESSION_ROOT ||
  join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'sessions')

const MAX_SESSION_CACHE = 300
const sessionSnapshotCache = new Map<
  string,
  { mtimeMs: number; size: number; snapshots: DeepSeekSessionSnapshot[] }
>()

const refreshCachedStatus = (
  snapshot: DeepSeekSessionSnapshot,
  now: number
): DeepSeekSessionSnapshot => {
  if (
    snapshot.status === 'RUNNING' &&
    now - snapshot.updatedAt.getTime() >= ACTIVE_WINDOW_MS
  ) {
    return { ...snapshot, status: 'COMPLETED', stage: 'DELIVERY' }
  }
  return snapshot
}

export const loadDeepSeekSessions = async (
  root = sessionRoot(),
  now = Date.now()
) => {
  const useCache = process.env.NODE_ENV !== 'test'
  const teamSlugs = digitalTeamSlugs()
  const teamAgents = digitalTeamAgents()
  const snapshots: DeepSeekSessionSnapshot[] = []
  for (const filePath of await findSessionFiles(root)) {
    const sessionId = sessionIdFromPath(filePath)
    if (!sessionId) continue
    let info
    if (useCache) {
      try {
        info = await stat(filePath)
      } catch {
        continue
      }
      const cached = sessionSnapshotCache.get(filePath)
      if (
        cached &&
        cached.mtimeMs === info.mtimeMs &&
        cached.size === info.size
      ) {
        for (const item of cached.snapshots) {
          snapshots.push(refreshCachedStatus(item, now))
        }
        continue
      }
    }
    const lines: string[] = []
    try {
      for await (const line of readZstdLines(filePath)) lines.push(line)
    } catch {
      continue
    }
    const parsed = summarizeDeepSeekLines(
      lines,
      sessionId,
      now,
      teamSlugs,
      teamAgents
    )
    if (useCache && info) {
      if (sessionSnapshotCache.size >= MAX_SESSION_CACHE) {
        const oldestKey = sessionSnapshotCache.keys().next().value
        if (oldestKey) sessionSnapshotCache.delete(oldestKey)
      }
      sessionSnapshotCache.set(filePath, {
        mtimeMs: info.mtimeMs,
        size: info.size,
        snapshots: parsed,
      })
    }
    snapshots.push(...parsed)
  }
  return snapshots
}
