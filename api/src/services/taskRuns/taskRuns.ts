import path from 'node:path'

import type { Prisma } from 'api/db/generated/prisma/client.mts'
import type {
  AppendTaskEventInput,
  CreateTaskRunInput,
  TaskRunFilter,
} from 'types/graphql'

import { UserInputError } from '@cedarjs/graphql-server'

import { hasAntigravityCliConversation } from 'src/lib/antigravitySessions'
import {
  isVaultPath,
  readVaultOrRepoText,
  resolveVaultFile,
} from 'src/lib/artifactVault'
import { db, lockTaskRun, storageProvider } from 'src/lib/db'
import {
  buildLocalProjectIdentity,
  syncDeepSeekSessions,
} from 'src/lib/deepseekSessionSync'
import {
  findNativeAgentSession,
  formatSyntheticSessionRunId,
  loadAllNativeAgentStates,
  normalizeDirPath,
  parseSyntheticSessionRunId,
} from 'src/lib/localAgentState'
import { listLocalKnowledgeNotes } from 'src/lib/localKnowledge'
import { readTeamAgent, resolveRepoRoot } from 'src/lib/roleEvaluationDispatch'
import { sessionIdFromLog } from 'src/lib/roleEvaluationSessions'
import { publishTaskRun, type TaskRuntimePubSub } from 'src/lib/runtimeEvents'
import {
  parseSessionReference,
  readSessionTurnTrace,
} from 'src/lib/sessionTrace'
import {
  isTerminalStatus,
  normalizeCreateTaskRunInput,
  normalizeTaskEventInput,
  TaskRuntimeValidationError,
  type TaskRunStageValue,
  type TaskRunStatusValue,
} from 'src/lib/taskState'
import { mergeRunDiffStats, type RunDiffStat } from 'src/lib/taskWorkspace'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100

type ServiceContext = {
  context?: {
    pubSub?: TaskRuntimePubSub
  }
}

type TaskRunCursor = {
  startedAt: string
  id: string
}

const TASK_RUN_STATUSES: TaskRunStatusValue[] = [
  'QUEUED',
  'RUNNING',
  'WAITING_CONFIRMATION',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]

const THREAD_STATUS_PRIORITY: Record<string, number> = {
  RUNNING: 0,
  WAITING_CONFIRMATION: 1,
  QUEUED: 2,
  FAILED: 3,
  COMPLETED: 4,
  CANCELLED: 5,
}

type ThreadSummaryRow = {
  id: string
  taskId: string | null
  platform: string
  externalReference: string | null
  status: string
  projectKey: string | null
  projectName: string | null
  task?: { projectId: string | null } | null
  startedAt: Date
  updatedAt: Date
  inputTokens: number | null
  outputTokens: number | null
}

type FacetEntry = {
  key: string
  label?: string
  count: number
  runningCount: number
}

const bareSessionKey = (platform: string, rawSessionId: string) => {
  const base =
    platform === 'deepseek-harness'
      ? rawSessionId.replace(/^session-/, '')
      : rawSessionId
  return `${platform}:${base}`
}

const extractContinuedFromSessionId = (
  dispatchContext: unknown
): string | null => {
  if (
    !dispatchContext ||
    typeof dispatchContext !== 'object' ||
    Array.isArray(dispatchContext)
  ) {
    return null
  }
  const value = (dispatchContext as Record<string, unknown>)
    .continuedFromSessionId
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

const sortFacetEntries = (entries: FacetEntry[]) =>
  entries.sort((left, right) => {
    const diff = right.count - left.count
    if (diff !== 0) return diff
    return (left.label || left.key).localeCompare(
      right.label || right.key,
      'zh-CN'
    )
  })

const computeFacetCounts = (
  items: Array<{
    platform: string
    canonicalProjectKey: string | null
    canonicalProjectLabel?: string | null
    status: string
  }>,
  selectedPlatform?: string,
  selectedProjectKey?: string | null,
  extraProjects: Array<{
    key: string
    label: string
    platforms: Set<string>
  }> = []
): { platformCounts: FacetEntry[]; projectCounts: FacetEntry[] } => {
  const platformMap = new Map<string, FacetEntry>()
  const projectMap = new Map<string, FacetEntry>()

  for (const item of items) {
    const isRunning = item.status === 'RUNNING'
    if (
      !selectedProjectKey ||
      item.canonicalProjectKey === selectedProjectKey
    ) {
      const existing = platformMap.get(item.platform)
      if (existing) {
        existing.count += 1
        if (isRunning) existing.runningCount += 1
      } else {
        platformMap.set(item.platform, {
          key: item.platform,
          count: 1,
          runningCount: isRunning ? 1 : 0,
        })
      }
    }

    if (
      item.canonicalProjectKey &&
      (!selectedPlatform || item.platform === selectedPlatform)
    ) {
      const existing = projectMap.get(item.canonicalProjectKey)
      if (existing) {
        existing.count += 1
        if (isRunning) existing.runningCount += 1
        if (!existing.label && item.canonicalProjectLabel) {
          existing.label = item.canonicalProjectLabel
        }
      } else {
        projectMap.set(item.canonicalProjectKey, {
          key: item.canonicalProjectKey,
          label: item.canonicalProjectLabel || undefined,
          count: 1,
          runningCount: isRunning ? 1 : 0,
        })
      }
    }
  }

  for (const extra of extraProjects) {
    if (selectedPlatform && !extra.platforms.has(selectedPlatform)) continue
    if (!projectMap.has(extra.key)) {
      projectMap.set(extra.key, {
        key: extra.key,
        label: extra.label,
        count: 0,
        runningCount: 0,
      })
    } else {
      const entry = projectMap.get(extra.key)!
      if (!entry.label && extra.label) entry.label = extra.label
    }
  }

  return {
    platformCounts: sortFacetEntries([...platformMap.values()]),
    projectCounts: sortFacetEntries([...projectMap.values()]),
  }
}

const loadNativeProjectMaps = (
  workspaceProjects: Array<{
    id: string
    key: string
    name: string
    repoPath?: string | null
  }>
) => {
  const nativeProjectBySession = new Map<
    string,
    { key: string; label: string }
  >()
  const catalogMap = new Map<
    string,
    { key: string; label: string; platforms: Set<string>; threadCount: number }
  >()

  const normalizedManaged = workspaceProjects
    .map((proj) => ({
      ...proj,
      normalizedRoot: normalizeDirPath(proj.repoPath || ''),
    }))
    .filter((proj) => Boolean(proj.normalizedRoot))

  const matchManagedByPath = (dirPath?: string | null) => {
    const normalized = normalizeDirPath(dirPath || '')
    if (!normalized) return null
    let best: { key: string; label: string; len: number } | null = null
    for (const proj of normalizedManaged) {
      if (
        normalized === proj.normalizedRoot ||
        normalized.startsWith(`${proj.normalizedRoot}${path.sep}`)
      ) {
        if (!best || proj.normalizedRoot.length > best.len) {
          best = {
            key: proj.key,
            label: proj.name || proj.key,
            len: proj.normalizedRoot.length,
          }
        }
      }
    }
    return best ? { key: best.key, label: best.label } : null
  }

  try {
    const nativeStates = loadAllNativeAgentStates()
    const allThreads = [
      ...nativeStates.codex.threads,
      ...nativeStates.dsh.threads,
      ...nativeStates.antigravity.threads,
    ]
    for (const nt of allThreads) {
      const managed = matchManagedByPath(nt.projectPath)
      const resolved = managed
        ? managed
        : (() => {
            const local = buildLocalProjectIdentity(
              nt.projectPath,
              nt.projectName
            )
            return local
              ? { key: local.projectKey, label: local.projectName }
              : null
          })()
      if (!resolved) continue
      nativeProjectBySession.set(
        bareSessionKey(nt.platform, nt.sessionId),
        resolved
      )
      const existing = catalogMap.get(resolved.key)
      if (existing) {
        existing.platforms.add(nt.platform)
        existing.threadCount += 1
      } else {
        catalogMap.set(resolved.key, {
          key: resolved.key,
          label: resolved.label,
          platforms: new Set([nt.platform]),
          threadCount: 1,
        })
      }
    }
  } catch {
    // 原生状态不可读时静默回退，仅依赖数据库字段
  }

  const extraProjects = [...catalogMap.values()]
    .filter((entry) => entry.threadCount > 0)
    .map(({ key, label, platforms }) => ({ key, label, platforms }))

  return { nativeProjectBySession, catalogMap, extraProjects }
}

const extractServerThreadKey = (row: {
  id: string
  taskId?: string | null
  platform: string
  externalReference?: string | null
}) => {
  if (row.taskId) return `task:${row.taskId}`
  const reference = row.externalReference?.trim()
  if (reference) {
    const imported = reference.match(/^((?:codex|dsh|agy)-task:[^:]+)(?::|$)/)
    if (imported) return imported[1]
    const teamTask = reference.match(/^task:[^:]+:(.+)$/)
    if (teamTask?.[1]) return `session:${row.platform}:${teamTask[1]}`
  }
  return `run:${row.id}`
}

const compareThreadRepresentatives = (
  left: ThreadSummaryRow,
  right: ThreadSummaryRow
) => {
  const priority =
    (THREAD_STATUS_PRIORITY[left.status] ?? 99) -
    (THREAD_STATUS_PRIORITY[right.status] ?? 99)
  if (priority !== 0) return priority
  const updatedDiff = right.updatedAt.getTime() - left.updatedAt.getTime()
  if (updatedDiff !== 0) return updatedDiff
  return right.id.localeCompare(left.id)
}

const encodeCursor = (cursor: TaskRunCursor) =>
  Buffer.from(JSON.stringify(cursor)).toString('base64url')

const decodeCursor = (cursor: string): TaskRunCursor => {
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8')
    ) as Partial<TaskRunCursor>
    if (
      !parsed.startedAt ||
      !parsed.id ||
      Number.isNaN(Date.parse(parsed.startedAt))
    ) {
      throw new Error('invalid cursor')
    }
    return { startedAt: parsed.startedAt, id: parsed.id }
  } catch {
    throw new UserInputError('Invalid task run cursor')
  }
}

