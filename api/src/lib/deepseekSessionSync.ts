import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { Prisma } from 'api/db/generated/prisma/client.mts'

import { acquireMutationLock, db, lockTaskRuns } from 'src/lib/db'
import { logger } from 'src/lib/logger'
import { publishTaskRun, type TaskRuntimePubSub } from 'src/lib/runtimeEvents'

import {
  findAntigravityTranscriptFile,
  loadAntigravitySessions,
  summarizeAntigravityLines,
} from './antigravitySessions'
import { loadCodexSessions } from './codexSessions'
import {
  loadDeepSeekSessions,
  summarizeDeepSeekLines,
  type DeepSeekSessionSnapshot,
} from './deepseekSessions'
import { resolveRepoRoot } from './roleEvaluationDispatch'
import { findDshSessionFile, sessionIdFromLog } from './roleEvaluationSessions'
import { parseSessionReference } from './sessionTrace'
import { readZstdLines } from './zstdLines'

const SYNC_INTERVAL_MS = 5_000
const TOKEN_LIMIT = 2_147_483_647

export type WorkspaceProjectMatchCandidate = {
  key: string
  name: string
  repoPath?: string | null
  rootPath?: string | null
  isBuiltin?: boolean
}

const normalizeMatchPath = (value: string) =>
  path.resolve(value.trim()).replace(/[/\\]+$/, '')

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
])

export const buildLocalProjectIdentity = (
  cwdPath?: string | null,
  cwdName?: string | null
): { projectKey: string; projectName: string } | null => {
  const homeNorm = normalizeMatchPath(os.homedir())
  const homeBase = path.basename(homeNorm).toLowerCase()
  const rawCwd = cwdPath?.trim()
  let candidateName = ''

  if (rawCwd) {
    const normalized = normalizeMatchPath(rawCwd)
    if (
      normalized &&
      normalized !== path.sep &&
      normalized !== '/' &&
      normalized !== homeNorm
    ) {
      candidateName = path.basename(normalized)
    }
  }

  if (!candidateName) {
    candidateName = cwdName?.trim() || ''
  }

  const trimmed = candidateName.trim()
  const lower = trimmed.toLowerCase()
  if (
    !trimmed ||
    GENERIC_LOCAL_PROJECT_NAMES.has(lower) ||
    (homeBase && lower === homeBase)
  ) {
    return null
  }

  const slug =
    lower.replace(/[^a-z0-9\u4e00-\u9fa5._-]+/g, '-').replace(/^-+|-+$/g, '') ||
    'workspace'

  return {
    projectKey: `local:${slug}`,
    projectName: trimmed,
  }
}

export const resolveWorkspaceProjectForSnapshot = (
  snapshot: Pick<DeepSeekSessionSnapshot, 'cwdPath' | 'cwdName'>,
  projects: WorkspaceProjectMatchCandidate[]
): { projectKey: string; projectName: string } | null => {
  if (!projects.length) return null
  const normalizedProjects = projects
    .filter(
      (project) => project.key && (project.repoPath || project.rootPath)?.trim()
    )
    .map((project) => ({
      ...project,
      normalizedRoot: normalizeMatchPath(
        (project.repoPath || project.rootPath) as string
      ),
    }))
  if (!normalizedProjects.length) return null

  const rawCwd = snapshot.cwdPath?.trim()
  if (rawCwd) {
    const cwd = normalizeMatchPath(rawCwd)
    const prefixMatches = normalizedProjects
      .filter(
        (project) =>
          cwd === project.normalizedRoot ||
          cwd.startsWith(project.normalizedRoot + path.sep)
      )
      .sort((a, b) => b.normalizedRoot.length - a.normalizedRoot.length)
    if (prefixMatches[0]) {
      return {
        projectKey: prefixMatches[0].key,
        projectName: prefixMatches[0].name,
      }
    }

    const worktreeMatch = rawCwd.match(/[/\\]\.pdt-worktrees[/\\]([^/\\]+)/)
    if (worktreeMatch?.[1]) {
      const byKey = normalizedProjects.find(
        (project) => project.key === worktreeMatch[1]
      )
      if (byKey) {
        return { projectKey: byKey.key, projectName: byKey.name }
      }
    }
  }

  const cwdBase = snapshot.cwdName?.trim()
  if (cwdBase) {
    const byBasename = normalizedProjects.filter(
      (project) => path.basename(project.normalizedRoot) === cwdBase
    )
    if (byBasename.length === 1) {
      return {
        projectKey: byBasename[0].key,
        projectName: byBasename[0].name,
      }
    }
  }

  return null
}

