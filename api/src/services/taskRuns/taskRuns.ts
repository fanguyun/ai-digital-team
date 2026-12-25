import path from 'node:path'

import type { Prisma } from 'api/db/generated/prisma/client.mts'
import type {
  AppendTaskEventInput,
  CreateTaskRunInput,
  TaskRunFilter,
} from 'types/graphql'

import { UserInputError } from '@cedarjs/graphql-server'

import { isVaultPath, resolveVaultFile } from 'src/lib/artifactVault'
import { db, lockTaskRun, storageProvider } from 'src/lib/db'
import { syncDeepSeekSessions } from 'src/lib/deepseekSessionSync'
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
  startedAt: Date
  updatedAt: Date
  inputTokens: number | null
  outputTokens: number | null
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

  let projectWhere: Prisma.TaskRunWhereInput | undefined
  if (projectKey) {
    const project = await db.workspaceProject?.findFirst?.({
      where: { OR: [{ key: projectKey }, { id: projectKey }] },
      select: { id: true, key: true, name: true },
    })
    projectWhere = project
      ? {
          OR: [
            { projectKey: project.key },
            ...(project.name ? [{ projectName: project.name }] : []),
            { task: { projectId: project.id } },
          ],
        }
      : { projectKey }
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
      where: facetWhere,
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        taskId: true,
        platform: true,
        externalReference: true,
        status: true,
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
    }

    const threadMap = new Map<string, ServerThreadGroup>()
    for (const row of lightweightRows) {
      const key = extractServerThreadKey(row)
      const tokens =
        (typeof row.inputTokens === 'number' ? row.inputTokens : 0) +
        (typeof row.outputTokens === 'number' ? row.outputTokens : 0)
      const existing = threadMap.get(key)
      if (!existing) {
        threadMap.set(key, {
          key,
          representative: row,
          latestStartedAt: row.startedAt,
          turnCount: 1,
          totalTokens: tokens,
        })
      } else {
        existing.turnCount += 1
        existing.totalTokens += tokens
        if (row.startedAt.getTime() > existing.latestStartedAt.getTime()) {
          existing.latestStartedAt = row.startedAt
        }
        if (compareThreadRepresentatives(row, existing.representative) < 0) {
          existing.representative = row
        }
      }
    }

    const allThreads = [...threadMap.values()].sort((left, right) => {
      const timeDiff =
        right.latestStartedAt.getTime() - left.latestStartedAt.getTime()
      if (timeDiff !== 0) return timeDiff
      return right.representative.id.localeCompare(left.representative.id)
    })

    const statusCountLookup = new Map<string, number>()
    for (const thread of allThreads) {
      const st = thread.representative.status
      statusCountLookup.set(st, (statusCountLookup.get(st) ?? 0) + 1)
    }

    const statusSet = statuses ? new Set<string>(statuses) : null
    const filteredThreads = statusSet
      ? allThreads.filter((thread) =>
          statusSet.has(thread.representative.status)
        )
      : allThreads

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
    }
  }

  const [rows, totalCount, statusGroups] = await Promise.all([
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
  ])
  const hasNextPage = rows.length > pageSize
  const nodes = hasNextPage ? rows.slice(0, pageSize) : rows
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
  }
}

export const taskRun = ({ id }: { id: string }) =>
  db.taskRun.findUnique({
    where: { id },
    include: { events: { orderBy: { sequence: 'asc' } } },
  })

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
    db.taskEvent.findMany({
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

  return readSessionTurnTrace({
    tool: run.platform,
    sessionId,
    turn: fullThread ? undefined : reference.turn,
    projectRoot: repoRoot,
  })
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

  if (run.platform === 'deepseek-harness') {
    throw new UserInputError(
      `DSH 外部会话暂不支持网页端 headless 续接，请在终端使用 dsh tui --resume ${sessionId}`
    )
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

  const created = await createTask({
    input: {
      title: run.title.slice(0, 120),
      brief: trimmed,
      acceptance: '基于原会话上下文直接回应本轮追问，输出清晰结论与改动说明。',
      agentSlug,
      priority: 'P1',
      readOnly: Boolean(readOnly),
      useKnowledge: true,
      mode: 'auto',
      projectId: matchedProject?.id ?? null,
    },
  })

  return dispatchTask({
    id: created.id,
    tool: run.platform,
    mode: 'auto',
    note: trimmed,
    resumeSessionIdOverride: sessionId,
  })
}