const normalizeFilterText = (value?: string | null) => {
  const normalized = value?.trim()
  return normalized || undefined
}

const containsText = (value: string) =>
  storageProvider === 'postgresql'
    ? { contains: value, mode: 'insensitive' as const }
    : { contains: value }

const isUniqueConstraintError = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 'P2002'

const asUserInput = <T>(operation: () => T) => {
  try {
    return operation()
  } catch (error) {
    if (error instanceof TaskRuntimeValidationError) {
      throw new UserInputError(error.message)
    }
    throw error
  }
}

export const taskRuns = async (
  {
    filter,
    after,
    first = DEFAULT_PAGE_SIZE,
    skip = 0,
    groupByThread = false,
  }: {
    filter?: (TaskRunFilter & { projectKey?: string | null }) | null
    after?: string | null
    first?: number | null
    skip?: number | null
    groupByThread?: boolean | null
  },
  { context }: ServiceContext = {}
) => {
  await syncDeepSeekSessions({ pubSub: context?.pubSub })
  const pageSize = Math.min(
    Math.max(first ?? DEFAULT_PAGE_SIZE, 1),
    MAX_PAGE_SIZE
  )
  const cursor = after ? decodeCursor(after) : undefined
  const platform = normalizeFilterText(filter?.platform)
  const primaryAgent = normalizeFilterText(filter?.primaryAgent)
  const projectKey = normalizeFilterText(filter?.projectKey)
  const search = normalizeFilterText(filter?.search)
  const statuses = filter?.statuses?.length
    ? (filter.statuses as TaskRunStatusValue[])
    : undefined

  const workspaceProjects =
    (await db.workspaceProject?.findMany?.({
      select: { id: true, key: true, name: true, repoPath: true },
    })) ?? []
  const projectByKey = new Map<string, { key: string; name: string }>()
  const projectById = new Map<string, { key: string; name: string }>()
  const projectByName = new Map<string, { key: string; name: string }>()
  for (const proj of workspaceProjects) {
    const entry = { key: proj.key, name: proj.name || proj.key }
    projectByKey.set(proj.key, entry)
    projectById.set(proj.id, entry)
    if (proj.name) projectByName.set(proj.name, entry)
  }

  const { nativeProjectBySession, catalogMap, extraProjects } =
    loadNativeProjectMaps(workspaceProjects)

  const resolveRowProject = (row: {
    platform?: string | null
    externalReference?: string | null
    projectKey?: string | null
    projectName?: string | null
    task?: { projectId?: string | null } | null
  }): { key: string; label: string } | null => {
    const rawKey = row.projectKey?.trim()
    if (rawKey && projectByKey.has(rawKey)) {
      const proj = projectByKey.get(rawKey)!
      return { key: proj.key, label: proj.name }
    }
    const rawName = row.projectName?.trim()
    if (rawName && projectByName.has(rawName)) {
      const proj = projectByName.get(rawName)!
      return { key: proj.key, label: proj.name }
    }
    const taskProjectId = row.task?.projectId?.trim()
    if (taskProjectId && projectById.has(taskProjectId)) {
      const proj = projectById.get(taskProjectId)!
      return { key: proj.key, label: proj.name }
    }
    if (rawKey) {
      return {
        key: rawKey,
        label:
          rawName ||
          catalogMap.get(rawKey)?.label ||
          rawKey.replace(/^local:/, ''),
      }
    }
    if (rawName) {
      const local = buildLocalProjectIdentity(null, rawName)
      if (local) return { key: local.projectKey, label: local.projectName }
    }
    if (row.platform && row.externalReference) {
      const ref = parseSessionReference(row.externalReference)
      if (ref.sessionId) {
        const hit = nativeProjectBySession.get(
          bareSessionKey(row.platform, ref.sessionId)
        )
        if (hit) return hit
      }
    }
    return null
  }

  const matchedProject = projectKey
    ? workspaceProjects.find(
        (proj) => proj.key === projectKey || proj.id === projectKey
      )
    : undefined
  const targetProjectKey = matchedProject?.key ?? projectKey ?? null

  let projectWhere: Prisma.TaskRunWhereInput | undefined
  if (projectKey) {
    if (matchedProject) {
      projectWhere = {
        OR: [
          { projectKey: matchedProject.key },
          ...(matchedProject.name
            ? [{ projectName: matchedProject.name }]
            : []),
          { task: { projectId: matchedProject.id } },
        ],
      }
    } else {
      const localLabel =
        catalogMap.get(projectKey)?.label ||
        (projectKey.startsWith('local:') ? projectKey.slice(6) : projectKey)
      const refOrConditions: Prisma.TaskRunWhereInput[] = [
        { projectKey },
        ...(localLabel ? [{ projectName: localLabel }] : []),
      ]
      for (const [sessionKey, proj] of nativeProjectBySession.entries()) {
        if (proj.key !== projectKey) continue
        const sepIdx = sessionKey.indexOf(':')
        if (sepIdx <= 0) continue
        const sessPlatform = sessionKey.slice(0, sepIdx)
        const sessId = sessionKey.slice(sepIdx + 1)
        const prefixes =
          sessPlatform === 'codex'
            ? ['codex-task:', 'codex-thread:']
            : sessPlatform === 'antigravity'
              ? ['agy-task:']
              : ['dsh-task:', 'dsh-session:']
        for (const p of prefixes) {
          refOrConditions.push({
            platform: sessPlatform,
            externalReference: `${p}${sessId}`,
          })
          refOrConditions.push({
            platform: sessPlatform,
            externalReference: { startsWith: `${p}${sessId}:` },
          })
        }
      }
      projectWhere = { OR: refOrConditions }
    }
  }

  const searchWhere: Prisma.TaskRunWhereInput = search
    ? {
        OR: [
          { title: containsText(search) },
          { summary: containsText(search) },
          { primaryAgent: containsText(search) },
          { platform: containsText(search) },
        ],
      }
    : {}

  // baseWhere 用于交叉分面计数（含 primaryAgent + search，不含 platform / projectKey / statuses）。
  const baseWhere: Prisma.TaskRunWhereInput = {
    ...(primaryAgent ? { primaryAgent } : {}),
    ...(search ? { AND: [searchWhere] } : {}),
  }

  const facetConditions: Prisma.TaskRunWhereInput[] = []
  if (projectWhere) facetConditions.push(projectWhere)
  if (search) facetConditions.push(searchWhere)

  // statusCounts 的统计口径：与 search/platform/primaryAgent/projectKey 一致，但不按
  // statuses 过滤，这样切换状态时 chips 上的数字始终是「全局」计数。
  const facetWhere: Prisma.TaskRunWhereInput = {
    ...(platform ? { platform } : {}),
    ...(primaryAgent ? { primaryAgent } : {}),
    ...(facetConditions.length ? { AND: facetConditions } : {}),
  }

  // totalCount 的口径：全部过滤条件（含 statuses 与 search）。
  const filteredWhere: Prisma.TaskRunWhereInput = {
    ...facetWhere,
    ...(statuses ? { status: { in: statuses } } : {}),
  }

  // 游标条件独占一个 OR，和 search 的 OR 通过 AND 组合，避免互相覆盖。
  const cursorWhere: Prisma.TaskRunWhereInput | undefined = cursor
    ? {
        OR: [
          { startedAt: { lt: new Date(cursor.startedAt) } },
          { startedAt: new Date(cursor.startedAt), id: { lt: cursor.id } },
        ],
      }
    : undefined

  const where: Prisma.TaskRunWhereInput = cursorWhere
    ? { AND: [filteredWhere, cursorWhere] }
    : filteredWhere
  // after 与 skip 同时传时，以 after 为准。
  const offset = cursor ? 0 : Math.max(skip ?? 0, 0)

  if (groupByThread) {
    const lightweightRows = (await db.taskRun.findMany({
      where: baseWhere,
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        taskId: true,
        platform: true,
        externalReference: true,
        status: true,
        projectKey: true,
        projectName: true,
        task: { select: { projectId: true } },
        startedAt: true,
        updatedAt: true,
        inputTokens: true,
        outputTokens: true,
      },
    })) as ThreadSummaryRow[]

    type ServerThreadGroup = {
      key: string
      representative: ThreadSummaryRow
      latestStartedAt: Date
      turnCount: number
      totalTokens: number
      firstResolvedProject: { key: string; label: string } | null
    }

    const threadMap = new Map<string, ServerThreadGroup>()
    for (const row of lightweightRows) {
      const key = extractServerThreadKey(row)
      const tokens =
        (typeof row.inputTokens === 'number' ? row.inputTokens : 0) +
        (typeof row.outputTokens === 'number' ? row.outputTokens : 0)
      const rowProject = resolveRowProject(row)
      const existing = threadMap.get(key)
      if (!existing) {
        threadMap.set(key, {
          key,
          representative: row,
          latestStartedAt: row.startedAt,
          turnCount: 1,
          totalTokens: tokens,
          firstResolvedProject: rowProject,
        })
      } else {
        existing.turnCount += 1
        existing.totalTokens += tokens
        if (!existing.firstResolvedProject && rowProject) {
          existing.firstResolvedProject = rowProject
        }
        if (row.startedAt.getTime() > existing.latestStartedAt.getTime()) {
          existing.latestStartedAt = row.startedAt
        }
        if (compareThreadRepresentatives(row, existing.representative) < 0) {
          existing.representative = row
        }
      }
    }

    const allThreads = [...threadMap.values()]
      .map((thread) => {
        const resolved =
          resolveRowProject(thread.representative) ??
          thread.firstResolvedProject
        return {
          ...thread,
          platform: thread.representative.platform,
          canonicalProjectKey: resolved?.key ?? null,
          canonicalProjectLabel: resolved?.label ?? null,
          status: thread.representative.status,
        }
      })
      .sort((left, right) => {
        const timeDiff =
          right.latestStartedAt.getTime() - left.latestStartedAt.getTime()
        if (timeDiff !== 0) return timeDiff
        return right.representative.id.localeCompare(left.representative.id)
      })

    const { platformCounts, projectCounts } = computeFacetCounts(
      allThreads,
      platform,
      targetProjectKey,
      extraProjects
    )

    const facetThreads = allThreads.filter((thread) => {
      if (platform && thread.platform !== platform) return false
      if (targetProjectKey && thread.canonicalProjectKey !== targetProjectKey) {
        return false
      }
      return true
    })

    const statusCountLookup = new Map<string, number>()
    for (const thread of facetThreads) {
      const st = thread.representative.status
      statusCountLookup.set(st, (statusCountLookup.get(st) ?? 0) + 1)
    }

    const statusSet = statuses ? new Set<string>(statuses) : null
    const filteredThreads = statusSet
      ? facetThreads.filter((thread) =>
          statusSet.has(thread.representative.status)
        )
      : facetThreads

    const totalCount = filteredThreads.length

    const cursorTime = cursor ? Date.parse(cursor.startedAt) : null
    const cursorFiltered =
      cursor && cursorTime !== null
        ? filteredThreads.filter((thread) => {
            const t = thread.latestStartedAt.getTime()
            return (
              t < cursorTime ||
              (t === cursorTime && thread.representative.id < cursor.id)
            )
          })
        : filteredThreads

    const pageThreads = cursorFiltered.slice(offset, offset + pageSize)
    const hasNextPage = offset + pageSize < cursorFiltered.length
    const repIds = pageThreads.map((thread) => thread.representative.id)
    const fullRows = repIds.length
      ? await db.taskRun.findMany({ where: { id: { in: repIds } } })
      : []
    const fullById = new Map(fullRows.map((row) => [row.id, row]))

    const nodes = pageThreads
      .map((thread) => {
        const full = fullById.get(thread.representative.id)
        if (!full) return null
        return {
          ...full,
          projectKey: full.projectKey || thread.canonicalProjectKey || null,
          projectName: full.projectName || thread.canonicalProjectLabel || null,
          threadTurnCount: thread.turnCount,
          threadTotalTokens: thread.totalTokens,
        }
      })
      .filter((node): node is NonNullable<typeof node> => node !== null)
    const lastThread = pageThreads.at(-1)
    const lastNode = nodes.at(-1)

    return {
      edges: nodes.map((node, index) => ({
        cursor: encodeCursor({
          startedAt: (
            pageThreads[index]?.latestStartedAt ?? node.startedAt
          ).toISOString(),
          id: node.id,
        }),
        node,
      })),
      pageInfo: {
        hasNextPage,
        endCursor:
          lastNode && lastThread
            ? encodeCursor({
                startedAt: lastThread.latestStartedAt.toISOString(),
                id: lastNode.id,
              })
            : null,
      },
      totalCount,
      statusCounts: TASK_RUN_STATUSES.map((status) => ({
        status,
        count: statusCountLookup.get(status) ?? 0,
      })),
      platformCounts,
      projectCounts,
    }
  }

  const [rows, totalCount, statusGroups, facetRows] = await Promise.all([
    db.taskRun.findMany({
      where,
      // 稳定排序：startedAt 不会被会话同步刷新，offset 分页不会漂移。
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: pageSize + 1,
    }),
    db.taskRun.count({ where: filteredWhere }),
    db.taskRun.groupBy({
      by: ['status'],
      where: facetWhere,
      _count: { _all: true },
    }),
    db.taskRun.findMany({
      where: baseWhere,
      select: {
        platform: true,
        externalReference: true,
        status: true,
        projectKey: true,
        projectName: true,
        task: { select: { projectId: true } },
      },
    }),
  ])
  const { platformCounts, projectCounts } = computeFacetCounts(
    facetRows.map((row) => {
      const resolved = resolveRowProject(row)
      return {
        platform: row.platform,
        canonicalProjectKey: resolved?.key ?? null,
        canonicalProjectLabel: resolved?.label ?? null,
        status: row.status,
      }
    }),
    platform,
    targetProjectKey,
    extraProjects
  )
  const hasNextPage = rows.length > pageSize
  const nodes = (hasNextPage ? rows.slice(0, pageSize) : rows).map((node) => {
    if (node.projectName && node.projectKey) return node
    const resolved = resolveRowProject(node)
    if (!resolved) return node
    return {
      ...node,
      projectKey: node.projectKey || resolved.key,
      projectName: node.projectName || resolved.label,
    }
  })
  const lastNode = nodes.at(-1)
  const statusCountLookup = new Map(
    statusGroups.map((group) => [group.status, group._count._all])
  )

  return {
    edges: nodes.map((node) => ({
      cursor: encodeCursor({
        startedAt: node.startedAt.toISOString(),
        id: node.id,
      }),
      node,
    })),
    pageInfo: {
      hasNextPage,
      endCursor: lastNode
        ? encodeCursor({
            startedAt: lastNode.startedAt.toISOString(),
            id: lastNode.id,
          })
        : null,
    },
    totalCount,
    statusCounts: TASK_RUN_STATUSES.map((status) => ({
      status,
      count: statusCountLookup.get(status) ?? 0,
    })),
    platformCounts,
    projectCounts,
  }
}