let syncedAt = 0
let pending: Promise<void> | null = null

const bounded = (value: number | undefined) =>
  value !== undefined &&
  Number.isSafeInteger(value) &&
  value >= 0 &&
  value <= TOKEN_LIMIT
    ? value
    : undefined

const referenceFor = (snapshot: DeepSeekSessionSnapshot) =>
  snapshot.platform === 'codex'
    ? `codex-task:${snapshot.sessionId}`
    : snapshot.platform === 'antigravity'
      ? `agy-task:${snapshot.sessionId}`
      : `dsh-task:${snapshot.sessionId}`

const summaryFor = (snapshot: DeepSeekSessionSnapshot) => {
  const platform =
    snapshot.platform === 'codex'
      ? 'Codex'
      : snapshot.platform === 'antigravity'
        ? 'Antigravity'
        : 'DeepSeek Harness'
  return snapshot.cwdName ? `${platform} · ${snapshot.cwdName}` : platform
}

const sameInstant = (
  left: Date | null | undefined,
  right: Date | null | undefined
) => {
  if (left == null || right == null) return left == null && right == null
  return left.getTime() === right.getTime()
}

const findDispatchedRun = async (
  transaction: Prisma.TransactionClient,
  snapshot: DeepSeekSessionSnapshot
) => {
  const [rawSessionId, turn] = snapshot.sessionId.split(':')
  if (turn && turn !== '1') return null
  const sessionId =
    snapshot.platform === 'deepseek-harness'
      ? rawSessionId.replace(/^session-/, '')
      : rawSessionId
  if (!sessionId) return null
  const sessionIds =
    snapshot.platform === 'deepseek-harness'
      ? [sessionId, `session-${sessionId}`]
      : [sessionId]
  const captured = await transaction.taskRun.findFirst({
    where: {
      platform: snapshot.platform,
      taskId: { not: null },
      OR: sessionIds.map((candidate) => ({
        externalReference: { startsWith: 'task:', endsWith: `:${candidate}` },
      })),
    },
    orderBy: { startedAt: 'desc' },
  })
  if (captured) return captured

  const uncaptured = await transaction.taskRun.findMany({
    where: {
      platform: snapshot.platform,
      taskId: { not: null },
      logPath: { not: null },
      externalReference: { startsWith: 'task:' },
    },
    orderBy: { startedAt: 'desc' },
  })
  return (
    uncaptured.find(
      (run) =>
        !parseSessionReference(run.externalReference).sessionId &&
        run.logPath &&
        sessionIds.includes(
          sessionIdFromLog(
            path.join(resolveRepoRoot(), run.logPath),
            snapshot.platform
          ) ?? ''
        )
    ) ?? null
  )
}

