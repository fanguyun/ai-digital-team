import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'

export type LocalAgentPlatform = 'codex' | 'deepseek-harness' | 'antigravity'

export type NativeAgentProject = {
  platform: LocalAgentPlatform
  name: string
  rootPath: string
  position: number
}

export type NativeAgentThread = {
  platform: LocalAgentPlatform
  sessionId: string
  title: string
  summary: string | null
  cwdPath: string | null
  projectPath: string | null
  projectName: string | null
  status: 'RUNNING' | 'COMPLETED'
  startedAt: Date
  updatedAt: Date
  turnCount: number
  inputTokens: number | null
  outputTokens: number | null
  cachedTokens: number | null
  totalTokens: number | null
  nativeOrder: number
}

export type NativeAgentWorkspaceState = {
  projects: NativeAgentProject[]
  threads: NativeAgentThread[]
}

const ACTIVE_WINDOW_MS = 15 * 60 * 1000
const SAFE_SESSION_ID_RE = /^[a-zA-Z0-9._-]+$/

const EMPTY_STATE = (): NativeAgentWorkspaceState => ({
  projects: [],
  threads: [],
})

const stripDshPrefix = (id: string) => id.replace(/^session-/, '')

export const formatSyntheticSessionRunId = (
  platform: LocalAgentPlatform,
  sessionId: string
): string => {
  const cleanId =
    platform === 'deepseek-harness'
      ? stripDshPrefix(sessionId.trim())
      : sessionId.trim()
  if (platform === 'codex') return `codex-session:${cleanId}`
  if (platform === 'deepseek-harness') return `dsh-session:${cleanId}`
  return `agy-session:${cleanId}`
}

export const parseSyntheticSessionRunId = (
  runId: string | null | undefined
): { platform: LocalAgentPlatform; sessionId: string } | null => {
  if (!runId || typeof runId !== 'string') return null
  const trimmed = runId.trim()
  let platform: LocalAgentPlatform | null = null
  let rawId = ''

  if (trimmed.startsWith('codex-session:')) {
    platform = 'codex'
    rawId = trimmed.slice('codex-session:'.length)
  } else if (trimmed.startsWith('dsh-session:')) {
    platform = 'deepseek-harness'
    rawId = stripDshPrefix(trimmed.slice('dsh-session:'.length))
  } else if (trimmed.startsWith('agy-session:')) {
    platform = 'antigravity'
    rawId = trimmed.slice('agy-session:'.length)
  }

  if (!platform || !rawId) return null
  if (
    rawId.includes('..') ||
    rawId.includes('/') ||
    rawId.includes('\\') ||
    !SAFE_SESSION_ID_RE.test(rawId)
  ) {
    return null
  }
  return { platform, sessionId: rawId }
}

export const normalizeDirPath = (
  rawPath: string | null | undefined
): string => {
  if (!rawPath || typeof rawPath !== 'string') return ''
  let value = rawPath.trim()
  if (!value) return ''
  if (value.startsWith('file://')) {
    try {
      const parsed = new URL(value)
      value = decodeURIComponent(parsed.pathname)
    } catch {
      return ''
    }
  }
  const resolved = path.resolve(value)
  if (resolved === path.sep) return resolved
  return resolved.replace(/[/\\]+$/, '')
}

export const isStandaloneScratchPath = (
  cwdPath: string | null | undefined
): boolean => {
  const normalized = normalizeDirPath(cwdPath)
  if (!normalized) return true
  const lower = normalized.toLowerCase()
  const home = normalizeDirPath(os.homedir()).toLowerCase()

  if (
    lower === home ||
    lower === '/' ||
    lower === '/tmp' ||
    lower === '/private/tmp'
  ) {
    return true
  }
  if (
    lower.startsWith('/tmp/') ||
    lower.startsWith('/private/tmp/') ||
    lower.startsWith('/private/var/folders/') ||
    lower.startsWith('/var/folders/')
  ) {
    return true
  }
  const codexDocs = `${home}/documents/codex`
  if (lower === codexDocs || lower.startsWith(`${codexDocs}/`)) {
    return true
  }
  const genericDirs = new Set([
    `${home}/desktop`,
    `${home}/downloads`,
    `${home}/documents`,
    `${home}/.dsh/im`,
  ])
  if (genericDirs.has(lower)) return true
  return false
}