export const taskRun = ({ id }: { id: string }) => {
  const synthetic = parseSyntheticSessionRunId(id)
  if (synthetic) {
    const session = findNativeAgentSession(
      synthetic.platform,
      synthetic.sessionId
    )
    if (!session) return null
    const externalReference =
      synthetic.platform === 'codex'
        ? `codex-task:${synthetic.sessionId}`
        : synthetic.platform === 'antigravity'
          ? `agy-task:${synthetic.sessionId}`
          : `dsh-task:${synthetic.sessionId}`
    return {
      id,
      title: session.title,
      platform: session.platform,
      externalReference,
      primaryAgent: 'main-agent',
      status: session.status,
      currentStage: session.status === 'RUNNING' ? 'EXECUTION' : 'DELIVERY',
      summary: session.summary,
      logPath: null,
      mode: 'auto',
      dirtyAtDispatch: false,
      projectKey: session.projectPath
        ? path.basename(session.projectPath)
        : null,
      projectName: session.projectName,
      continuationStatus: null,
      inputTokens: session.inputTokens,
      outputTokens: session.outputTokens,
      cachedTokens: session.cachedTokens,
      version: 1,
      startedAt: session.startedAt,
      updatedAt: session.updatedAt,
      completedAt: session.status === 'COMPLETED' ? session.updatedAt : null,
      taskId: null,
      events: [],
      threadTurnCount: session.turnCount,
      threadTotalTokens: session.totalTokens,
    }
  }
  return db.taskRun.findUnique({
    where: { id },
    include: { events: { orderBy: { sequence: 'asc' } } },
  })
}

export const runtimeHealth = async (
  _args: unknown,
  { context }: ServiceContext
) => {
  let database = { status: 'UP', message: null as string | null }
  try {
    await db.$queryRaw`SELECT 1`
  } catch (error) {
    database = {
      status: 'DOWN',
      message: error instanceof Error ? error.message : 'Database unavailable',
    }
  }

  return {
    database,
    realtime: {
      status: context?.pubSub ? 'UP' : 'DOWN',
      message: context?.pubSub ? null : 'Realtime PubSub is unavailable',
    },
    serverTime: new Date(),
  }
}

const overviewTimeBound = (range?: {
  from?: Date | string | null
  to?: Date | string | null
}) => {
  if (!range?.from && !range?.to) return undefined
  const from = range.from ? new Date(range.from) : undefined
  const to = range.to ? new Date(range.to) : undefined
  if (
    (from && Number.isNaN(from.getTime())) ||
    (to && Number.isNaN(to.getTime()))
  ) {
    throw new UserInputError('时间范围无效')
  }
  if (from && to && from >= to) {
    throw new UserInputError('开始时间必须早于结束时间')
  }
  return {
    ...(from ? { gte: from } : {}),
    ...(to ? { lt: to } : {}),
  }
}