const syncSession = async (
  snapshot: DeepSeekSessionSnapshot,
  transaction: Prisma.TransactionClient,
  projects: WorkspaceProjectMatchCandidate[] = []
) => {
  // 工作流的所有岗位会话都归入已有顶层运行；由编排器统一记录状态和用量。
  if (transaction.workflowAttempt) {
    const session = snapshot.sessionId.split(':')[0].replace(/^session-/, '')
    const attempts = await transaction.workflowAttempt.findMany({
      where: {
        OR: [
          { sessionId: { in: [session, `session-${session}`] } },
          { sessionId: null, logPath: { not: null } },
        ],
      },
      include: { step: { include: { workflow: { include: { run: true } } } } },
      orderBy: { startedAt: 'desc' },
    })
    const managed = attempts.find(
      (a) =>
        a.sessionId?.replace(/^session-/, '') === session ||
        (a.logPath &&
          sessionIdFromLog(
            path.join(resolveRepoRoot(), a.logPath),
            snapshot.platform
          )?.replace(/^session-/, '') === session)
    )
    if (managed?.step.workflow.run) {
      const parent = managed.step.workflow.run
      const reference = referenceFor(snapshot)
      const mirror = await transaction.taskEvent.findUnique({
        where: { idempotencyKey: `${reference}:created` },
        include: { taskRun: true },
      })
      if (
        mirror &&
        mirror.taskRunId !== parent.id &&
        !mirror.taskRun.taskId &&
        mirror.taskRun.externalReference === reference
      ) {
        await lockTaskRuns(transaction, [parent.id, mirror.taskRunId])
        const safeMirror = await transaction.taskRun.findFirst({
          where: {
            id: mirror.taskRunId,
            taskId: null,
            externalReference: reference,
            platform: snapshot.platform,
            logPath: null,
            pid: null,
            deliveredArtifacts: { none: {} },
            events: {
              every: {
                idempotencyKey: {
                  in: [`${reference}:created`, `${reference}:usage`],
                },
              },
            },
          },
        })
        if (safeMirror) {
          await transaction.taskEvent.deleteMany({
            where: {
              taskRunId: mirror.taskRunId,
              idempotencyKey: {
                in: [`${reference}:created`, `${reference}:usage`],
              },
            },
          })
          await transaction.taskRun.deleteMany({
            where: {
              id: mirror.taskRunId,
              taskId: null,
              externalReference: reference,
              events: { none: {} },
              deliveredArtifacts: { none: {} },
            },
          })
        }
      }
      return { taskRun: parent, changed: false }
    }
  }
  const externalReference = referenceFor(snapshot)
  const createdKey = `${externalReference}:created`
  const usageKey = `${externalReference}:usage`
  const existingEvent = await transaction.taskEvent.findUnique({
    where: { idempotencyKey: createdKey },
    include: { taskRun: true },
  })
  const summary = summaryFor(snapshot)
  const completedAt =
    snapshot.status === 'COMPLETED' ? snapshot.updatedAt : null
  const tokens = {
    inputTokens: bounded(snapshot.inputTokens) ?? null,
    outputTokens: bounded(snapshot.outputTokens) ?? null,
    cachedTokens: bounded(snapshot.cachedTokens) ?? null,
    modelId: snapshot.modelId ?? null,
  }
  // 运行级 Token 与 usage.synced 事件同源，便于面板按运行直接汇总；
  // 快照缺值时保留旧值，避免一次空快照把已统计的 Token 清零。
  const tokenFields = {
    ...(tokens.inputTokens === null ? {} : { inputTokens: tokens.inputTokens }),
    ...(tokens.outputTokens === null
      ? {}
      : { outputTokens: tokens.outputTokens }),
    ...(tokens.cachedTokens === null
      ? {}
      : { cachedTokens: tokens.cachedTokens }),
  }
  const tokenFieldsChanged = (current: {
    inputTokens?: number | null
    outputTokens?: number | null
    cachedTokens?: number | null
  }) =>
    (tokens.inputTokens !== null &&
      current.inputTokens !== tokens.inputTokens) ||
    (tokens.outputTokens !== null &&
      current.outputTokens !== tokens.outputTokens) ||
    (tokens.cachedTokens !== null &&
      current.cachedTokens !== tokens.cachedTokens)
  const taskRunData = {
    title: snapshot.title,
    status: snapshot.status,
    currentStage: snapshot.stage,
    summary,
    completedAt,
  }

  const dispatched = await findDispatchedRun(transaction, snapshot)
  if (dispatched) {
    const mirror = existingEvent?.taskRun
    const mirrorId = mirror?.id ?? dispatched.id
    await lockTaskRuns(transaction, [dispatched.id, mirrorId])
    const current = await transaction.taskRun.findUniqueOrThrow({
      where: { id: dispatched.id },
    })
    if (mirror && mirror.id !== dispatched.id) {
      const safeMirror = await transaction.taskRun.findFirst({
        where: {
          id: mirror.id,
          externalReference,
          platform: snapshot.platform,
          taskId: null,
          logPath: null,
          pid: null,
          deliveredArtifacts: { none: {} },
          events: { every: { idempotencyKey: { in: [createdKey, usageKey] } } },
        },
      })
      if (!safeMirror) return { taskRun: current, changed: false }
    }

    const latestEvent = await transaction.taskEvent.findFirst({
      where: { taskRunId: current.id },
      orderBy: { sequence: 'desc' },
    })
    if (current.status === 'QUEUED' && !latestEvent) {
      return { taskRun: current, changed: false }
    }
    const usage = await transaction.taskEvent.findUnique({
      where: { idempotencyKey: usageKey },
    })
    const usageData = {
      status: current.status,
      stage: current.currentStage,
      agent: current.primaryAgent,
      summary: '已同步模型与 Token',
      inputTokens: tokens.inputTokens ?? usage?.inputTokens ?? null,
      outputTokens: tokens.outputTokens ?? usage?.outputTokens ?? null,
      cachedTokens: tokens.cachedTokens ?? usage?.cachedTokens ?? null,
      modelId: tokens.modelId ?? usage?.modelId ?? null,
    }
    const hasTokens = Object.values(tokens).some((value) => value !== null)
    const moving = usage && usage.taskRunId !== dispatched.id
    let changed = false
    if (hasTokens || usage) {
      const destination = {
        taskRunId: dispatched.id,
        sequence: (latestEvent?.sequence ?? 0) + 1,
      }
      if (!usage) {
        await transaction.taskEvent.create({
          data: {
            ...destination,
            eventType: 'usage.synced',
            skills: [],
            idempotencyKey: usageKey,
            ...usageData,
          },
        })
        changed = true
      } else if (
        moving ||
        Object.entries(usageData).some(([key, value]) => usage[key] !== value)
      ) {
        await transaction.taskEvent.update({
          where: { id: usage.id },
          data: { ...(moving ? destination : {}), ...usageData },
        })
        changed = true
      }
    }
    if (mirror && mirror.id !== dispatched.id) {
      await transaction.taskEvent.deleteMany({
        where: { taskRunId: mirror.id, idempotencyKey: createdKey },
      })
      await transaction.taskRun.deleteMany({
        where: {
          id: mirror.id,
          taskId: null,
          events: { none: {} },
          deliveredArtifacts: { none: {} },
        },
      })
      changed = true
    }
    if (tokenFieldsChanged(current)) {
      const updated = await transaction.taskRun.update({
        where: { id: current.id },
        data: tokenFields,
      })
      return { taskRun: updated, changed: true }
    }
    return { taskRun: current, changed }
  }

  const matchedProject = resolveWorkspaceProjectForSnapshot(snapshot, projects)
  const fallbackProject = matchedProject
    ? null
    : buildLocalProjectIdentity(snapshot.cwdPath, snapshot.cwdName)
  const resolvedProject = matchedProject || fallbackProject
  const createProjectFields = resolvedProject
    ? {
        projectKey: resolvedProject.projectKey,
        projectName: resolvedProject.projectName,
      }
    : {}
  let taskRun
  let taskRunChanged = false
  if (!existingEvent) {
    const baseRef = externalReference.replace(/:\d+$/, '')
    const linkedExisting =
      transaction.taskRun?.findFirst &&
      (await transaction.taskRun.findFirst({
        where: {
          platform: snapshot.platform,
          taskId: { not: null },
          OR: [
            { externalReference: baseRef },
            { externalReference: { startsWith: `${baseRef}:` } },
          ],
        },
        orderBy: { startedAt: 'desc' },
        select: { taskId: true },
      }))
    taskRun = await transaction.taskRun.create({
      data: {
        ...taskRunData,
        ...tokenFields,
        ...createProjectFields,
        ...(linkedExisting?.taskId ? { taskId: linkedExisting.taskId } : {}),
        platform: snapshot.platform,
        externalReference,
        primaryAgent: snapshot.primaryAgent,
        startedAt: snapshot.startedAt,
        events: {
          create: {
            sequence: 1,
            eventType: 'task.created',
            status: snapshot.status,
            stage: snapshot.stage,
            agent: snapshot.primaryAgent,
            skills: [],
            summary,
            idempotencyKey: createdKey,
          },
        },
      },
    })
    taskRunChanged = true
  } else {
    const current = existingEvent.taskRun
    // 只有快照字段真的变化时才 update；否则 @updatedAt 会被每 20 秒的同步
    // 刷新一次，导致 updatedAt 排序漂移和订阅风暴。
    const tokensChanged = tokenFieldsChanged(current)
    const managedProjectChanged = Boolean(
      matchedProject &&
      (current.projectKey !== matchedProject.projectKey ||
        current.projectName !== matchedProject.projectName)
    )
    const missingProjectFilled = Boolean(
      current.projectKey === null && resolvedProject
    )
    const projectChanged = managedProjectChanged || missingProjectFilled
    const updateProjectFields =
      projectChanged && resolvedProject
        ? {
            projectKey: resolvedProject.projectKey,
            projectName: resolvedProject.projectName,
          }
        : {}
    taskRunChanged =
      tokensChanged ||
      projectChanged ||
      current.title !== taskRunData.title ||
      current.status !== taskRunData.status ||
      current.currentStage !== taskRunData.currentStage ||
      current.summary !== taskRunData.summary ||
      !sameInstant(current.completedAt, taskRunData.completedAt)
    taskRun = taskRunChanged
      ? await transaction.taskRun.update({
          where: { id: current.id },
          data: { ...taskRunData, ...tokenFields, ...updateProjectFields },
        })
      : current
  }

  const usage = await transaction.taskEvent.findUnique({
    where: { idempotencyKey: usageKey },
  })
  const usageData = {
    status: snapshot.status,
    stage: snapshot.stage,
    agent: snapshot.primaryAgent,
    summary: '已同步模型与 Token',
    ...tokens,
  }
  const hasTokenData =
    tokens.modelId !== null ||
    tokens.inputTokens !== null ||
    tokens.outputTokens !== null ||
    tokens.cachedTokens !== null
  let usageChanged = false
  if (usage) {
    usageChanged =
      usage.status !== usageData.status ||
      usage.stage !== usageData.stage ||
      usage.agent !== usageData.agent ||
      usage.summary !== usageData.summary ||
      usage.modelId !== usageData.modelId ||
      usage.inputTokens !== usageData.inputTokens ||
      usage.outputTokens !== usageData.outputTokens ||
      usage.cachedTokens !== usageData.cachedTokens
    if (usageChanged) {
      await transaction.taskEvent.update({
        where: { id: usage.id },
        data: usageData,
      })
    }
  } else if (hasTokenData) {
    await transaction.taskEvent.create({
      data: {
        taskRunId: taskRun.id,
        sequence: 2,
        eventType: 'usage.synced',
        skills: [],
        idempotencyKey: usageKey,
        ...usageData,
      },
    })
    usageChanged = true
  }

  return { taskRun, changed: taskRunChanged || usageChanged }
}