const cleanTitle = (value: unknown, fallback: string): string => {
  const raw = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!raw) return fallback
  return raw.length > 42 ? `${raw.slice(0, 41)}…` : raw
}

const cleanSummary = (value: unknown): string | null => {
  const raw = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!raw) return null
  return raw.length > 60 ? `${raw.slice(0, 59)}…` : raw
}

const safeToken = (value: unknown): number | null => {
  const num = Number(value)
  return Number.isSafeInteger(num) && num >= 0 ? num : null
}

const validDate = (value: unknown, fallback: Date): Date => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    const d = new Date(value)
    if (!Number.isNaN(d.getTime())) return d
  }
  if (typeof value === 'string' && value.trim()) {
    const d = new Date(value)
    if (!Number.isNaN(d.getTime())) return d
  }
  return fallback
}

const findLatestCodexStateDb = (codexHome: string): string | null => {
  if (!existsSync(codexHome)) return null
  let bestPath: string | null = null
  let bestVersion = -1
  try {
    for (const name of readdirSync(codexHome)) {
      const match = name.match(/^state_(\d+)\.sqlite$/)
      if (!match) continue
      const version = Number(match[1])
      if (Number.isFinite(version) && version > bestVersion) {
        bestVersion = version
        bestPath = path.join(codexHome, name)
      }
    }
  } catch {
    return null
  }
  if (bestPath) return bestPath
  const fallback = path.join(codexHome, 'state_5.sqlite')
  return existsSync(fallback) ? fallback : null
}

const matchLongestRoot = (
  cwdPath: string,
  roots: Array<{ rootPath: string; name: string }>
): { rootPath: string; name: string } | null => {
  const normalized = normalizeDirPath(cwdPath)
  if (!normalized) return null
  let best: { rootPath: string; name: string } | null = null
  for (const item of roots) {
    if (!item.rootPath) continue
    if (
      normalized === item.rootPath ||
      normalized.startsWith(`${item.rootPath}${path.sep}`)
    ) {
      if (!best || item.rootPath.length > best.rootPath.length) {
        best = item
      }
    }
  }
  return best
}