export const teamRuntimeOverview = async (
  {
    range,
  }: {
    range?: { from?: Date | string | null; to?: Date | string | null }
  } = {},
  { context }: ServiceContext = {}
) => {
  await syncDeepSeekSessions({ pubSub: context?.pubSub })
  const occurredAt = overviewTimeBound(range)
  const [taskGroups, totalTaskCount, events, activeGroups, activeTasks] =
    await Promise.all([
      db.taskRun.groupBy({
        by: ['primaryAgent'],
        where: {
          status: { not: 'CANCELLED' },
          ...(occurredAt ? { startedAt: occurredAt } : {}),
        },
        _count: { _all: true },
        _min: { startedAt: true },
        _max: { updatedAt: true },
      }),
      db.taskRun.count({
        where: occurredAt ? { startedAt: occurredAt } : undefined,
      }),
      db.taskEvent.findMany({
        where: occurredAt ? { createdAt: occurredAt } : undefined,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          agent: true,
          taskRunId: true,
          inputTokens: true,
          outputTokens: true,
          cachedTokens: true,
          modelId: true,
        },
      }),
      // 当前活跃任务代表“此刻状态”，不受统计区间限制。
      db.taskRun.groupBy({
        by: ['primaryAgent', 'status'],
        where: {
          status: { in: ['RUNNING', 'WAITING_CONFIRMATION', 'QUEUED'] },
        },
        _count: { _all: true },
      }),
      db.taskRun.findMany({
        where: {
          status: { in: ['RUNNING', 'WAITING_CONFIRMATION', 'QUEUED'] },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          taskId: true,
          title: true,
          primaryAgent: true,
          status: true,
          currentStage: true,
          updatedAt: true,
        },
      }),
    ])

  const metrics = new Map<
    string,
    {
      agent: string
      workCount: number
      taskIds: Set<string>
      trackedTaskIds: Set<string>
      inputTrackedTaskIds: Set<string>
      outputTrackedTaskIds: Set<string>
      cachedTrackedTaskIds: Set<string>
      inputTokens: number
      outputTokens: number
      cachedTokens: number
      latestModelId: string | null
      firstTaskAt: Date | null
      lastTaskAt: Date | null
      runningCount: number
      waitingCount: number
      queuedCount: number
    }
  >()
  const metricFor = (agent: string) => {
    const existing = metrics.get(agent)
    if (existing) return existing
    const created = {
      agent,
      workCount: 0,
      taskIds: new Set<string>(),
      trackedTaskIds: new Set<string>(),
      inputTrackedTaskIds: new Set<string>(),
      outputTrackedTaskIds: new Set<string>(),
      cachedTrackedTaskIds: new Set<string>(),
      inputTokens: 0,
      outputTokens: 0,
      cachedTokens: 0,
      latestModelId: null,
      firstTaskAt: null,
      lastTaskAt: null,
      runningCount: 0,
      waitingCount: 0,
      queuedCount: 0,
    }
    metrics.set(agent, created)
    return created
  }

  const coverageFor = ({
    knownTaskCount,
    completeTaskCount = knownTaskCount,
    totalTaskCount,
  }: {
    knownTaskCount: number
    completeTaskCount?: number
    totalTaskCount: number
  }) => {
    if (knownTaskCount === 0) return 'NONE'
    if (totalTaskCount === 0 || completeTaskCount < totalTaskCount) {
      return 'PARTIAL'
    }
    return 'COMPLETE'
  }

  for (const group of taskGroups) {
    const metric = metricFor(group.primaryAgent)
    metric.workCount = group._count._all
    metric.firstTaskAt = group._min.startedAt
    metric.lastTaskAt = group._max.updatedAt
  }
  for (const group of activeGroups) {
    const metric = metricFor(group.primaryAgent)
    if (group.status === 'RUNNING') metric.runningCount = group._count._all
    if (group.status === 'WAITING_CONFIRMATION') {
      metric.waitingCount = group._count._all
    }
    if (group.status === 'QUEUED') metric.queuedCount = group._count._all
  }
  for (const event of events) {
    const metric = metricFor(event.agent)
    metric.taskIds.add(event.taskRunId)
    if (event.inputTokens != null) {
      metric.inputTrackedTaskIds.add(event.taskRunId)
      metric.trackedTaskIds.add(event.taskRunId)
    }
    if (event.outputTokens != null) {
      metric.outputTrackedTaskIds.add(event.taskRunId)
      metric.trackedTaskIds.add(event.taskRunId)
    }
    if (event.cachedTokens != null) {
      metric.cachedTrackedTaskIds.add(event.taskRunId)
      metric.trackedTaskIds.add(event.taskRunId)
    }
    metric.inputTokens += event.inputTokens ?? 0
    metric.outputTokens += event.outputTokens ?? 0
    metric.cachedTokens += event.cachedTokens ?? 0
    if (!metric.latestModelId && event.modelId) {
      metric.latestModelId = event.modelId
    }
  }

  const agents = [...metrics.values()]
    .map((metric) => {
      const totalKnownTaskIds = new Set([
        ...metric.inputTrackedTaskIds,
        ...metric.outputTrackedTaskIds,
      ])
      const completeTotalTaskCount = [...metric.inputTrackedTaskIds].filter(
        (taskRunId) => metric.outputTrackedTaskIds.has(taskRunId)
      ).length

      return {
        agent: metric.agent,
        workCount: metric.workCount,
        trackedWorkCount: metric.trackedTaskIds.size,
        inputTokens: metric.inputTokens,
        outputTokens: metric.outputTokens,
        cachedTokens: metric.cachedTokens,
        totalTokens: metric.inputTokens + metric.outputTokens,
        inputTokenCoverage: coverageFor({
          knownTaskCount: metric.inputTrackedTaskIds.size,
          totalTaskCount: metric.taskIds.size,
        }),
        outputTokenCoverage: coverageFor({
          knownTaskCount: metric.outputTrackedTaskIds.size,
          totalTaskCount: metric.taskIds.size,
        }),
        cachedTokenCoverage: coverageFor({
          knownTaskCount: metric.cachedTrackedTaskIds.size,
          totalTaskCount: metric.taskIds.size,
        }),
        totalTokenCoverage: coverageFor({
          knownTaskCount: totalKnownTaskIds.size,
          completeTaskCount: completeTotalTaskCount,
          totalTaskCount: metric.taskIds.size,
        }),
        latestModelId: metric.latestModelId,
        firstTaskAt: metric.firstTaskAt,
        lastTaskAt: metric.lastTaskAt,
        runningCount: metric.runningCount,
        waitingCount: metric.waitingCount,
        queuedCount: metric.queuedCount,
      }
    })
    .sort((left, right) => right.workCount - left.workCount)

  const totals = agents.reduce(
    (overview, metric) => ({
      totalWorkCount: overview.totalWorkCount + metric.workCount,
      inputTokens: overview.inputTokens + metric.inputTokens,
      outputTokens: overview.outputTokens + metric.outputTokens,
      cachedTokens: overview.cachedTokens + metric.cachedTokens,
      totalTokens: overview.totalTokens + metric.totalTokens,
      runningCount: overview.runningCount + metric.runningCount,
      waitingCount: overview.waitingCount + metric.waitingCount,
      queuedCount: overview.queuedCount + metric.queuedCount,
    }),
    {
      totalWorkCount: 0,
      inputTokens: 0,
      outputTokens: 0,
      cachedTokens: 0,
      totalTokens: 0,
      runningCount: 0,
      waitingCount: 0,
      queuedCount: 0,
    }
  )
  const trackedTaskIds = new Set<string>()
  const inputTrackedTaskIds = new Set<string>()
  const outputTrackedTaskIds = new Set<string>()
  const cachedTrackedTaskIds = new Set<string>()
  for (const event of events) {
    if (event.inputTokens != null) {
      trackedTaskIds.add(event.taskRunId)
      inputTrackedTaskIds.add(event.taskRunId)
    }
    if (event.outputTokens != null) {
      trackedTaskIds.add(event.taskRunId)
      outputTrackedTaskIds.add(event.taskRunId)
    }
    if (event.cachedTokens != null) {
      trackedTaskIds.add(event.taskRunId)
      cachedTrackedTaskIds.add(event.taskRunId)
    }
  }
  const totalKnownTaskIds = new Set([
    ...inputTrackedTaskIds,
    ...outputTrackedTaskIds,
  ])
  const completeTotalTaskCount = [...inputTrackedTaskIds].filter((taskRunId) =>
    outputTrackedTaskIds.has(taskRunId)
  ).length

  return {
    ...totals,
    totalTaskCount,
    activeTasks,
    trackedWorkCount: trackedTaskIds.size,
    inputTokenCoverage: coverageFor({
      knownTaskCount: inputTrackedTaskIds.size,
      totalTaskCount,
    }),
    outputTokenCoverage: coverageFor({
      knownTaskCount: outputTrackedTaskIds.size,
      totalTaskCount,
    }),
    cachedTokenCoverage: coverageFor({
      knownTaskCount: cachedTrackedTaskIds.size,
      totalTaskCount,
    }),
    totalTokenCoverage: coverageFor({
      knownTaskCount: totalKnownTaskIds.size,
      completeTaskCount: completeTotalTaskCount,
      totalTaskCount,
    }),
    agents,
  }
}