export const upsertDeepSeekSession = async (
  snapshot: DeepSeekSessionSnapshot,
  pubSub?: TaskRuntimePubSub,
  projects?: WorkspaceProjectMatchCandidate[]
) => {
  const workspaceProjects =
    projects ??
    (await db.workspaceProject?.findMany?.({
      select: { key: true, name: true, repoPath: true, isBuiltin: true },
    })) ??
    []
  const result = await db.$transaction(async (transaction) => {
    await acquireMutationLock(transaction, referenceFor(snapshot))
    return syncSession(snapshot, transaction, workspaceProjects)
  })
  if (result.changed) await publishTaskRun(pubSub, result.taskRun)
  return result.taskRun
}

/** 按运行记录的 externalReference 找回它对应的会话快照（找不到说明会话已被清理） */
export const findSessionSnapshot = async (reference: string) => {
  if (!reference) return null

  // dsh 会话能按 sessionId 直接定位文件，只读这一份，避免全量扫描上百个会话
  const parsed = parseSessionReference(reference)
  if (parsed.platform === 'dsh' && parsed.sessionId) {
    const filePath = await findDshSessionFile(parsed.sessionId)
    if (!filePath) return null
    const lines: string[] = []
    try {
      for await (const line of readZstdLines(filePath)) lines.push(line)
    } catch {
      return null
    }
    return (
      summarizeDeepSeekLines(lines, parsed.sessionId).find(
        (snapshot) => referenceFor(snapshot) === reference
      ) ?? null
    )
  }

  if (parsed.platform === 'antigravity' && parsed.sessionId) {
    const filePath = findAntigravityTranscriptFile(parsed.sessionId)
    if (!filePath) return null
    try {
      const text = await readFile(filePath, 'utf8')
      return (
        summarizeAntigravityLines(text.split(/\r?\n/), parsed.sessionId).find(
          (snapshot) => referenceFor(snapshot) === reference
        ) ?? null
      )
    } catch {
      return null
    }
  }

  const snapshots = [
    ...(await loadDeepSeekSessions()),
    ...(await loadCodexSessions()),
    ...(await loadAntigravitySessions()),
  ]
  return (
    snapshots.find((snapshot) => referenceFor(snapshot) === reference) ?? null
  )
}