export const loadCodexNativeState = (options?: {
  stateDbPath?: string
  codexHome?: string
}): NativeAgentWorkspaceState => {
  if (
    process.env.NODE_ENV === 'test' &&
    !options?.stateDbPath &&
    !process.env.CODEX_STATE_DB
  ) {
    return EMPTY_STATE()
  }

  const codexHome = options?.codexHome || path.join(os.homedir(), '.codex')
  const dbPath =
    options?.stateDbPath ||
    process.env.CODEX_STATE_DB ||
    findLatestCodexStateDb(codexHome)
  if (!dbPath || !existsSync(dbPath)) return EMPTY_STATE()

  let db: Database.Database | null = null
  try {
    db = new Database(dbPath, { readonly: true, fileMustExist: true })

    const projectRows = db
      .prepare(
        `SELECT p.id, p.name, p.position, pr.path AS root_path
         FROM projects p
         LEFT JOIN project_roots pr ON pr.project_id = p.id
         ORDER BY p.position ASC, pr.position ASC`
      )
      .all() as Array<{
      id: string
      name: string
      position: number
      root_path: string | null
    }>

    const seenRootKeys = new Set<string>()
    const projects: NativeAgentProject[] = []
    for (const row of projectRows) {
      const rootPath = normalizeDirPath(row.root_path)
      if (!rootPath) continue
      const key = rootPath.toLowerCase()
      if (seenRootKeys.has(key)) continue
      seenRootKeys.add(key)
      projects.push({
        platform: 'codex',
        name: String(row.name || '').trim() || path.basename(rootPath),
        rootPath,
        position: Number.isFinite(row.position)
          ? row.position
          : projects.length,
      })
    }

    const threadRows = db
      .prepare(
        `SELECT id, name, title, first_user_message, preview, cwd, tokens_used,
                created_at, created_at_ms, updated_at, updated_at_ms, recency_at_ms
         FROM threads
         WHERE archived = 0
           AND source NOT LIKE '{"subagent"%'
           AND preview <> ''
         ORDER BY COALESCE(NULLIF(recency_at_ms, 0), updated_at_ms, updated_at * 1000) DESC
         LIMIT 600`
      )
      .all() as Array<{
      id: string
      name: string | null
      title: string | null
      first_user_message: string | null
      preview: string | null
      cwd: string | null
      tokens_used: number | null
      created_at: number | null
      created_at_ms: number | null
      updated_at: number | null
      updated_at_ms: number | null
      recency_at_ms: number | null
    }>

    const now = new Date()
    const threads: NativeAgentThread[] = threadRows.map((row, index) => {
      const cwdPath = normalizeDirPath(row.cwd) || null
      const matched = cwdPath ? matchLongestRoot(cwdPath, projects) : null
      const isScratch = !matched && isStandaloneScratchPath(cwdPath)
      const createdMs =
        Number(row.created_at_ms) > 0
          ? Number(row.created_at_ms)
          : Number(row.created_at) > 0
            ? Number(row.created_at) * 1000
            : Date.now()
      const updatedMs =
        Number(row.recency_at_ms) > 0
          ? Number(row.recency_at_ms)
          : Number(row.updated_at_ms) > 0
            ? Number(row.updated_at_ms)
            : Number(row.updated_at) > 0
              ? Number(row.updated_at) * 1000
              : createdMs
      const totalTokens =
        Number.isSafeInteger(Number(row.tokens_used)) &&
        Number(row.tokens_used) > 0
          ? Number(row.tokens_used)
          : null

      return {
        platform: 'codex',
        sessionId: String(row.id),
        title: cleanTitle(
          row.name || row.title || row.first_user_message || row.preview,
          'Codex 会话'
        ),
        summary: cleanSummary(row.preview || row.first_user_message),
        cwdPath,
        projectPath: matched && !isScratch ? matched.rootPath : null,
        projectName: matched && !isScratch ? matched.name : null,
        status: 'COMPLETED',
        startedAt: validDate(createdMs, now),
        updatedAt: validDate(updatedMs, now),
        turnCount: 1,
        inputTokens: null,
        outputTokens: null,
        cachedTokens: null,
        totalTokens,
        nativeOrder: index,
      }
    })

    return { projects, threads }
  } catch {
    return EMPTY_STATE()
  } finally {
    try {
      db?.close()
    } catch {
      // ignore close errors
    }
  }
}

type DshProjcacheRecord = {
  record?: {
    identity?: {
      createdAt?: number
      cwd?: string
    }
    rows?: {
      title?: { val?: string | null }
      titleSnapshot?: { val?: { title?: string | null } | null }
      titleInput?: { val?: { first?: { text?: string | null } | null } | null }
      sessionListMetadata?: {
        val?: { blank?: boolean; lastPromptAt?: number | null } | null
      }
      turnBoundary?: {
        val?: {
          openTurnStartSeq?: number | null
          lastTurn?: number | null
        } | null
      }
      sessionStats?: { val?: { turns?: number | null } | null }
      tokenUsage?: {
        val?: {
          totals?: {
            uncachedInputTokens?: number
            outputTokens?: number
            cacheReadTokens?: number
          } | null
        } | null
      }
      subagent?: { val?: unknown }
      agentTeam?: { val?: { isTeammate?: boolean } | null }
    }
  }
}