export const teamWeeklyReport = async (
  {
    range,
  }: {
    range: { from?: Date | string | null; to?: Date | string | null }
  },
  serviceContext: ServiceContext = {}
) => {
  const occurredAt = overviewTimeBound(range)
  if (!occurredAt?.gte || !occurredAt.lt) {
    throw new UserInputError('总结需要完整的开始和结束时间')
  }

  const overview = await teamRuntimeOverview({ range }, serviceContext)
  const [periodTasks, pendingTasks] = await Promise.all([
    db.taskRun.findMany({
      where: {
        OR: [{ startedAt: occurredAt }, { completedAt: occurredAt }],
      },
      include: { events: { orderBy: { sequence: 'desc' }, take: 1 } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    }),
    db.taskRun.findMany({
      where: {
        status: { in: ['QUEUED', 'RUNNING', 'WAITING_CONFIRMATION'] },
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: 12,
    }),
  ])

  const completed = periodTasks.filter(
    (task) => task.status === 'COMPLETED' && task.completedAt
  )
  const failed = periodTasks.filter(
    (task) => task.status === 'FAILED' && task.completedAt
  )
  const cancelled = periodTasks.filter(
    (task) => task.status === 'CANCELLED' && task.completedAt
  )
  const contributions = overview.agents
    .filter(
      (agent) => agent.workCount > 0 || agent.totalTokenCoverage !== 'NONE'
    )
    .map((agent) => ({
      agent: agent.agent,
      workCount: agent.workCount,
      trackedWorkCount: agent.trackedWorkCount,
      totalTokens: agent.totalTokens,
      tokenCoverage: agent.totalTokenCoverage,
    }))
    .sort(
      (left, right) =>
        right.workCount - left.workCount || right.totalTokens - left.totalTokens
    )

  // 交付物统计：只看本系统派发的运行（带 diffStat），按项目目录分组
  const merged = mergeRunDiffStats(
    periodTasks.map((task) => (task.diffStat as RunDiffStat | null) ?? null)
  )
  const projectGroups = new Map<string, typeof periodTasks>()
  for (const run of periodTasks) {
    const key = run.projectKey || ''
    const bucket = projectGroups.get(key) || []
    bucket.push(run)
    projectGroups.set(key, bucket)
  }
  const byProject = [...projectGroups.entries()]
    .map(([projectKey, runs]) => {
      const stat = mergeRunDiffStats(
        runs.map((run) => run.diffStat as RunDiffStat | null)
      )
      return {
        projectKey: projectKey || null,
        projectName: projectKey
          ? runs.find((run) => run.projectName)?.projectName || projectKey
          : '未归属项目',
        files: stat.files,
        added: stat.added,
        removed: stat.removed,
        byDirectory: Object.entries(stat.byDirectory).map(
          ([directory, value]) => ({ directory, ...value })
        ),
        uncategorized: stat.uncategorized,
        coveredRuns: stat.covered,
        totalRuns: runs.length,
      }
    })
    .sort(
      (a, b) => b.files - a.files || a.projectName.localeCompare(b.projectName)
    )
  const delivery = {
    byProject,
    files: merged.files,
    added: merged.added,
    removed: merged.removed,
    byDirectory: Object.entries(merged.byDirectory)
      .map(([directory, stat]) => ({ directory, ...stat }))
      .sort(
        (left, right) =>
          right.added + right.removed - (left.added + left.removed) ||
          left.directory.localeCompare(right.directory)
      ),
    uncategorized: merged.uncategorized,
    coveredRuns: merged.covered,
    totalRuns: periodTasks.length,
  }

  const deliverySummary =
    merged.files > 0
      ? `，交付改动 ${merged.files} 个文件（+${merged.added} / −${merged.removed} 行）`
      : ''

  const headline =
    periodTasks.length === 0
      ? '当前统计周期还没有数字团队任务记录。'
      : `当前统计周期记录 ${periodTasks.length} 个任务，完成 ${completed.length} 个，失败 ${failed.length} 个，当前仍有 ${pendingTasks.length} 个事项待推进${deliverySummary}。`

  const dayKeyLocal = (date: Date) => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  const buildBreakdown = (
    keyOf: (run: (typeof periodTasks)[number]) => string,
    labelOf: (run: (typeof periodTasks)[number]) => string
  ) => {
    const map = new Map<
      string,
      {
        key: string
        label: string
        threadKeys: Set<string>
        turnCount: number
        completedCount: number
        failedCount: number
        totalTokens: number
      }
    >()
    for (const run of periodTasks) {
      const key = keyOf(run)
      const label = labelOf(run)
      const tokens =
        (typeof run.inputTokens === 'number' ? run.inputTokens : 0) +
        (typeof run.outputTokens === 'number' ? run.outputTokens : 0)
      const threadKey = extractServerThreadKey(run)
      let bucket = map.get(key)
      if (!bucket) {
        bucket = {
          key,
          label,
          threadKeys: new Set<string>(),
          turnCount: 0,
          completedCount: 0,
          failedCount: 0,
          totalTokens: 0,
        }
        map.set(key, bucket)
      }
      bucket.threadKeys.add(threadKey)
      bucket.turnCount += 1
      if (run.status === 'COMPLETED') bucket.completedCount += 1
      if (run.status === 'FAILED') bucket.failedCount += 1
      bucket.totalTokens += tokens
    }
    return [...map.values()]
      .map((item) => {
        const threadCount = item.threadKeys.size
        return {
          key: item.key,
          label: item.label,
          threadCount,
          turnCount: item.turnCount,
          completedCount: item.completedCount,
          failedCount: item.failedCount,
          totalTokens: item.totalTokens,
          avgTurnsPerThread: threadCount
            ? Math.round((item.turnCount / threadCount) * 10) / 10
            : 0,
        }
      })
      .sort(
        (left, right) =>
          right.totalTokens - left.totalTokens ||
          right.threadCount - left.threadCount
      )
  }

  const byPlatform = buildBreakdown(
    (run) => run.platform,
    (run) => run.platform
  )
  const projectBreakdown = buildBreakdown(
    (run) => run.projectKey || 'unassigned',
    (run) => run.projectName || run.projectKey || '未归属项目'
  )

  const dailyMap = new Map<
    string,
    {
      date: string
      threadKeys: Set<string>
      turnCount: number
      totalTokens: number
    }
  >()
  const cursorDay = new Date(occurredAt.gte)
  cursorDay.setHours(0, 0, 0, 0)
  let dayGuard = 0
  while (cursorDay < occurredAt.lt && dayGuard < 62) {
    const dk = dayKeyLocal(cursorDay)
    dailyMap.set(dk, {
      date: dk,
      threadKeys: new Set<string>(),
      turnCount: 0,
      totalTokens: 0,
    })
    cursorDay.setDate(cursorDay.getDate() + 1)
    dayGuard += 1
  }
  for (const run of periodTasks) {
    const dk = dayKeyLocal(run.startedAt)
    const bucket = dailyMap.get(dk)
    if (!bucket) continue
    bucket.threadKeys.add(extractServerThreadKey(run))
    bucket.turnCount += 1
    bucket.totalTokens +=
      (typeof run.inputTokens === 'number' ? run.inputTokens : 0) +
      (typeof run.outputTokens === 'number' ? run.outputTokens : 0)
  }
  const dailyTrend = [...dailyMap.values()].map((item) => ({
    date: item.date,
    threadCount: item.threadKeys.size,
    turnCount: item.turnCount,
    totalTokens: item.totalTokens,
  }))

  return {
    from: occurredAt.gte,
    to: occurredAt.lt,
    generatedAt: new Date(),
    totalTasks: periodTasks.length,
    completedTasks: completed.length,
    failedTasks: failed.length,
    cancelledTasks: cancelled.length,
    pendingTasks: pendingTasks.length,
    inputTokens: overview.inputTokens,
    outputTokens: overview.outputTokens,
    cachedTokens: overview.cachedTokens,
    totalTokens: overview.totalTokens,
    totalTokenCoverage: overview.totalTokenCoverage,
    headline,
    delivery,
    contributions,
    byPlatform,
    byProject: projectBreakdown,
    dailyTrend,
    completed: completed.slice(0, 12),
    failures: failed.slice(0, 8).map((task) => ({
      ...task,
      summary: task.events[0]?.summary || task.summary,
    })),
    pending: pendingTasks,
  }
}

const ACTIVE_TASK_STATUSES = [
  'QUEUED',
  'RUNNING',
  'WAITING_CONFIRMATION',
] as const

const SUPERSEDED_SUMMARY = '同一会话已开始新任务，自动结束上一轮运行'

/**
 * 同一个会话（platform + externalReference）里只允许有一个活跃运行。
 * 新一轮任务创建时，把上一轮仍停留在活跃状态的运行收尾，
 * 避免"已经结束的对话一直显示执行中"。
 */
const supersedePreviousActiveRuns = async (
  tx: Prisma.TransactionClient,
  normalized: {
    platform: string
    externalReference: string | null | undefined
  },
  keepId: string
) => {
  if (!normalized.externalReference) return []

  const activeRuns = await tx.taskRun.findMany({
    where: {
      platform: normalized.platform,
      externalReference: normalized.externalReference,
      status: { in: [...ACTIVE_TASK_STATUSES] },
      id: { not: keepId },
    },
    select: {
      id: true,
      primaryAgent: true,
      _count: { select: { events: true } },
    },
  })

  const closed: Awaited<ReturnType<typeof tx.taskRun.update>>[] = []

  for (const run of activeRuns) {
    const updated = await tx.taskRun.update({
      where: { id: run.id },
      data: {
        status: 'COMPLETED',
        currentStage: 'DELIVERY',
        completedAt: new Date(),
        summary: SUPERSEDED_SUMMARY,
        version: { increment: 1 },
      },
    })

    await tx.taskEvent.create({
      data: {
        taskRunId: run.id,
        sequence: run._count.events + 1,
        eventType: 'task.completed',
        status: 'COMPLETED',
        stage: 'DELIVERY',
        agent: run.primaryAgent,
        summary: SUPERSEDED_SUMMARY,
        idempotencyKey: `supersede:${run.id}:${keepId}`,
      },
    })

    closed.push(updated)
  }

  return closed
}

export const createTaskRun = async (
  { input }: { input: CreateTaskRunInput },
  { context }: ServiceContext
) => {
  const normalized = asUserInput(() =>
    normalizeCreateTaskRunInput({
      ...input,
      status: input.status as TaskRunStatusValue | null | undefined,
      stage: input.stage as TaskRunStageValue | null | undefined,
      evidence: input.evidence as Record<string, unknown> | null | undefined,
    })
  )
  const existing = await db.taskEvent.findUnique({
    where: { idempotencyKey: normalized.idempotencyKey },
    include: { taskRun: true },
  })
  if (existing) return existing.taskRun

  try {
    const result = await db.$transaction(async (tx) => {
      const createdTaskRun = await tx.taskRun.create({
        data: {
          title: normalized.title,
          platform: normalized.platform,
          externalReference: normalized.externalReference,
          primaryAgent: normalized.primaryAgent,
          status: normalized.status,
          currentStage: normalized.stage,
          summary: normalized.summary,
        },
      })
      await tx.taskEvent.create({
        data: {
          taskRunId: createdTaskRun.id,
          sequence: 1,
          eventType: 'task.created',
          status: normalized.status,
          stage: normalized.stage,
          agent: normalized.primaryAgent,
          skills: normalized.skills,
          summary: normalized.summary ?? `Task created: ${normalized.title}`,
          evidence: normalized.evidence as Prisma.InputJsonValue | undefined,
          inputTokens: normalized.inputTokens,
          outputTokens: normalized.outputTokens,
          cachedTokens: normalized.cachedTokens,
          modelId: normalized.modelId,
          idempotencyKey: normalized.idempotencyKey,
        },
      })
      const superseded = await supersedePreviousActiveRuns(
        tx,
        normalized,
        createdTaskRun.id
      )

      return { createdTaskRun, superseded }
    })

    await publishTaskRun(context?.pubSub, result.createdTaskRun)
    for (const run of result.superseded) {
      await publishTaskRun(context?.pubSub, run)
    }
    return result.createdTaskRun
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const duplicate = await db.taskEvent.findUnique({
        where: { idempotencyKey: normalized.idempotencyKey },
        include: { taskRun: true },
      })
      if (duplicate) return duplicate.taskRun
    }
    throw error
  }
}

export const appendTaskEvent = async (
  { taskRunId, input }: { taskRunId: string; input: AppendTaskEventInput },
  { context }: ServiceContext
) => {
  const duplicate = await db.taskEvent.findUnique({
    where: { idempotencyKey: input.idempotencyKey.trim() },
    include: { taskRun: true },
  })
  if (duplicate) {
    if (duplicate.taskRunId !== taskRunId) {
      throw new UserInputError('Idempotency key belongs to another task run')
    }
    return { taskRun: duplicate.taskRun, event: duplicate, duplicate: true }
  }

  try {
    const result = await db.$transaction(async (tx) => {
      await lockTaskRun(tx, taskRunId)

      const lockedDuplicate = await tx.taskEvent.findUnique({
        where: { idempotencyKey: input.idempotencyKey.trim() },
        include: { taskRun: true },
      })
      if (lockedDuplicate) {
        if (lockedDuplicate.taskRunId !== taskRunId) {
          throw new UserInputError(
            'Idempotency key belongs to another task run'
          )
        }
        return {
          taskRun: lockedDuplicate.taskRun,
          event: lockedDuplicate,
          duplicate: true,
        }
      }

      const current = await tx.taskRun.findUnique({
        where: { id: taskRunId },
        include: { _count: { select: { events: true } } },
      })
      if (!current) throw new UserInputError('Task run not found')
      if (current.mode === 'workflow')
        throw new UserInputError(
          '工作流运行由后端编排维护，请使用工作流步骤操作'
        )

      const normalized = asUserInput(() =>
        normalizeTaskEventInput(
          {
            status: current.status as TaskRunStatusValue,
            currentStage: current.currentStage as TaskRunStageValue,
          },
          {
            ...input,
            status: input.status as TaskRunStatusValue | null | undefined,
            stage: input.stage as TaskRunStageValue,
            evidence: input.evidence as
              Record<string, unknown> | null | undefined,
          }
        )
      )
      const completedAt = isTerminalStatus(normalized.status)
        ? new Date()
        : null

      const event = await tx.taskEvent.create({
        data: {
          taskRunId,
          sequence: current._count.events + 1,
          eventType: normalized.eventType,
          status: normalized.eventStatus,
          stage: normalized.stage,
          agent: normalized.agent,
          skills: normalized.skills,
          summary: normalized.summary,
          evidence: normalized.evidence as Prisma.InputJsonValue | undefined,
          inputTokens: normalized.inputTokens,
          outputTokens: normalized.outputTokens,
          cachedTokens: normalized.cachedTokens,
          modelId: normalized.modelId,
          idempotencyKey: normalized.idempotencyKey,
        },
      })
      const updatedTaskRun = await tx.taskRun.update({
        where: { id: taskRunId },
        data: {
          status: normalized.status,
          currentStage: normalized.stage,
          summary: normalized.summary,
          completedAt,
          version: { increment: 1 },
        },
      })
      return { taskRun: updatedTaskRun, event, duplicate: false }
    })

    if (!result.duplicate) {
      await publishTaskRun(context?.pubSub, result.taskRun)
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const concurrentDuplicate = await db.taskEvent.findUnique({
        where: { idempotencyKey: input.idempotencyKey.trim() },
        include: { taskRun: true },
      })
      if (concurrentDuplicate) {
        if (concurrentDuplicate.taskRunId !== taskRunId) {
          throw new UserInputError(
            'Idempotency key belongs to another task run'
          )
        }
        return {
          taskRun: concurrentDuplicate.taskRun,
          event: concurrentDuplicate,
          duplicate: true,
        }
      }
    }
    throw error
  }
}

export const TaskRun = {
  continuationStatus: (_args, { root }) => {
    const info = root.dispatchContext
    if (!info?.sourceRunIds?.length) return null
    return [
      info.historyUnavailable
        ? '历史会话不可用，已使用摘要续接'
        : '已复用历史结果与产物',
      info.truncated ? '部分历史内容已裁剪，可查询全部任务产物' : '',
    ]
      .filter(Boolean)
      .join('；')
  },

  events: (_obj: unknown, { root }: { root: { id: string } }) =>
    parseSyntheticSessionRunId(root.id)
      ? []
      : db.taskEvent.findMany({
          where: { taskRunId: root.id },
          orderBy: { sequence: 'asc' },
        }),
  // 只读关联：阶段详情要拿需求、方案路径和产物，但不触发 reconcileTask
  task: (_obj: unknown, { root }: { root: { taskId?: string | null } }) =>
    root.taskId
      ? db.task.findUnique({
          where: { id: root.taskId },
          include: { artifacts: { orderBy: { createdAt: 'asc' } } },
        })
      : null,
  threadTurnCount: (
    _obj: unknown,
    { root }: { root: { threadTurnCount?: number | null } }
  ) => root.threadTurnCount ?? null,
  threadTotalTokens: (
    _obj: unknown,
    { root }: { root: { threadTotalTokens?: number | null } }
  ) => root.threadTotalTokens ?? null,
}

const resolveRunLogAbsolute = (logPath: string, repoRoot: string) =>
  isVaultPath(logPath)
    ? resolveVaultFile(logPath, { repoRoot, allowMissing: true })
    : path.join(repoRoot, logPath)

const attachImportedSessionRunsToTask = async ({
  platform,
  sessionId,
  taskId,
  extraRunId,
}: {
  platform: string
  sessionId: string
  taskId: string
  extraRunId?: string
}) => {
  if (!db.taskRun?.updateMany) return
  const cleanId = sessionId.trim()
  if (!cleanId && !extraRunId) return

  const orConditions: Prisma.TaskRunWhereInput[] = []
  if (extraRunId) orConditions.push({ id: extraRunId })

  if (cleanId) {
    const idVariants =
      platform === 'deepseek-harness'
        ? Array.from(
            new Set([
              cleanId,
              cleanId.replace(/^session-/, ''),
              cleanId.startsWith('session-') ? cleanId : `session-${cleanId}`,
            ])
          ).filter(Boolean)
        : [cleanId]
    const prefixes =
      platform === 'codex'
        ? ['codex-task:', 'codex-thread:']
        : platform === 'antigravity'
          ? ['agy-task:']
          : ['dsh-task:', 'dsh-session:']
    for (const prefix of prefixes) {
      for (const variant of idVariants) {
        orConditions.push({ externalReference: `${prefix}${variant}` })
        orConditions.push({
          externalReference: { startsWith: `${prefix}${variant}:` },
        })
      }
    }
  }

  if (!orConditions.length) return
  await db.taskRun.updateMany({
    where: {
      platform,
      taskId: null,
      OR: orConditions,
    },
    data: { taskId },
  })
}

const collectOrderedSessionIdsForRun = async (
  run: {
    id: string
    taskId?: string | null
    platform: string
    externalReference?: string | null
    logPath?: string | null
    dispatchContext?: unknown
  },
  repoRoot: string
): Promise<string[]> => {
  const rows =
    run.taskId && db.taskRun?.findMany
      ? ((await db.taskRun.findMany({
          where: { taskId: run.taskId, platform: run.platform },
          orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            platform: true,
            externalReference: true,
            logPath: true,
            dispatchContext: true,
          },
        })) as Array<{
          id: string
          platform: string
          externalReference: string | null
          logPath: string | null
          dispatchContext: unknown
        }>)
      : []

  const orderedRows = rows.length ? rows : [run]
  const seen = new Set<string>()
  const sessionIds: string[] = []
  const pushSessionId = (raw?: string | null) => {
    const trimmed = typeof raw === 'string' ? raw.trim() : ''
    if (!trimmed) return
    const key = bareSessionKey(run.platform, trimmed)
    if (seen.has(key)) return
    seen.add(key)
    sessionIds.push(trimmed)
  }

  for (const row of orderedRows) {
    pushSessionId(extractContinuedFromSessionId(row.dispatchContext))
    const ref = parseSessionReference(row.externalReference)
    if (ref.sessionId) {
      pushSessionId(ref.sessionId)
    } else if (row.logPath) {
      pushSessionId(
        sessionIdFromLog(
          resolveRunLogAbsolute(row.logPath, repoRoot),
          row.platform as 'codex' | 'deepseek-harness' | 'antigravity'
        )
      )
    }
  }

  return sessionIds
}