export const syncDeepSeekSessions = async ({
  pubSub,
  force = false,
}: {
  pubSub?: TaskRuntimePubSub
  force?: boolean
} = {}) => {
  if (
    process.env.NODE_ENV === 'test' &&
    !process.env.DEEPSEEK_SESSION_ROOT &&
    !process.env.ANTIGRAVITY_BRAIN_ROOT
  )
    return
  if (!force && pending) return pending
  if (!force && Date.now() - syncedAt < SYNC_INTERVAL_MS) return

  pending = (async () => {
    const workspaceProjects =
      (await db.workspaceProject?.findMany?.({
        select: { key: true, name: true, repoPath: true, isBuiltin: true },
      })) ?? []
    const snapshots = [
      ...(await loadDeepSeekSessions()),
      ...(await loadCodexSessions()),
      ...(await loadAntigravitySessions()),
    ]
    for (const snapshot of snapshots) {
      await upsertDeepSeekSession(snapshot, pubSub, workspaceProjects)
    }
    const keep = new Set(snapshots.map((snapshot) => referenceFor(snapshot)))
    const imported = await db.taskRun.findMany({
      where: {
        taskId: null,
        OR: [
          { externalReference: { startsWith: 'dsh-session:' } },
          { externalReference: { startsWith: 'dsh-task:' } },
          { externalReference: { startsWith: 'codex-thread:' } },
          { externalReference: { startsWith: 'codex-task:' } },
          { externalReference: { startsWith: 'agy-task:' } },
        ],
      },
      select: { id: true, externalReference: true },
    })
    const staleIds = imported
      .filter(
        (run) => run.externalReference && !keep.has(run.externalReference)
      )
      .map((run) => run.id)
    if (staleIds.length > 0) {
      await db.taskEvent.deleteMany({ where: { taskRunId: { in: staleIds } } })
      await db.taskRun.deleteMany({ where: { id: { in: staleIds } } })
    }
  })()
    .catch((error: unknown) => {
      logger.warn({ err: error }, 'DeepSeek Harness 会话同步失败')
    })
    .finally(() => {
      syncedAt = Date.now()
      pending = null
    })

  return pending
}