const parseDshProjcacheFile = (
  filePath: string,
  rawSessionId: string,
  fallbackProject: { rootPath: string; name: string } | null
): { thread: NativeAgentThread; skip: boolean } | null => {
  try {
    const stat = statSync(filePath)
    const parsed = JSON.parse(
      readFileSync(filePath, 'utf8')
    ) as DshProjcacheRecord
    const identity = parsed.record?.identity
    const rows = parsed.record?.rows
    if (rows?.sessionListMetadata?.val?.blank === true) {
      return { skip: true } as { thread: NativeAgentThread; skip: true }
    }
    if (!fallbackProject) {
      if (rows?.subagent?.val) {
        return { skip: true } as { thread: NativeAgentThread; skip: true }
      }
      if (rows?.agentTeam?.val?.isTeammate) {
        return { skip: true } as { thread: NativeAgentThread; skip: true }
      }
    }

    const firstPromptLine = String(rows?.titleInput?.val?.first?.text || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean)
    const titleSource =
      rows?.title?.val ||
      rows?.titleSnapshot?.val?.title ||
      firstPromptLine ||
      ''
    const updatedMs =
      Number(rows?.sessionListMetadata?.val?.lastPromptAt) ||
      Number(identity?.createdAt) ||
      stat.mtimeMs ||
      Date.now()
    const createdMs = Number(identity?.createdAt) || updatedMs
    const isRunning =
      rows?.turnBoundary?.val?.openTurnStartSeq != null &&
      Date.now() - updatedMs < ACTIVE_WINDOW_MS
    const totals = rows?.tokenUsage?.val?.totals
    const inputTokens = safeToken(totals?.uncachedInputTokens)
    const outputTokens = safeToken(totals?.outputTokens)
    const cachedTokens = safeToken(totals?.cacheReadTokens)
    const totalTokens =
      inputTokens !== null || outputTokens !== null || cachedTokens !== null
        ? (inputTokens ?? 0) + (outputTokens ?? 0) + (cachedTokens ?? 0)
        : null
    const rawTurns =
      Number(rows?.turnBoundary?.val?.lastTurn) ||
      Number(rows?.sessionStats?.val?.turns) ||
      1
    const cwdPath =
      normalizeDirPath(identity?.cwd) || fallbackProject?.rootPath || null
    const now = new Date()

    return {
      skip: false,
      thread: {
        platform: 'deepseek-harness',
        sessionId: stripDshPrefix(rawSessionId),
        title: cleanTitle(titleSource, 'DSH 会话'),
        summary: cleanSummary(firstPromptLine || titleSource),
        cwdPath,
        projectPath: fallbackProject?.rootPath ?? null,
        projectName: fallbackProject?.name ?? null,
        status: isRunning ? 'RUNNING' : 'COMPLETED',
        startedAt: validDate(createdMs, now),
        updatedAt: validDate(updatedMs, now),
        turnCount: rawTurns > 0 ? rawTurns : 1,
        inputTokens,
        outputTokens,
        cachedTokens,
        totalTokens,
        nativeOrder: 0,
      },
    }
  } catch {
    return null
  }
}