/**
 * 某次运行所属轮次（或全线程）的会话轨迹（消息 + 工具调用摘要）。
 * 不落库：每次都从本机会话记录实时解析，读不到时返回空轨迹。
 */
export const taskRunTrace = async ({
  runId,
  fullThread = false,
}: {
  runId: string
  fullThread?: boolean | null
}) => {
  const synthetic = parseSyntheticSessionRunId(runId)
  if (synthetic) {
    return readSessionTurnTrace({
      tool: synthetic.platform,
      sessionId: synthetic.sessionId,
      turn: undefined,
      projectRoot: resolveRepoRoot(),
      preferFull: synthetic.platform === 'antigravity',
    })
  }

  const run = await db.taskRun.findUnique({ where: { id: runId } })
  if (!run) throw new UserInputError('执行记录不存在')

  const repoRoot = resolveRepoRoot()
  const reference = parseSessionReference(run.externalReference)
  let sessionId = reference.sessionId
  if (!sessionId && run.logPath) {
    sessionId =
      sessionIdFromLog(
        resolveRunLogAbsolute(run.logPath, repoRoot),
        run.platform as 'codex' | 'deepseek-harness' | 'antigravity'
      ) || ''
  }

  if (
    !fullThread ||
    (!run.taskId && !extractContinuedFromSessionId(run.dispatchContext))
  ) {
    return readSessionTurnTrace({
      tool: run.platform,
      sessionId,
      turn: fullThread ? undefined : reference.turn,
      projectRoot: repoRoot,
      ...(fullThread && run.platform === 'antigravity'
        ? { preferFull: true }
        : {}),
    })
  }

  const sessionIds = await collectOrderedSessionIdsForRun(run, repoRoot)
  if (sessionIds.length <= 1) {
    return readSessionTurnTrace({
      tool: run.platform,
      sessionId: sessionIds[0] || sessionId,
      turn: undefined,
      projectRoot: repoRoot,
      ...(run.platform === 'antigravity' ? { preferFull: true } : {}),
    })
  }

  const mergedMessages: Array<{
    role: string
    content: string
    createdAt: Date | null
    step: number
  }> = []
  const mergedTools: Array<{
    name: string
    detail: string
    result: string
    resultTruncated: boolean
    redacted: boolean
    createdAt: Date | null
    step: number
  }> = []
  let truncated = false
  let stepOffset = 0
  let source = ''

  for (const sid of sessionIds) {
    const part = await readSessionTurnTrace({
      tool: run.platform,
      sessionId: sid,
      turn: undefined,
      projectRoot: repoRoot,
      ...(run.platform === 'antigravity' ? { preferFull: true } : {}),
    })
    if (part.truncated) truncated = true
    if (!source && part.source) source = part.source
    let maxStep = stepOffset
    for (const msg of part.messages || []) {
      const nextStep = (msg.step || 0) + stepOffset
      if (nextStep > maxStep) maxStep = nextStep
      mergedMessages.push({ ...msg, step: nextStep })
    }
    for (const toolItem of part.tools || []) {
      const nextStep = (toolItem.step || 0) + stepOffset
      if (nextStep > maxStep) maxStep = nextStep
      mergedTools.push({ ...toolItem, step: nextStep })
    }
    if ((part.messages?.length || 0) > 0 || (part.tools?.length || 0) > 0) {
      stepOffset = maxStep + 1
    }
  }

  return {
    turn: null,
    source: source || run.platform,
    truncated,
    messages: mergedMessages,
    tools: mergedTools,
  }
}

/**
 * 从运行记录直接续聊：已关联任务则续跑；外部同步的 Codex / AGY 会话则创建对应任务并原线程接管。
 */
export const continueRunSession = async ({
  runId,
  prompt,
  readOnly = false,
}: {
  runId: string
  prompt: string
  readOnly?: boolean | null
}) => {
  const trimmed = typeof prompt === 'string' ? prompt.trim() : ''
  if (!trimmed) throw new UserInputError('请输入追问内容')
  if (trimmed.length > 4000) {
    throw new UserInputError('追问内容不能超过 4000 个字符')
  }

  const synthetic = parseSyntheticSessionRunId(runId)
  if (synthetic) {
    const repoRoot = resolveRepoRoot()
    const session = findNativeAgentSession(
      synthetic.platform,
      synthetic.sessionId
    )
    const allProjects =
      (await db.workspaceProject?.findMany?.({
        select: { id: true, repoPath: true },
      })) ?? []
    const sessionDir = normalizeDirPath(
      session?.cwdPath || session?.projectPath || ''
    )
    let matchedProjectId: string | null = null
    let bestLen = -1
    if (sessionDir) {
      for (const project of allProjects) {
        const root = normalizeDirPath(project.repoPath)
        if (
          root &&
          (sessionDir === root ||
            sessionDir.startsWith(`${root}${path.sep}`)) &&
          root.length > bestLen
        ) {
          bestLen = root.length
          matchedProjectId = project.id
        }
      }
    }
    const canNativeResume =
      synthetic.platform !== 'antigravity' ||
      hasAntigravityCliConversation(synthetic.sessionId)
    let effectivePrompt = trimmed
    if (!canNativeResume) {
      const recentTrace = await readSessionTurnTrace({
        tool: synthetic.platform,
        sessionId: synthetic.sessionId,
        projectRoot: repoRoot,
        preferFull: true,
        limits: { messages: 8, tools: 0, messageChars: 800 },
      })
      const contextLines = recentTrace.messages
        .map(
          (msg) =>
            `${msg.role === 'user' ? '用户' : '助手'}：${msg.content.trim()}`
        )
        .filter(Boolean)
        .join('\n')
      const contextBlock = contextLines
        ? `## 原会话近期上下文（供衔接参考）\n${contextLines.slice(0, 2200)}\n\n`
        : ''
      effectivePrompt = `${contextBlock}## 本轮请求\n${trimmed}`.slice(0, 3800)
    }
    const originLocalProject = !matchedProjectId
      ? buildLocalProjectIdentity(sessionDir, session?.projectName)
      : null
    const created = await createTask({
      input: {
        title: (session?.title || '继续本机会话').slice(0, 120),
        brief: effectivePrompt,
        acceptance:
          '基于原会话上下文直接回应本轮追问，输出清晰结论与改动说明。',
        agentSlug: 'main-agent',
        priority: 'P1',
        readOnly: Boolean(readOnly),
        useKnowledge: true,
        mode: 'auto',
        projectId: matchedProjectId,
        isolationMode: 'shared',
      },
    })
    await attachImportedSessionRunsToTask({
      platform: synthetic.platform,
      sessionId: synthetic.sessionId,
      taskId: created.id,
    })
    return dispatchTask({
      id: created.id,
      tool: synthetic.platform,
      mode: 'auto',
      cwdOverride: !matchedProjectId && sessionDir ? sessionDir : null,
      continuedFromSessionId: synthetic.sessionId,
      ...(!matchedProjectId
        ? {
            preserveUnregisteredProject: true,
            originProjectKey: originLocalProject?.projectKey ?? null,
            originProjectName: originLocalProject?.projectName ?? null,
          }
        : {}),
      ...(canNativeResume
        ? { note: trimmed, resumeSessionIdOverride: synthetic.sessionId }
        : {}),
    })
  }

  const run = await db.taskRun.findUnique({ where: { id: runId } })
  if (!run) throw new UserInputError('执行记录不存在')

  if (run.taskId) {
    return dispatchTask({
      id: run.taskId,
      tool: run.platform,
      mode: 'auto',
      note: trimmed,
    })
  }

  const repoRoot = resolveRepoRoot()
  const reference = parseSessionReference(run.externalReference)
  let sessionId = reference.sessionId
  if (!sessionId && run.logPath) {
    sessionId =
      sessionIdFromLog(
        resolveRunLogAbsolute(run.logPath, repoRoot),
        run.platform as 'codex' | 'deepseek-harness' | 'antigravity'
      ) || ''
  }
  if (!sessionId) {
    throw new UserInputError('该运行记录没有可用的本地会话 ID，无法原线程续聊')
  }

  const agentSlug = readTeamAgent(run.primaryAgent, repoRoot)
    ? run.primaryAgent
    : 'main-agent'
  const matchedProject = run.projectKey
    ? await db.workspaceProject.findUnique({
        where: { key: run.projectKey },
        select: { id: true },
      })
    : null
  const nativeSession = !matchedProject
    ? findNativeAgentSession(
        run.platform as 'codex' | 'deepseek-harness' | 'antigravity',
        sessionId
      )
    : null
  const cwdOverride = !matchedProject
    ? nativeSession?.cwdPath || nativeSession?.projectPath || null
    : null

  const canNativeResume =
    run.platform !== 'antigravity' || hasAntigravityCliConversation(sessionId)

  let effectivePrompt = trimmed
  if (!canNativeResume) {
    const recentTrace = await readSessionTurnTrace({
      tool: run.platform,
      sessionId,
      projectRoot: repoRoot,
      limits: { messages: 8, tools: 0, messageChars: 800 },
    })
    const contextLines = recentTrace.messages
      .map(
        (msg) =>
          `${msg.role === 'user' ? '用户' : '助手'}：${msg.content.trim()}`
      )
      .filter(Boolean)
      .join('\n')
    const contextBlock = contextLines
      ? `## 原会话近期上下文（供衔接参考）\n${contextLines.slice(0, 2200)}\n\n`
      : ''
    effectivePrompt = `${contextBlock}## 本轮请求\n${trimmed}`.slice(0, 3800)
  }

  const originLocalProject = !matchedProject
    ? run.projectKey
      ? {
          projectKey: run.projectKey,
          projectName: run.projectName || run.projectKey.replace(/^local:/, ''),
        }
      : buildLocalProjectIdentity(
          nativeSession?.cwdPath || nativeSession?.projectPath || '',
          nativeSession?.projectName || run.projectName
        )
    : null
  const created = await createTask({
    input: {
      title: run.title.slice(0, 120),
      brief: effectivePrompt,
      acceptance: '基于原会话上下文直接回应本轮追问，输出清晰结论与改动说明。',
      agentSlug,
      priority: 'P1',
      readOnly: Boolean(readOnly),
      useKnowledge: true,
      mode: 'auto',
      projectId: matchedProject?.id ?? null,
      isolationMode: 'shared',
    },
  })
  await attachImportedSessionRunsToTask({
    platform: run.platform,
    sessionId,
    taskId: created.id,
    extraRunId: run.id,
  })

  return dispatchTask({
    id: created.id,
    tool: run.platform,
    mode: 'auto',
    continuedFromSessionId: sessionId,
    ...(cwdOverride ? { cwdOverride } : {}),
    ...(!matchedProject
      ? {
          preserveUnregisteredProject: true,
          originProjectKey: originLocalProject?.projectKey ?? null,
          originProjectName: originLocalProject?.projectName ?? null,
        }
      : {}),
    ...(canNativeResume
      ? { note: trimmed, resumeSessionIdOverride: sessionId }
      : {}),
  })
}