export const loadDshNativeState = (options?: {
  dshHome?: string
}): NativeAgentWorkspaceState => {
  if (
    process.env.NODE_ENV === 'test' &&
    !options?.dshHome &&
    !process.env.DSH_HOME
  ) {
    return EMPTY_STATE()
  }

  const dshHome =
    options?.dshHome || process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const workspacePath = path.join(dshHome, 'storages', 'workspace.json')
  const projcacheDir = path.join(
    dshHome,
    'storages',
    'session_projcache',
    'sessions'
  )

  if (!existsSync(workspacePath)) return EMPTY_STATE()

  try {
    const raw = JSON.parse(readFileSync(workspacePath, 'utf8')) as {
      global?: {
        workspaceIds?: string[]
        archivedSessionIds?: string[]
      }
      tables?: {
        workspaces?: Record<
          string,
          {
            title?: string
            defaultEnvironmentId?: string
            sessionIds?: string[]
          }
        >
        environments?: Record<
          string,
          {
            resources?: Array<{ kind?: string; path?: string }>
          }
        >
      }
    }

    const workspacesMap = raw.tables?.workspaces || {}
    const environmentsMap = raw.tables?.environments || {}
    const archivedSet = new Set<string>()
    for (const id of raw.global?.archivedSessionIds || []) {
      if (typeof id !== 'string' || !id.trim()) continue
      archivedSet.add(id.trim())
      archivedSet.add(stripDshPrefix(id.trim()))
    }

    const orderedIds: string[] = []
    const seenWs = new Set<string>()
    for (const id of raw.global?.workspaceIds || []) {
      if (workspacesMap[id] && !seenWs.has(id)) {
        seenWs.add(id)
        orderedIds.push(id)
      }
    }
    for (const id of Object.keys(workspacesMap)) {
      if (!seenWs.has(id)) {
        seenWs.add(id)
        orderedIds.push(id)
      }
    }

    const projects: NativeAgentProject[] = []
    const threads: NativeAgentThread[] = []
    const seenSessions = new Set<string>()

    const resolveCacheFile = (rawSessionId: string): string | null => {
      const bare = stripDshPrefix(rawSessionId)
      const candidates = [
        path.join(projcacheDir, `${rawSessionId}.json`),
        path.join(projcacheDir, `session-${bare}.json`),
        path.join(projcacheDir, `${bare}.json`),
      ]
      for (const candidate of candidates) {
        if (existsSync(candidate)) return candidate
      }
      return null
    }

    for (let idx = 0; idx < orderedIds.length; idx += 1) {
      const wsId = orderedIds[idx]
      const ws = workspacesMap[wsId]
      const env = ws?.defaultEnvironmentId
        ? environmentsMap[ws.defaultEnvironmentId]
        : undefined
      const dirResource = env?.resources?.find((r) => r.kind === 'dir')?.path
      const rootPath = normalizeDirPath(dirResource)
      if (!rootPath) continue
      const name = String(ws?.title || '').trim() || path.basename(rootPath)
      projects.push({
        platform: 'deepseek-harness',
        name,
        rootPath,
        position: idx,
      })

      let wsThreadOrder = 0
      for (const rawSessionId of ws?.sessionIds || []) {
        if (typeof rawSessionId !== 'string' || !rawSessionId.trim()) continue
        const trimmedId = rawSessionId.trim()
        const bareId = stripDshPrefix(trimmedId)
        if (archivedSet.has(trimmedId) || archivedSet.has(bareId)) continue
        if (seenSessions.has(bareId)) continue
        seenSessions.add(bareId)

        const cacheFile = resolveCacheFile(trimmedId)
        if (!cacheFile) continue
        const parsed = parseDshProjcacheFile(cacheFile, trimmedId, {
          rootPath,
          name,
        })
        if (!parsed || parsed.skip) continue
        parsed.thread.nativeOrder = wsThreadOrder
        wsThreadOrder += 1
        threads.push(parsed.thread)
      }
    }

    // Standalone DSH sessions (top-level `session-*.json` not attached to any workspace)
    const standaloneThreads: NativeAgentThread[] = []
    if (existsSync(projcacheDir)) {
      let fileNames: string[] = []
      try {
        fileNames = readdirSync(projcacheDir)
      } catch {
        fileNames = []
      }
      for (const fileName of fileNames) {
        const match = fileName.match(/^(session-[0-9a-f-]+)\.json$/i)
        if (!match) continue
        const rawSessionId = match[1]
        const bareId = stripDshPrefix(rawSessionId)
        if (archivedSet.has(rawSessionId) || archivedSet.has(bareId)) continue
        if (seenSessions.has(bareId)) continue
        seenSessions.add(bareId)

        const cacheFile = path.join(projcacheDir, fileName)
        const parsed = parseDshProjcacheFile(cacheFile, rawSessionId, null)
        if (!parsed || parsed.skip) continue
        const matched = parsed.thread.cwdPath
          ? matchLongestRoot(parsed.thread.cwdPath, projects)
          : null
        if (matched && !isStandaloneScratchPath(parsed.thread.cwdPath)) {
          parsed.thread.projectPath = matched.rootPath
          parsed.thread.projectName = matched.name
        }
        standaloneThreads.push(parsed.thread)
      }
    }

    standaloneThreads.sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
    )
    standaloneThreads.forEach((thread, idx) => {
      thread.nativeOrder = threads.length + idx
    })
    threads.push(...standaloneThreads)
    return { projects, threads }
  } catch {
    return EMPTY_STATE()
  }
}