const EVIDENCE_DENY_SEGMENTS = [
  '.git',
  'node_modules',
  '.env',
  'backups',
  'file-history',
]

const extractEvidenceStrings = (evidence: unknown): string[] => {
  if (evidence == null) return []
  if (typeof evidence === 'string') return [evidence]
  if (Array.isArray(evidence)) return evidence.flatMap(extractEvidenceStrings)
  if (typeof evidence !== 'object') return [String(evidence)]
  return Object.values(evidence).flatMap(extractEvidenceStrings)
}

export const taskRunEvidenceContent = async ({
  runId,
  path: targetPath,
}: {
  runId: string
  path: string
}) => {
  const trimmed = typeof targetPath === 'string' ? targetPath.trim() : ''
  if (!trimmed) throw new UserInputError('缺少证据文件路径')

  const run = await db.taskRun.findUnique({
    where: { id: runId },
    include: {
      events: { select: { evidence: true } },
      task: { include: { project: true } },
    },
  })
  if (!run) throw new UserInputError('执行记录不存在')

  const allowedPaths = new Set(
    run.events
      .flatMap((event) => extractEvidenceStrings(event.evidence))
      .map((item) => item.trim())
      .filter(Boolean)
  )
  if (!allowedPaths.has(trimmed)) {
    throw new UserInputError('仅允许读取该运行记录已登记的证据文件')
  }

  let projectRoot = run.task?.project?.repoPath ?? null
  if (!projectRoot && (run.projectKey || run.projectName)) {
    const project = await db.workspaceProject?.findFirst?.({
      where: {
        OR: [
          ...(run.projectKey ? [{ key: run.projectKey }] : []),
          ...(run.projectName ? [{ name: run.projectName }] : []),
        ],
      },
      select: { repoPath: true },
    })
    projectRoot = project?.repoPath ?? null
  }

  try {
    return readVaultOrRepoText(trimmed, {
      projectRoot,
      repoRoot: resolveRepoRoot(),
      denySegments: EVIDENCE_DENY_SEGMENTS,
    })
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '读取证据文件失败'
    )
  }
}

const buildSearchSnippet = (content: string, query: string) => {
  const flat = content.replace(/\s+/g, ' ').trim()
  if (flat.length <= 100) return flat
  const idx = flat.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return `${flat.slice(0, 99)}…`
  const start = Math.max(0, idx - 28)
  const end = Math.min(flat.length, idx + query.length + 60)
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`
}

export const workspaceSearch = async ({
  query,
  limit = 8,
}: {
  query: string
  limit?: number | null
}) => {
  const trimmed = typeof query === 'string' ? query.trim() : ''
  if (trimmed.length < 2) {
    return { runs: [], messages: [], artifacts: [], knowledge: [] }
  }
  const take = Math.min(Math.max(Number(limit || 8), 1), 20)
  const match = containsText(trimmed)

  const [rawRuns, rawMessages, rawArtifacts] = await Promise.all([
    db.taskRun?.findMany?.({
      where: {
        OR: [
          { title: match },
          { summary: match },
          { primaryAgent: match },
          { projectName: match },
        ],
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: take * 3,
      select: {
        id: true,
        taskId: true,
        title: true,
        platform: true,
        externalReference: true,
        status: true,
        primaryAgent: true,
        projectName: true,
        summary: true,
        updatedAt: true,
      },
    }) ?? [],
    db.scenarioMessage?.findMany?.({
      where: { content: match },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: {
        id: true,
        threadKey: true,
        role: true,
        content: true,
        createdAt: true,
      },
    }) ?? [],
    db.taskArtifact?.findMany?.({
      where: { OR: [{ label: match }, { path: match }] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: {
        id: true,
        taskId: true,
        label: true,
        path: true,
        kind: true,
        createdAt: true,
      },
    }) ?? [],
  ])

  const seenThreads = new Set<string>()
  const seenNativeSessions = new Set<string>()
  const runs = []
  for (const run of rawRuns) {
    const ref = parseSessionReference(run.externalReference)
    if (ref.sessionId) {
      const bare =
        run.platform === 'deepseek-harness'
          ? ref.sessionId.replace(/^session-/, '')
          : ref.sessionId
      seenNativeSessions.add(`${run.platform}:${bare}`)
    }
    const tKey = extractServerThreadKey(run)
    if (seenThreads.has(tKey)) continue
    seenThreads.add(tKey)
    runs.push({
      id: run.id,
      title: run.title,
      platform: run.platform,
      status: run.status,
      primaryAgent: run.primaryAgent,
      projectName: run.projectName,
      summary: run.summary,
      updatedAt: run.updatedAt,
    })
    if (runs.length >= take) break
  }

  // Include authoritative native Codex / DSH / AGY threads in global search
  try {
    const qLower = trimmed.toLowerCase()
    const platformAliasMatch = (platform: string) => {
      if (platform.includes(qLower)) return true
      if (qLower === 'dsh' && platform === 'deepseek-harness') return true
      if (qLower === 'agy' && platform === 'antigravity') return true
      return false
    }
    const nativeStates = loadAllNativeAgentStates()
    const nativeThreads = [
      ...nativeStates.codex.threads,
      ...nativeStates.dsh.threads,
      ...nativeStates.antigravity.threads,
    ]
    for (const thread of nativeThreads) {
      const bare =
        thread.platform === 'deepseek-harness'
          ? thread.sessionId.replace(/^session-/, '')
          : thread.sessionId
      const dedupKey = `${thread.platform}:${bare}`
      if (seenNativeSessions.has(dedupKey)) continue
      const haystack = [
        thread.title,
        thread.summary || '',
        thread.projectName || '',
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(qLower) && !platformAliasMatch(thread.platform)) {
        continue
      }
      seenNativeSessions.add(dedupKey)
      runs.push({
        id: formatSyntheticSessionRunId(thread.platform, thread.sessionId),
        title: thread.title,
        platform: thread.platform,
        status: thread.status,
        primaryAgent: 'main-agent',
        projectName: thread.projectName,
        summary: thread.summary,
        updatedAt: thread.updatedAt,
      })
    }
    runs.sort(
      (a, b) =>
        (b.updatedAt ? new Date(b.updatedAt).getTime() : 0) -
        (a.updatedAt ? new Date(a.updatedAt).getTime() : 0)
    )
    if (runs.length > take) runs.length = take
  } catch {
    // Ignore native store read failures during search
  }

  const messages = rawMessages.map((msg) => ({
    id: msg.id,
    threadKey: msg.threadKey,
    role: msg.role,
    snippet: buildSearchSnippet(msg.content, trimmed),
    createdAt: msg.createdAt,
  }))

  let knowledge: ReturnType<typeof listLocalKnowledgeNotes> = []
  try {
    knowledge = listLocalKnowledgeNotes({ query: trimmed, limit: take })
  } catch {
    knowledge = []
  }

  return { runs, messages, artifacts: rawArtifacts, knowledge }
}