export const loadAntigravityNativeState = (options?: {
  summariesDbPath?: string
  agyHome?: string
}): NativeAgentWorkspaceState => {
  if (
    process.env.NODE_ENV === 'test' &&
    !options?.summariesDbPath &&
    !process.env.ANTIGRAVITY_SUMMARIES_DB
  ) {
    return EMPTY_STATE()
  }

  const agyHome =
    options?.agyHome || path.join(os.homedir(), '.gemini', 'antigravity')
  const dbPath =
    options?.summariesDbPath ||
    process.env.ANTIGRAVITY_SUMMARIES_DB ||
    path.join(agyHome, 'conversation_summaries.db')
  if (!existsSync(dbPath)) return EMPTY_STATE()

  let db: Database.Database | null = null
  try {
    db = new Database(dbPath, { readonly: true, fileMustExist: true })
    const rows = db
      .prepare(
        `SELECT conversation_id, title, preview, step_count,
                last_modified_time, last_user_input_time,
                workspace_uris, status, project_id
         FROM conversation_summaries
         WHERE non_top_level = 0
           AND killed = 0
         ORDER BY last_modified_time DESC
         LIMIT 300`
      )
      .all() as Array<{
      conversation_id: string
      title: string | null
      preview: string | null
      step_count: number | null
      last_modified_time: string | null
      last_user_input_time: string | null
      workspace_uris: string | null
      status: string | null
      project_id: string | null
    }>

    const projectsByKey = new Map<string, NativeAgentProject>()
    const threads: NativeAgentThread[] = []
    const now = new Date()

    for (const row of rows) {
      let projectPath: string | null = null
      let projectName: string | null = null

      if (row.project_id !== 'outside-of-project' && row.workspace_uris) {
        try {
          const uris = JSON.parse(row.workspace_uris) as unknown
          if (Array.isArray(uris)) {
            for (const uri of uris) {
              if (typeof uri !== 'string') continue
              const normalized = normalizeDirPath(uri)
              if (normalized && !isStandaloneScratchPath(normalized)) {
                projectPath = normalized
                projectName = path.basename(normalized)
                break
              }
            }
          }
        } catch {
          // ignore invalid workspace_uris JSON
        }
      }

      if (projectPath && projectName) {
        const key = projectPath.toLowerCase()
        if (!projectsByKey.has(key)) {
          projectsByKey.set(key, {
            platform: 'antigravity',
            name: projectName,
            rootPath: projectPath,
            position: projectsByKey.size,
          })
        }
      }

      const statusRaw = String(row.status || '')
      const isRunning =
        statusRaw === 'CASCADE_RUN_STATUS_RUNNING' ||
        statusRaw === 'CASCADE_RUN_STATUS_BUSY' ||
        statusRaw === 'CASCADE_RUN_STATUS_CANCELING'
      const updatedAt = validDate(row.last_modified_time, now)
      const startedAt = validDate(row.last_user_input_time, updatedAt)

      threads.push({
        platform: 'antigravity',
        sessionId: String(row.conversation_id),
        title: cleanTitle(row.title || row.preview, 'AGY 对话'),
        summary: cleanSummary(row.preview || row.title),
        cwdPath: projectPath,
        projectPath,
        projectName,
        status: isRunning ? 'RUNNING' : 'COMPLETED',
        startedAt,
        updatedAt,
        turnCount:
          Number.isFinite(Number(row.step_count)) && Number(row.step_count) > 0
            ? Number(row.step_count)
            : 1,
        inputTokens: null,
        outputTokens: null,
        cachedTokens: null,
        totalTokens: null,
        nativeOrder: threads.length,
      })
    }

    return {
      projects: [...projectsByKey.values()],
      threads,
    }
  } catch {
    return EMPTY_STATE()
  } finally {
    try {
      db?.close()
    } catch {
      // ignore close errors
    }
  }
}

export const loadAllNativeAgentStates = (): {
  codex: NativeAgentWorkspaceState
  dsh: NativeAgentWorkspaceState
  antigravity: NativeAgentWorkspaceState
} => {
  let codex = EMPTY_STATE()
  let dsh = EMPTY_STATE()
  let antigravity = EMPTY_STATE()

  try {
    codex = loadCodexNativeState()
  } catch {
    codex = EMPTY_STATE()
  }
  try {
    dsh = loadDshNativeState()
  } catch {
    dsh = EMPTY_STATE()
  }
  try {
    antigravity = loadAntigravityNativeState()
  } catch {
    antigravity = EMPTY_STATE()
  }

  return { codex, dsh, antigravity }
}

export const findNativeAgentSession = (
  platform: LocalAgentPlatform,
  sessionId: string
): NativeAgentThread | null => {
  const targetId =
    platform === 'deepseek-harness'
      ? stripDshPrefix(sessionId.trim())
      : sessionId.trim()
  if (!targetId) return null

  const state =
    platform === 'codex'
      ? loadCodexNativeState()
      : platform === 'deepseek-harness'
        ? loadDshNativeState()
        : loadAntigravityNativeState()

  return (
    state.threads.find((thread) => {
      const candidate =
        platform === 'deepseek-harness'
          ? stripDshPrefix(thread.sessionId)
          : thread.sessionId
      return candidate === targetId
    }) ?? null
  )
}

export type ResolvedLocalAgentProject = {
  projectId: string
  projectKey: string
  projectName: string
  rootPath: string | null
  platforms: LocalAgentPlatform[]
}

export const slugifyLocalProject = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'workspace'

export const collectDiscoveredLocalProjects = (
  registeredRepoPaths: string[] = [],
  nativeStates = loadAllNativeAgentStates()
): ResolvedLocalAgentProject[] => {
  const normalizedRegistered = registeredRepoPaths
    .map((repoPath) => normalizeDirPath(repoPath))
    .filter(Boolean)

  const isRegisteredPath = (dirPath: string | null | undefined): boolean => {
    const normalized = normalizeDirPath(dirPath)
    if (!normalized) return false
    return normalizedRegistered.some(
      (root) =>
        normalized === root || normalized.startsWith(`${root}${path.sep}`)
    )
  }

  const buckets = new Map<
    string,
    {
      projectId: string
      projectKey: string
      projectName: string
      rootPath: string | null
      platforms: Set<LocalAgentPlatform>
    }
  >()
  const keyById = new Map<string, string>()

  const registerBucket = (opts: {
    projectKey: string
    projectName: string
    rootPath?: string | null
    platform: LocalAgentPlatform
  }) => {
    const normalizedRoot = normalizeDirPath(opts.rootPath)
    if (normalizedRoot && isRegisteredPath(normalizedRoot)) return
    const idBase = `local:${slugifyLocalProject(opts.projectKey)}`
    const mapKey = normalizedRoot
      ? `path:${normalizedRoot.toLowerCase()}`
      : keyById.get(idBase) || idBase
    let bucket = buckets.get(mapKey)
    if (!bucket) {
      let uniqueId = idBase
      if (keyById.has(uniqueId) && keyById.get(uniqueId) !== mapKey) {
        let suffix = 2
        while (keyById.has(`${idBase}-${suffix}`)) suffix += 1
        uniqueId = `${idBase}-${suffix}`
      }
      bucket = {
        projectId: uniqueId,
        projectKey: opts.projectKey,
        projectName: opts.projectName,
        rootPath: normalizedRoot || null,
        platforms: new Set<LocalAgentPlatform>(),
      }
      buckets.set(mapKey, bucket)
      keyById.set(uniqueId, mapKey)
    }
    bucket.platforms.add(opts.platform)
  }

  const allProjects = [
    ...nativeStates.codex.projects,
    ...nativeStates.dsh.projects,
    ...nativeStates.antigravity.projects,
  ]
  const allThreads = [
    ...nativeStates.codex.threads,
    ...nativeStates.dsh.threads,
    ...nativeStates.antigravity.threads,
  ]

  for (const np of allProjects) {
    const baseKey = path.basename(np.rootPath) || np.name
    registerBucket({
      projectKey: baseKey,
      projectName: np.name || baseKey,
      rootPath: np.rootPath,
      platform: np.platform,
    })
  }

  for (const nt of allThreads) {
    if (!nt.projectPath) continue
    const baseKey =
      path.basename(nt.projectPath) || nt.projectName || 'workspace'
    registerBucket({
      projectKey: baseKey,
      projectName: nt.projectName || baseKey,
      rootPath: nt.projectPath,
      platform: nt.platform,
    })
  }

  return [...buckets.values()].map((entry) => ({
    projectId: entry.projectId,
    projectKey: entry.projectKey,
    projectName: entry.projectName,
    rootPath: entry.rootPath,
    platforms: [...entry.platforms],
  }))
}

export const findNativeLocalProjectById = (
  localProjectId: string,
  registeredRepoPaths: string[] = [],
  nativeStates?: ReturnType<typeof loadAllNativeAgentStates>
): ResolvedLocalAgentProject | null => {
  const targetId = String(localProjectId || '').trim()
  if (!targetId.startsWith('local:')) return null

  const filtered = collectDiscoveredLocalProjects(
    registeredRepoPaths,
    nativeStates
  )
  const directHit = filtered.find((entry) => entry.projectId === targetId)
  if (directHit) return directHit

  if (registeredRepoPaths.length > 0) {
    const unfiltered = collectDiscoveredLocalProjects([], nativeStates)
    return unfiltered.find((entry) => entry.projectId === targetId) ?? null
  }

  return null
}
