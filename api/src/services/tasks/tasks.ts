import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { Prisma } from 'api/db/generated/prisma/client.mts'

import { UserInputError } from '@cedarjs/graphql-server'

import {
  buildTaskPrompt,
  spawnTaskAgent,
  taskLogPath,
  type AgentToolId,
  type TaskMode,
  type TaskPromptInput,
} from 'src/lib/agentDispatch'
import { hasAntigravityCliConversation } from 'src/lib/antigravitySessions'
import {
  isVaultPath,
  readVaultOrRepoText,
  resolveArtifactsRoot,
  resolveVaultFile,
  toVaultPath,
  writeVaultFile,
} from 'src/lib/artifactVault'
import { acquireMutationLock, db, lockTaskRun } from 'src/lib/db'
import {
  buildLocalProjectIdentity,
  findSessionSnapshot,
} from 'src/lib/deepseekSessionSync'
import {
  buildTaskBranchName,
  buildTaskWorktreePath,
  collectWorktreeDiff,
  ensureTaskWorktree,
  ISOLATION_MODE,
  MERGE_STRATEGY,
  mergeTaskBranchLocal,
  removeTaskWorktree,
  WORKTREE_STATUS,
} from 'src/lib/gitWorktree'
import {
  knowledgeContext,
  knowledgeEvidence,
  knowledgeQuery,
} from 'src/lib/knowledgeContext'
import {
  retrieveKnowledge,
  type KnowledgeResult,
} from 'src/lib/knowledgeRetrieval'
import { logger } from 'src/lib/logger'
import { readTeamAgent, resolveRepoRoot } from 'src/lib/roleEvaluationDispatch'
import { logAgeMs } from 'src/lib/roleEvaluationLog'
import {
  discoverSession,
  findDshSessionFile,
  sessionIdFromLog,
} from 'src/lib/roleEvaluationSessions'
import { syncEvaluationTasks } from 'src/lib/roleEvaluationTasks'
import {
  parseSessionReference,
  readSessionTurnTrace,
} from 'src/lib/sessionTrace'
import {
  artifactAvailability,
  buildTaskContinuation,
  normalizeArtifactPath,
} from 'src/lib/taskContinuation'
import { checkTaskEnvironment } from 'src/lib/taskEnvironment'
import {
  confirmationRequestFromText,
  environmentBlockFromText,
  parseTaskRunOutput,
  type TaskRunOutput,
} from 'src/lib/taskOutput'
import { saveTaskPlan } from 'src/lib/taskPlans'
import { missingDeliverables, precheckTask } from 'src/lib/taskPrecheck'
import { resolveFinishedTaskStatus } from 'src/lib/taskState'
import {
  runRegisteredScheduledScenarioSweeper,
  startTaskTicker,
} from 'src/lib/taskTicker'
import {
  changedFiles,
  computeRunDiffStat,
  snapshotDiffStat,
  snapshotWorkspace,
} from 'src/lib/taskWorkspace'
import {
  advanceWorkflow,
  cancelWorkflow,
  getWorkflow,
  sweepWorkflows,
  syncWorkflowPublication,
} from 'src/lib/workflowRuntime'
import { reconcileRunningEvaluations } from 'src/services/roleEvaluations/roleEvaluations'
import { resolveTaskImages } from 'src/services/taskImages/taskImages'
import {
  resolveOrAdoptWorkspaceProjectId,
  resolveTaskProject,
} from 'src/services/workspaceProjects/workspaceProjects'

const maxConcurrentWorktreeRuns = () => {
  const raw = Number(process.env.MAX_CONCURRENT_WORKTREE_RUNS)
  if (!Number.isFinite(raw) || raw < 1) return 3
  return Math.min(6, Math.floor(raw))
}

const STATUS = {
  DRAFT: 'DRAFT',
  DISPATCHED: 'DISPATCHED',
  RUNNING: 'RUNNING',
  QUEUED: 'QUEUED',
  WAITING_CONFIRMATION: 'WAITING_CONFIRMATION',
  ENVIRONMENT_BLOCKED: 'ENVIRONMENT_BLOCKED',
  AWAITING_APPROVAL: 'AWAITING_APPROVAL',
  AWAITING_REVIEW: 'AWAITING_REVIEW',
  DONE: 'DONE',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const

const ACTIVE_STATUSES = new Set([STATUS.DISPATCHED, STATUS.RUNNING])
const DISPATCHABLE = new Set([
  STATUS.DRAFT,
  STATUS.QUEUED,
  STATUS.AWAITING_APPROVAL,
  STATUS.FAILED,
  STATUS.AWAITING_REVIEW,
  STATUS.CANCELLED,
  STATUS.DONE,
  STATUS.WAITING_CONFIRMATION,
  STATUS.ENVIRONMENT_BLOCKED,
])
const ARTIFACT_KINDS = new Set(['file', 'dir', 'url', 'report'])
const DENY_SEGMENTS = [
  '.git',
  'node_modules',
  '.dsh',
  '.ssh',
  'api/db/generated',
]

const resolveTaskLogAbsolute = (logPath: string, repoRoot: string) =>
  isVaultPath(logPath)
    ? resolveVaultFile(logPath, { repoRoot, allowMissing: true })
    : path.join(repoRoot, logPath)

const alive = (pid: number | null | undefined) => {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException)?.code === 'EPERM'
  }
}

const text = (value: unknown, max: number, label: string) => {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (raw.length > max)
    throw new UserInputError(`${label}不能超过 ${max} 个字符`)
  return raw
}

const requireAgent = (slug: string) => {
  const repoRoot = resolveRepoRoot()
  const agent = readTeamAgent(slug, repoRoot)
  if (!agent) throw new UserInputError(`岗位清单里没有 ${slug}`)
  return { agent, repoRoot }
}

/** 进程已退出的运行 → 任务转为待验收，运行标记完成 */
const reconcileTask = async (
  task: {
    id: string
    agentSlug: string
    title: string
    brief?: string
    acceptance?: string
    status: string
    updatedAt: Date
    planPath?: string | null
    worktreePath?: string | null
    requiresConfirmation?: boolean | null
    project?: { repoPath: string } | null
    runs: Array<{
      id: string
      pid: number | null
      status: string
      platform: string
      mode: string
      summary: string | null
      logPath: string | null
      worktreePath?: string | null
      baselineFiles: unknown
      baselineDiff?: unknown
      diffStat?: unknown
      startedAt: Date
      dispatchContext?: unknown
    }>
  },
  options: { force?: boolean } = {}
) => {
  if ((task as { workflow?: unknown }).workflow)
    return { row: task, changed: false }
  if (!ACTIVE_STATUSES.has(task.status as never))
    return { row: task, changed: false }
  const run = task.runs[0]
  if (!run) return { row: task, changed: false }
  const pendingStartup = run.status === 'QUEUED' && !run.pid
  if (
    pendingStartup &&
    Date.now() - new Date(run.startedAt).getTime() < 120_000
  ) {
    return { row: task, changed: false }
  }
  // force：手动刷新时即使 pid 还活着也按日志判断（识别 pid 复用/僵死）
  if (!options.force && alive(run.pid)) return { row: task, changed: false }

  const finishedAt = new Date()

  // 进程结束后解析日志：交付摘要 + artifact: 约定行
  const repoRoot = resolveRepoRoot()
  const executionRoot =
    (run.worktreePath && existsSync(run.worktreePath)
      ? run.worktreePath
      : task.worktreePath && existsSync(task.worktreePath)
        ? task.worktreePath
        : task.project?.repoPath && existsSync(task.project.repoPath)
          ? task.project.repoPath
          : null) || repoRoot
  const logAbsolute = run.logPath
    ? resolveTaskLogAbsolute(run.logPath, repoRoot)
    : path.join(resolveArtifactsRoot({ repoRoot }), 'logs', 'tasks')
  const output: TaskRunOutput = run.logPath
    ? parseTaskRunOutput({
        logPath: logAbsolute,
        tool: run.platform as AgentToolId,
      })
    : { summary: '', artifacts: [] }
  if (pendingStartup) output.error = '执行进程未能在两分钟内启动，请重新派发'

  const isPlanRun = run.mode === 'plan'
  if (isPlanRun && !output.error && !output.completed) {
    output.error = '方案生成未正常结束，请重新生成方案'
  }
  let planPath: string | undefined
  if (
    isPlanRun &&
    !output.error &&
    !output.confirmationRequest &&
    !output.environmentBlock &&
    run.status !== 'CANCELLED'
  ) {
    try {
      planPath = saveTaskPlan({
        repoRoot,
        taskId: task.id,
        runId: run.id,
        content: output.finalText || '',
      })
      output.artifacts = [{ path: planPath, label: '执行方案', kind: 'report' }]
    } catch (error) {
      output.error = `方案保存失败：${error instanceof Error ? error.message : String(error)}`
      output.artifacts = []
    }
  }
  const blocked =
    !output.error &&
    run.status !== 'CANCELLED' &&
    Boolean(output.environmentBlock)
  const failed = Boolean(output.error)
  const waiting =
    !failed && run.status !== 'CANCELLED' && Boolean(output.confirmationRequest)

  // 产物兜底：比较工作区快照，把这次真正改动过的文件登记为产物
  if (run.baselineFiles && !isPlanRun) {
    const after = await snapshotWorkspace(executionRoot)
    const touched = changedFiles(run.baselineFiles as never, after)
    for (const file of touched.slice(0, 30)) {
      if (output.artifacts.some((item) => item.path === file)) continue
      output.artifacts.push({
        path: file,
        label: path.basename(file),
        kind: /\.md$/i.test(file) ? 'report' : 'file',
        source: 'git',
      })
    }
  }

  // 交付物统计：结束值减派发基线，按顶层目录分组（幂等，已有则不重算）
  // 没有派发基线的运行（会话同步、CLI 创建）无法归因，跳过
  if (!run.diffStat && run.baselineDiff) {
    // 不按文件列表收窄：脏工作区里"改动已脏文件"不会改变 git 状态，
    // 只看状态差集会漏掉这部分，因此用整树 numstat 再减基线归因。
    const diffStat = await computeRunDiffStat({
      repoRoot: executionRoot,
      baseline: run.baselineDiff as never,
    })
    if (diffStat) {
      await db.taskRun
        .update({ where: { id: run.id }, data: { diffStat } })
        .catch((error) => logger.warn({ error }, 'task run diffStat failed'))
    }
  }

  // 验收标准里点名的交付物没生成 → 在结论里说清楚，别让人自己翻
  const missing =
    failed || isPlanRun
      ? []
      : missingDeliverables(
          {
            title: task.title as string,
            brief: (task as { brief?: string }).brief,
            acceptance: (task as { acceptance?: string }).acceptance,
          },
          executionRoot
        )
  const nextStatus = resolveFinishedTaskStatus({
    failed,
    cancelled: run.status === 'CANCELLED',
    blocked,
    waiting,
    isPlanRun,
    requiresConfirmation: task.requiresConfirmation,
  })
  const runStatus =
    nextStatus === STATUS.CANCELLED
      ? 'CANCELLED'
      : failed || blocked
        ? 'FAILED'
        : waiting
          ? 'WAITING_CONFIRMATION'
          : 'COMPLETED'
  if (
    !isPlanRun &&
    task.readOnly &&
    nextStatus === STATUS.AWAITING_REVIEW &&
    output.artifacts.length === 0 &&
    output.summary?.trim()
  ) {
    try {
      const reportPath = toVaultPath(
        'reports',
        run.projectKey || task.project?.key || 'default',
        task.id,
        `${run.id}.md`
      )
      writeVaultFile(reportPath, output.summary.trim(), { repoRoot })
      output.artifacts.push({
        kind: 'report',
        source: 'vault',
        path: reportPath,
        label: `${String(task.title || '任务').slice(0, 48)} · 分析报告`,
      })
    } catch (error) {
      logger.warn(
        { error, taskId: task.id, runId: run.id },
        'failed to save readonly task report to artifact vault'
      )
    }
  }
  const changed = await db.$transaction(async (transaction) => {
    const claimed = await transaction.task.updateMany({
      where: { id: task.id, status: task.status, updatedAt: task.updatedAt },
      data: {
        status: nextStatus,
        ...(nextStatus === STATUS.DONE ? { completedAt: finishedAt } : {}),
        ...(isPlanRun && !waiting && !blocked
          ? { planPath: planPath || null }
          : {}),
        ...(failed
          ? { reviewNote: output.error }
          : blocked
            ? { reviewNote: output.environmentBlock }
            : waiting
              ? { reviewNote: output.confirmationRequest }
              : missing.length
                ? {
                    reviewNote: `缺少验收标准里的交付物：${missing.join('、')}`,
                  }
                : {}),
        ...(blocked
          ? {
              pendingDispatch: {
                ...(run.dispatchContext &&
                typeof run.dispatchContext === 'object' &&
                !Array.isArray(run.dispatchContext)
                  ? run.dispatchContext
                  : {}),
                tool: run.platform,
                mode: run.mode,
                expectedPlanPath: task.planPath,
                sourceRunIds: [run.id],
                originalStatus: task.status,
                submittedAt: new Date().toISOString(),
              },
            }
          : {}),
      },
    })
    if (!claimed.count) return false

    await lockTaskRun(transaction, run.id)
    await transaction.taskRun.update({
      where: { id: run.id },
      data: {
        status: runStatus,
        completedAt: waiting ? null : finishedAt,
        summary: output.error || output.summary || run.summary || null,
        inputTokens: output.usage?.inputTokens ?? null,
        outputTokens: output.usage?.outputTokens ?? null,
        cachedTokens: output.usage?.cachedTokens ?? null,
      },
    })
    await acquireMutationLock(transaction, 'task-artifact:' + task.id)
    const existing = await transaction.taskArtifact.findMany({
      where: { taskId: task.id },
      select: { path: true },
    })
    const known = new Set(
      existing.map((item) => normalizeArtifactPath(item.path))
    )
    const delivered = [
      ...new Map(
        output.artifacts.map((item) => [normalizeArtifactPath(item.path), item])
      ).entries(),
    ]
    for (const [artifactPath, item] of delivered) {
      if (known.has(artifactPath)) {
        const matching = existing.filter(
          (artifact) => normalizeArtifactPath(artifact.path) === artifactPath
        )
        await transaction.taskArtifact.updateMany({
          where: {
            taskId: task.id,
            path: { in: matching.map((artifact) => artifact.path) },
          },
          data: { lastRunId: run.id },
        })
      } else {
        await transaction.taskArtifact.create({
          data: {
            taskId: task.id,
            kind: item.kind,
            source: item.source || 'item',
            path: artifactPath,
            label: item.label,
            lastRunId: run.id,
          },
        })
      }
    }
    const lastEvent = await transaction.taskEvent.findFirst({
      where: { taskRunId: run.id },
      orderBy: { sequence: 'desc' },
    })
    await transaction.taskEvent.create({
      data: {
        taskRunId: run.id,
        sequence: (lastEvent?.sequence || 0) + 1,
        eventType: blocked
          ? 'task.environment_blocked'
          : waiting
            ? 'task.waiting_confirmation'
            : 'task.finished',
        status: runStatus,
        stage: isPlanRun ? 'PLANNING' : 'DELIVERY',
        agent: task.agentSlug,
        summary: (
          output.error ||
          output.environmentBlock ||
          output.confirmationRequest ||
          output.summary ||
          '执行结束'
        ).slice(0, 1000),
        idempotencyKey: `${run.id}:finished`,
      },
    })
    return true
  })
  if (!changed) return { row: task, changed: true }

  // 该岗位腾出来了：把排队中的下一个任务自动拉起来
  await promoteQueuedFor(task.agentSlug as string)

  return {
    row: {
      ...task,
      status: nextStatus,
      runs: [{ ...run, status: runStatus }],
    },
    changed: true,
  }
}

const withRelations = {
  workflow: true,
  project: true,
  runs: { orderBy: { startedAt: 'desc' as const }, take: 5 },
  artifacts: {
    orderBy: { createdAt: 'asc' as const },
    include: { lastRun: { select: { projectName: true } } },
  },
}

const EVALUATION_SYNC_INTERVAL_MS = 5_000
let evaluationSyncedAt = 0

/** 评估任务的结论同步：读看板时最多 5 秒触发一次，避免每次轮询都扫库 */
const syncEvaluationTasksForRead = async () => {
  if (Date.now() - evaluationSyncedAt < EVALUATION_SYNC_INTERVAL_MS) return
  evaluationSyncedAt = Date.now()
  await syncEvaluationTasks()
}

export const tasks = async ({
  status,
  statuses,
  agentSlug,
  projectId,
  includeArchived = false,
  archivedOnly = false,
  from,
  to,
}: {
  status?: string | null
  statuses?: string[] | null
  agentSlug?: string | null
  projectId?: string | null
  includeArchived?: boolean | null
  archivedOnly?: boolean | null
  from?: Date | string | null
  to?: Date | string | null
} = {}) => {
  if (status && statuses)
    throw new UserInputError('status 与 statuses 不能同时传入')
  if (
    statuses?.some((value) => !Object.values(STATUS).includes(value as never))
  ) {
    throw new UserInputError('任务状态无效')
  }
  await syncEvaluationTasksForRead()

  const normalizedProjectId = projectId?.trim() || undefined
  let projectWhere: Record<string, unknown> = {}
  if (normalizedProjectId) {
    const selectedProject = await db.workspaceProject?.findUnique?.({
      where: { id: normalizedProjectId },
      select: { id: true, isBuiltin: true },
    })
    projectWhere = selectedProject?.isBuiltin
      ? { OR: [{ projectId: selectedProject.id }, { projectId: null }] }
      : { projectId: normalizedProjectId }
  }

  const where = {
    ...(status ? { status } : {}),
    ...(statuses ? { status: { in: statuses } } : {}),
    ...(agentSlug ? { agentSlug } : {}),
    ...(archivedOnly
      ? { archivedAt: { not: null } }
      : !includeArchived
        ? { archivedAt: null }
        : {}),
    ...projectWhere,
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {}),
  }

  const rows = await db.task.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }],
    take: 100,
    include: withRelations,
  })

  let changed = false
  for (const row of rows) {
    const result = await reconcileTask(row as never)
    changed = changed || result.changed
  }

  if (!changed) return rows

  // 有执行刚结束：重新取一次，带上自动登记的产物与新状态
  return db.task.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }],
    take: 100,
    include: withRelations,
  })
}

export const task = async ({ id }: { id: string }) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')

  const result = await reconcileTask(row as never)
  if (!result.changed) return row

  return db.task.findUnique({ where: { id }, include: withRelations })
}

export type CreateTaskInput = {
  title: string
  brief: string
  acceptance?: string | null
  agentSlug: string
  priority?: string | null
  dueAt?: string | null
  readOnly?: boolean | null
  useKnowledge?: boolean | null
  mode?: string | null
  projectId?: string | null
  baseBranch?: string | null
  isolationMode?: string | null
  requiresConfirmation?: boolean | null
}

export const createTask = async ({ input }: { input: CreateTaskInput }) => {
  const title = text(input?.title, 120, '标题')
  if (!title) throw new UserInputError('标题不能为空')

  const brief = text(input?.brief, 4000, '需求正文')
  if (!brief) throw new UserInputError('需求正文不能为空')

  const agentSlug = text(input?.agentSlug, 120, '岗位')
  if (!agentSlug) throw new UserInputError('请选择执行岗位')
  requireAgent(agentSlug)

  const priority = text(input?.priority || 'P1', 8, '优先级') || 'P1'
  if (!['P0', 'P1', 'P2'].includes(priority)) {
    throw new UserInputError('优先级只能是 P0 / P1 / P2')
  }

  const readOnly = Boolean(input?.readOnly)
  const isolationMode = readOnly
    ? ISOLATION_MODE.SHARED
    : input?.isolationMode === ISOLATION_MODE.SHARED
      ? ISOLATION_MODE.SHARED
      : ISOLATION_MODE.WORKTREE

  const rawProjectId = text(input?.projectId, 128, '目标项目') || null
  let resolvedProjectId: string | null = null
  let resolvedBaseBranch = text(input?.baseBranch, 120, '基线分支') || null
  if (rawProjectId) {
    const projectId = await resolveOrAdoptWorkspaceProjectId(rawProjectId)
    const project = await resolveTaskProject(projectId)
    resolvedProjectId = project.id
    if (!resolvedBaseBranch) resolvedBaseBranch = project.defaultBranch
  }

  return db.task.create({
    data: {
      title,
      brief,
      acceptance: text(input?.acceptance, 2000, '验收标准'),
      agentSlug,
      priority,
      status: STATUS.DRAFT,
      readOnly,
      // 默认使用知识库；显式关掉时本条任务不检索
      useKnowledge: input?.useKnowledge === false ? false : true,
      requiresConfirmation: input?.requiresConfirmation === false ? false : true,
      mode: input?.mode === 'plan' ? 'plan' : 'auto',
      projectId: resolvedProjectId,
      baseBranch: resolvedBaseBranch,
      isolationMode,
      dueAt: input?.dueAt ? new Date(input.dueAt) : null,
    },
    include: withRelations,
  })
}

export const updateTask = async ({
  id,
  input,
}: {
  id: string
  input: Partial<CreateTaskInput>
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (row.workflow)
    throw new UserInputError(
      '工作流任务请使用步骤操作，不能通过普通任务接口修改或跳过步骤'
    )
  if (
    ACTIVE_STATUSES.has(row.status as never) ||
    row.status === STATUS.QUEUED
  ) {
    throw new UserInputError('任务执行中，不能修改需求')
  }

  const data: Record<string, unknown> = {}
  if (input?.title !== undefined) {
    const title = text(input.title, 120, '标题')
    if (!title) throw new UserInputError('标题不能为空')
    data.title = title
  }
  if (input?.brief !== undefined) {
    const brief = text(input.brief, 4000, '需求正文')
    if (!brief) throw new UserInputError('需求正文不能为空')
    data.brief = brief
  }
  if (input?.acceptance !== undefined) {
    data.acceptance = text(input.acceptance, 2000, '验收标准')
  }
  if (input?.agentSlug !== undefined) {
    requireAgent(text(input.agentSlug, 120, '岗位'))
    data.agentSlug = input.agentSlug
  }
  if (input?.priority !== undefined) data.priority = input.priority
  if (input?.requiresConfirmation !== undefined) {
    data.requiresConfirmation = Boolean(input.requiresConfirmation)
  }
  if (input?.readOnly !== undefined) {
    data.readOnly = Boolean(input.readOnly)
    if (data.readOnly) data.isolationMode = ISOLATION_MODE.SHARED
  }
  if (input?.isolationMode !== undefined && !data.readOnly) {
    const nextIsolation =
      input.isolationMode === ISOLATION_MODE.SHARED
        ? ISOLATION_MODE.SHARED
        : ISOLATION_MODE.WORKTREE
    if (
      row.worktreePath &&
      row.worktreeStatus === WORKTREE_STATUS.ACTIVE &&
      nextIsolation !== row.isolationMode
    ) {
      throw new UserInputError(
        '任务已存在活跃的 Worktree，请先清理后再切换隔离模式'
      )
    }
    data.isolationMode = nextIsolation
  }
  if (input?.projectId !== undefined) {
    const rawNextProjectId = text(input.projectId, 128, '目标项目') || null
    const nextProjectId = rawNextProjectId
      ? await resolveOrAdoptWorkspaceProjectId(rawNextProjectId)
      : null
    if (
      row.worktreePath &&
      row.worktreeStatus === WORKTREE_STATUS.ACTIVE &&
      nextProjectId !== row.projectId
    ) {
      throw new UserInputError(
        '任务已存在活跃的 Worktree，请先清理后再更换目标项目'
      )
    }
    if (nextProjectId) {
      const project = await resolveTaskProject(nextProjectId)
      data.projectId = project.id
      if (input.baseBranch === undefined)
        data.baseBranch = project.defaultBranch
    } else {
      data.projectId = null
    }
  }
  if (input?.baseBranch !== undefined) {
    data.baseBranch = text(input.baseBranch, 120, '基线分支') || null
  }
  if (input?.useKnowledge !== undefined) {
    data.useKnowledge = Boolean(input.useKnowledge)
  }
  if (input?.mode !== undefined)
    data.mode = input.mode === 'plan' ? 'plan' : 'auto'
  if (input?.dueAt !== undefined) {
    data.dueAt = input.dueAt ? new Date(input.dueAt) : null
  }

  const changesPlan = (
    [
      'title',
      'brief',
      'acceptance',
      'agentSlug',
      'readOnly',
      'useKnowledge',
      'mode',
    ] as const
  ).some((field) => data[field] !== undefined && data[field] !== row[field])
  if (changesPlan && pendingTaskConfirmation(row)) {
    throw new UserInputError(
      '任务有待确认事项，请先确认或取消任务后再修改执行需求'
    )
  }
  if (changesPlan && taskEnvironmentBlock(row)) {
    data.status = STATUS.DRAFT
    data.planPath = null
    data.pendingDispatch = Prisma.DbNull
    data.reviewNote = null
  }
  if (changesPlan && row.status === STATUS.AWAITING_APPROVAL) {
    data.status = STATUS.DRAFT
    data.planPath = null
  }
  const updated = await db.task.updateMany({
    where: { id, status: row.status, updatedAt: row.updatedAt },
    data,
  })
  if (!updated.count) throw new UserInputError('任务状态已变化，请刷新后重试')
  return db.task.findUnique({ where: { id }, include: withRelations })
}

const taskEnvironmentBlock = (row: {
  status: string
  reviewNote?: string | null
  runs: Array<{
    id: string
    status: string
    summary?: string | null
    logPath?: string | null
    platform: string
  }>
}) => {
  if ((row as { workflow?: unknown }).workflow) return null
  if (row.status === STATUS.ENVIRONMENT_BLOCKED)
    return { prompt: row.reviewNote || '请检查执行环境后重试。' }
  if (
    ![STATUS.AWAITING_REVIEW, STATUS.WAITING_CONFIRMATION].includes(
      row.status as never
    )
  )
    return null
  const latest = row.runs[0]
  if (!latest || !['COMPLETED', 'WAITING_CONFIRMATION'].includes(latest.status))
    return null
  const output = latest.logPath
    ? parseTaskRunOutput({
        logPath: path.join(resolveRepoRoot(), latest.logPath),
        tool: latest.platform as AgentToolId,
      })
    : null
  const prompt =
    output?.environmentBlock ||
    environmentBlockFromText(latest.summary || '') ||
    (row.status === STATUS.WAITING_CONFIRMATION
      ? environmentBlockFromText(`待确认：${row.reviewNote || ''}`)
      : undefined)
  return prompt ? { prompt } : null
}

const pendingTaskConfirmation = (row: {
  status: string
  reviewNote?: string | null
  runs: Array<{
    id: string
    status: string
    summary?: string | null
    logPath?: string | null
    platform: string
    mode?: string
  }>
}) => {
  if ((row as { workflow?: unknown }).workflow) return null
  if (taskEnvironmentBlock(row)) return null
  const latest = row.runs[0]
  if (
    !latest ||
    ![STATUS.WAITING_CONFIRMATION, STATUS.AWAITING_REVIEW].includes(
      row.status as never
    )
  )
    return null
  if (!['WAITING_CONFIRMATION', 'COMPLETED'].includes(latest.status))
    return null
  if (row.status === STATUS.WAITING_CONFIRMATION && row.reviewNote) {
    return { runId: latest.id, prompt: row.reviewNote }
  }
  const output = latest.logPath
    ? parseTaskRunOutput({
        logPath: path.join(resolveRepoRoot(), latest.logPath),
        tool: latest.platform as AgentToolId,
      })
    : null
  if (output?.error) return null
  const prompt =
    output?.confirmationRequest ||
    confirmationRequestFromText(latest.summary || '')
  return prompt ? { runId: latest.id, prompt } : null
}

export const confirmTaskContinuation = async ({
  id,
  runId,
  note,
}: {
  id: string
  runId: string
  note?: string | null
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (pendingTaskConfirmation(row)?.runId !== runId) {
    throw new UserInputError('待确认事项已变化，请刷新后重新确认')
  }
  const latest = row.runs[0]
  return dispatchTask({
    id,
    confirmationRunId: runId,
    mode: latest.mode as TaskMode,
    expectedPlanPath: row.planPath,
    tool: latest.platform,
    note: text(note, 1500, '确认意见') || '同意按所列待确认事项继续。',
  })
}

export const retryTaskEnvironment = async ({ id }: { id: string }) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row || !taskEnvironmentBlock(row))
    throw new UserInputError('环境阻塞状态已变化，请刷新后重试')
  return dispatchTask({
    id,
    retryEnvironment: true,
    tool: row.runs[0]?.platform,
    mode: row.runs[0]?.mode as TaskMode,
    expectedPlanPath: row.planPath,
  })
}

/** 派发：生成一次 TaskRun 并拉起本地 agent */
export const dispatchTask = async ({
  id,
  tool,
  mode,
  revisionNote,
  expectedPlanPath,
  note,
  resumeQueued = false,
  confirmationRunId,
  retryEnvironment = false,
  resumeSessionIdOverride,
  cwdOverride,
  continuedFromSessionId,
  preserveUnregisteredProject = false,
  originProjectKey,
  originProjectName,
}: {
  id: string
  tool?: string
  mode?: TaskMode
  revisionNote?: string
  expectedPlanPath?: string | null
  resumeQueued?: boolean
  confirmationRunId?: string
  retryEnvironment?: boolean
  resumeSessionIdOverride?: string | null
  cwdOverride?: string | null
  continuedFromSessionId?: string | null
  preserveUnregisteredProject?: boolean
  originProjectKey?: string | null
  originProjectName?: string | null
  /** 本轮修改要求独立保存，不占用验收意见。 */
  note?: string | null
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (row.workflow)
    throw new UserInputError(
      '工作流任务请使用步骤操作，不能通过普通任务接口修改或跳过步骤'
    )
  if (row.status === STATUS.QUEUED && !resumeQueued) {
    throw new UserInputError('任务已在排队，请等待启动或先取消排队')
  }
  const environmentBlock = taskEnvironmentBlock(row)
  if (retryEnvironment && !environmentBlock)
    throw new UserInputError('环境阻塞状态已变化，请刷新后重试')
  let saved = (
    [STATUS.QUEUED, STATUS.ENVIRONMENT_BLOCKED].includes(row.status as never)
      ? row.pendingDispatch
      : null
  ) as {
    tool: string
    mode: TaskMode
    note: string
    revisionNote?: string
    expectedPlanPath?: string
    sourceRunIds: string[]
    previousReviewNote?: string
    originalStatus: string
    submittedAt: string
    confirmationRunId?: string
  } | null
  if (retryEnvironment && environmentBlock && !saved && row.runs[0]) {
    const previous = row.runs[0]
    const context = previous.dispatchContext as Record<string, unknown> | null
    saved = {
      tool: previous.platform,
      mode: previous.mode as TaskMode,
      note: typeof context?.note === 'string' ? context.note : '',
      revisionNote:
        typeof context?.revisionNote === 'string'
          ? context.revisionNote
          : undefined,
      expectedPlanPath:
        typeof context?.expectedPlanPath === 'string'
          ? context.expectedPlanPath
          : row.planPath,
      sourceRunIds: [previous.id],
      previousReviewNote:
        typeof context?.previousReviewNote === 'string'
          ? context.previousReviewNote
          : undefined,
      confirmationRunId:
        typeof context?.confirmationRunId === 'string'
          ? context.confirmationRunId
          : undefined,
      originalStatus: row.status,
      submittedAt: new Date().toISOString(),
    }
  }
  if (saved) {
    tool = saved.tool
    mode = saved.mode
    note = saved.note
    revisionNote = saved.revisionNote
    expectedPlanPath = saved.expectedPlanPath
    confirmationRunId = saved.confirmationRunId
  }
  const confirmation = pendingTaskConfirmation(row)
  if (environmentBlock && !retryEnvironment)
    throw new UserInputError('请先检查环境并使用环境重试入口')
  if (confirmation && !confirmationRunId) {
    throw new UserInputError('请先查看待确认事项并确认后继续')
  }
  if (
    confirmationRunId &&
    !saved &&
    confirmation?.runId !== confirmationRunId
  ) {
    throw new UserInputError('待确认事项已变化，请刷新后重新确认')
  }
  tool = tool || row.runs[0]?.platform || 'codex'
  if (!['codex', 'deepseek-harness', 'antigravity'].includes(tool)) {
    throw new UserInputError('不支持的执行平台')
  }
  if (!DISPATCHABLE.has(row.status as never)) {
    throw new UserInputError(`当前状态（${row.status}）不能派发`)
  }

  const runMode: TaskMode = mode || ((row.mode as TaskMode) ?? 'auto')
  if (row.status === STATUS.AWAITING_APPROVAL && runMode === 'auto') {
    throw new UserInputError('方案待确认：请先批准方案再执行')
  }
  if (runMode === 'execute') {
    if (
      (row.status !== STATUS.AWAITING_APPROVAL &&
        !confirmationRunId &&
        !environmentBlock &&
        !(saved?.mode === 'execute')) ||
      !row.planPath
    ) {
      throw new UserInputError('没有可批准的方案')
    }
    if (!expectedPlanPath || row.planPath !== expectedPlanPath) {
      throw new UserInputError('方案版本已变化，请重新审阅后批准')
    }
    if (!readRepoText(row.planPath).trim()) {
      throw new UserInputError('方案正文为空，不能执行')
    }
  }

  const { repoRoot } = requireAgent(row.agentSlug)
  const reworkNote = text(note, 4000, '修改要求')

  const sourceRuns = await db.taskRun.findMany({
    where: {
      taskId: id,
      ...(saved ? { id: { in: saved.sourceRunIds } } : {}),
      status: {
        in: ['COMPLETED', 'FAILED', 'CANCELLED', 'WAITING_CONFIRMATION'],
      },
    },
    orderBy: { startedAt: 'desc' },
    take: 5,
  })
  const totalRuns = await db.taskRun.count({
    where: {
      taskId: id,
      status: {
        in: ['COMPLETED', 'FAILED', 'CANCELLED', 'WAITING_CONFIRMATION'],
      },
    },
  })
  const cleanContinuedFrom =
    typeof continuedFromSessionId === 'string' && continuedFromSessionId.trim()
      ? continuedFromSessionId.trim()
      : null
  const request = saved || {
    tool,
    mode: runMode,
    note: reworkNote,
    revisionNote,
    expectedPlanPath,
    sourceRunIds: sourceRuns.map((run) => run.id),
    previousReviewNote: confirmation?.prompt || row.reviewNote,
    originalStatus: row.status,
    submittedAt: new Date().toISOString(),
    ...(confirmationRunId ? { confirmationRunId } : {}),
    ...(cleanContinuedFrom
      ? { continuedFromSessionId: cleanContinuedFrom }
      : {}),
  }
  // JSON 快照保存续接依据和确认范围，不保存完整提示词、会话或文件正文。
  const requestJson = JSON.parse(JSON.stringify(request))
  const startedAt = new Date()
  const logRelative = taskLogPath(row.id, startedAt)
  const logAbsolute = resolveTaskLogAbsolute(logRelative, repoRoot)
  let promptInput: TaskPromptInput = {
    title: row.title,
    brief: row.brief,
    acceptance: row.acceptance,
    agentSlug: row.agentSlug,
    readOnly: runMode === 'plan' ? true : row.readOnly,
    mode: runMode,
    planPath: row.planPath,
    revisionNote: revisionNote || reworkNote || undefined,
    continuation: '',
  }

  // 需求/验收标准里引用的图片 → codex --image 附件
  const images = await resolveTaskImages(`${row.brief}\n${row.acceptance}`)
  const project = await resolveTaskProject(row.projectId).catch(() => ({
    id: row.projectId || null,
    key: 'digital-team',
    name: '个人数字团队',
    repoPath: repoRoot,
    defaultBranch: 'main',
    symlinkPaths: [] as string[],
  }))
  const resolvedCwdOverride =
    typeof cwdOverride === 'string' &&
    cwdOverride.trim() &&
    existsSync(cwdOverride.trim())
      ? path.resolve(cwdOverride.trim())
      : null
  const localCwdProject =
    !row.projectId && resolvedCwdOverride
      ? buildLocalProjectIdentity(resolvedCwdOverride, null)
      : null
  const keepUnregistered =
    !row.projectId &&
    (Boolean(resolvedCwdOverride) || preserveUnregisteredProject)
  const runProjectKey = keepUnregistered
    ? originProjectKey?.trim() || localCwdProject?.projectKey || null
    : project.key
  const runProjectName = keepUnregistered
    ? originProjectName?.trim() || localCwdProject?.projectName || null
    : project.name
  const shouldAttachProjectId = Boolean(
    project.id && !row.projectId && !keepUnregistered
  )
  const targetRepoRoot = resolvedCwdOverride || project.repoPath || repoRoot
  const hasGitDir = existsSync(path.join(targetRepoRoot, '.git'))
  const usesWorktree =
    !row.readOnly &&
    runMode !== 'plan' &&
    row.isolationMode === ISOLATION_MODE.WORKTREE &&
    hasGitDir
  const targetBaseBranch = row.baseBranch || project.defaultBranch || 'main'
  const environment = await checkTaskEnvironment(
    { ...row, mode: runMode },
    repoRoot
  )
  let spawned
  let knowledge: KnowledgeResult | undefined
  let executionRoot = targetRepoRoot
  let worktreeContext: {
    projectName: string
    sourceRepoPath: string
    worktreePath: string
    branchName: string
    baseBranch: string
    linkedPaths?: string[]
  } | null = null
  const run = await db.$transaction(async (transaction) => {
    const lockKey = usesWorktree
      ? 'task-worktree-dispatch'
      : `task-agent:${row.agentSlug}`
    await acquireMutationLock(transaction, lockKey)
    const recordConfirmation = async () => {
      if (!confirmationRunId || saved) return
      await lockTaskRun(transaction, confirmationRunId)
      const currentRun = await transaction.taskRun.findUnique({
        where: { id: confirmationRunId },
      })
      if (
        !currentRun ||
        currentRun.taskId !== row.id ||
        currentRun.status !== row.runs[0]?.status ||
        !['WAITING_CONFIRMATION', 'COMPLETED'].includes(currentRun.status)
      ) {
        throw new UserInputError('待确认运行状态已变化，请刷新后重新确认')
      }
      await transaction.taskRun.updateMany({
        where: {
          id: confirmationRunId,
          taskId: row.id,
          status: 'WAITING_CONFIRMATION',
        },
        data: { status: 'COMPLETED', completedAt: startedAt },
      })
      const last = await transaction.taskEvent.findFirst({
        where: { taskRunId: confirmationRunId },
        orderBy: { sequence: 'desc' },
      })
      await transaction.taskEvent.create({
        data: {
          taskRunId: confirmationRunId,
          sequence: (last?.sequence || 0) + 1,
          eventType: 'task.confirmed',
          status: 'COMPLETED',
          stage: row.runs[0]?.currentStage || 'EXECUTION',
          agent: row.agentSlug,
          summary: `人工确认：${reworkNote}`.slice(0, 1000),
          idempotencyKey: `${confirmationRunId}:confirmed`,
        },
      })
    }
    const closeLegacyEnvironmentWait = async () => {
      const previous = row.runs[0]
      if (!retryEnvironment || previous?.status !== 'WAITING_CONFIRMATION')
        return
      await lockTaskRun(transaction, previous.id)
      const closed = await transaction.taskRun.updateMany({
        where: {
          id: previous.id,
          taskId: row.id,
          status: 'WAITING_CONFIRMATION',
        },
        data: { status: 'FAILED', completedAt: startedAt },
      })
      if (!closed.count)
        throw new UserInputError('环境阻塞运行状态已变化，请刷新后重试')
      const last = await transaction.taskEvent.findFirst({
        where: { taskRunId: previous.id },
        orderBy: { sequence: 'desc' },
      })
      await transaction.taskEvent.create({
        data: {
          taskRunId: previous.id,
          sequence: (last?.sequence || 0) + 1,
          eventType: 'task.environment_retry',
          status: 'FAILED',
          stage: previous.currentStage || 'EXECUTION',
          agent: row.agentSlug,
          summary: '环境阻塞已转为修复后重试，结束旧的等待记录。',
          idempotencyKey: `${previous.id}:environment-retry`,
        },
      })
    }
    const active = await transaction.taskRun.findMany({
      where: usesWorktree
        ? {
            mode: { not: 'workflow' },
            worktreePath: { not: null },
            status: { in: ['QUEUED', 'RUNNING'] },
          }
        : {
            primaryAgent: row.agentSlug,
            mode: { not: 'workflow' },
            worktreePath: null,
            status: { in: ['QUEUED', 'RUNNING'] },
          },
    })
    if (!environment.ready) {
      const stopped = await transaction.task.updateMany({
        where: { id: row.id, status: row.status, updatedAt: row.updatedAt },
        data: {
          status: STATUS.ENVIRONMENT_BLOCKED,
          pendingDispatch: requestJson,
          reviewNote: environment.checks
            .filter((check) => check.status === 'BLOCKED')
            .map((check) => `${check.label}：${check.detail}\n${check.remedy}`)
            .join('\n')
            .slice(0, 2000),
        },
      })
      if (!stopped.count)
        throw new UserInputError('任务状态已变化，请刷新后重试')
      await recordConfirmation()
      await closeLegacyEnvironmentWait()
      return null
    }
    const workflowBusy =
      !usesWorktree && transaction.workflowAttempt
        ? await transaction.workflowAttempt.count({
            where: {
              status: { in: ['QUEUED', 'RUNNING'] },
              step: { agentSlug: row.agentSlug },
            },
          })
        : 0
    const aliveActive = active.filter(
      (candidate) =>
        alive(candidate.pid) ||
        (candidate.status === 'QUEUED' && !candidate.pid)
    )
    const shouldQueue = usesWorktree
      ? aliveActive.length >= maxConcurrentWorktreeRuns()
      : Boolean(workflowBusy || aliveActive.length > 0)
    if (shouldQueue) {
      if (row.status === STATUS.QUEUED) return null
      const queued = await transaction.task.updateMany({
        where: { id: row.id, status: row.status, updatedAt: row.updatedAt },
        data: {
          status: STATUS.QUEUED,
          pendingDispatch: requestJson,
          completedAt: null,
          reviewedAt: null,
          reviewNote: null,
        },
      })
      if (!queued.count)
        throw new UserInputError('任务状态已变化，请刷新后重试')
      await recordConfirmation()
      await closeLegacyEnvironmentWait()
      return null
    }
    const claimed = await transaction.task.updateMany({
      where: { id: row.id, status: row.status, updatedAt: row.updatedAt },
      data: {
        status: STATUS.DISPATCHED,
        ...(runMode === 'plan' ? { planPath: null } : {}),
        ...(revisionNote ? { planNote: revisionNote } : {}),
        ...(shouldAttachProjectId ? { projectId: project.id } : {}),
        completedAt: null,
        reviewedAt: null,
        reviewNote: null,
        pendingDispatch: Prisma.DbNull,
      },
    })
    if (!claimed.count) throw new UserInputError('任务状态已变化，请刷新后重试')
    await recordConfirmation()
    await closeLegacyEnvironmentWait()
    const reserved = await transaction.taskRun.create({
      data: {
        title: row.title,
        platform: tool,
        primaryAgent: row.agentSlug,
        status: 'QUEUED',
        currentStage: runMode === 'plan' ? 'PLANNING' : 'EXECUTION',
        taskId: row.id,
        logPath: logRelative,
        mode: runMode,
        dispatchContext: requestJson,
        projectKey: runProjectKey,
        projectName: runProjectName,
        worktreePath: usesWorktree
          ? row.worktreePath ||
            buildTaskWorktreePath(runProjectKey || project.key, row.id)
          : null,
        branchName: usesWorktree
          ? row.branchName || buildTaskBranchName(row.id)
          : null,
        externalReference: `task:${row.id}`,
        startedAt,
      },
    })
    const reservedTask = await transaction.task.findUniqueOrThrow({
      where: { id: row.id },
    })
    return { ...reserved, taskVersion: reservedTask.updatedAt }
  })
  if (!run)
    return db.task.findUnique({ where: { id: row.id }, include: withRelations })
  try {
    if (usesWorktree) {
      const wt = await ensureTaskWorktree({
        repoPath: targetRepoRoot,
        worktreePath:
          row.worktreePath || buildTaskWorktreePath(project.key, row.id),
        branchName: row.branchName || buildTaskBranchName(row.id),
        baseBranch: targetBaseBranch,
        existingBaseCommit: row.baseCommit,
        symlinkPaths: project.symlinkPaths || [],
      })
      executionRoot = wt.worktreePath
      worktreeContext = {
        projectName: project.name,
        sourceRepoPath: targetRepoRoot,
        worktreePath: wt.worktreePath,
        branchName: wt.branchName,
        baseBranch: wt.baseBranch,
        linkedPaths: wt.linkedPaths,
      }
      await db.task.update({
        where: { id: row.id },
        data: {
          baseBranch: wt.baseBranch,
          baseCommit: wt.baseCommit,
          branchName: wt.branchName,
          worktreePath: wt.worktreePath,
          worktreeStatus: WORKTREE_STATUS.ACTIVE,
        },
      })
      const refreshedTask = await db.task.findUniqueOrThrow({
        where: { id: row.id },
        select: { updatedAt: true },
      })
      run.taskVersion = refreshedTask.updatedAt
    }

    const continuation = await buildTaskContinuation({
      taskId: id,
      runs: sourceRuns,
      totalRuns,
      artifacts: row.artifacts,
      note: reworkNote,
      reviewNote: request.previousReviewNote,
      repoRoot: executionRoot,
    })
    promptInput = {
      ...promptInput,
      continuation: continuation.text,
      teamRoot: repoRoot,
      worktreeContext,
    }
    await db.taskRun.update({
      where: { id: run.id },
      data: {
        dispatchContext: { ...requestJson, ...continuation.metadata },
      },
    })
    // 任务里关掉知识库时不发起检索，按"未启用"记录，派发照常继续
    knowledge =
      row.useKnowledge === false
        ? {
            status: 'disabled',
            mode: 'optional',
            items: [],
            elapsedMs: 0,
            filteredOut: 0,
          }
        : await retrieveKnowledge({
            agentSlug: row.agentSlug,
            query: knowledgeQuery(promptInput),
          })
    const current = await db.task.findFirst({
      where: {
        id: row.id,
        status: STATUS.DISPATCHED,
        updatedAt: run.taskVersion,
        runs: { some: { id: run.id, status: 'QUEUED' } },
      },
      select: { id: true },
    })
    if (!current) throw new UserInputError('任务已取消或状态已变化')
    if (
      knowledge.mode === 'required' &&
      !['disabled', 'hit'].includes(knowledge.status)
    ) {
      throw new UserInputError(`知识库证据不可用（${knowledge.status}）`)
    }
    const overrideResume =
      typeof resumeSessionIdOverride === 'string' &&
      resumeSessionIdOverride.trim()
        ? resumeSessionIdOverride.trim()
        : null
    const rawResumeSessionId =
      overrideResume ||
      (!confirmationRunId &&
      !retryEnvironment &&
      runMode === 'auto' &&
      sourceRuns[0]?.platform === tool
        ? parseSessionReference(sourceRuns[0].externalReference).sessionId ||
          null
        : null)
    const resumeSessionId =
      tool === 'antigravity' &&
      rawResumeSessionId &&
      !hasAntigravityCliConversation(rawResumeSessionId)
        ? null
        : rawResumeSessionId
    let effectiveResumeSessionId = resumeSessionId
    if (
      tool === 'deepseek-harness' &&
      effectiveResumeSessionId &&
      !effectiveResumeSessionId.startsWith('session-')
    ) {
      const dshFile = await findDshSessionFile(effectiveResumeSessionId).catch(
        () => null
      )
      if (dshFile) {
        const dirName = path.basename(path.dirname(dshFile))
        if (dirName.startsWith('session-')) {
          effectiveResumeSessionId = dirName
        }
      } else {
        effectiveResumeSessionId = `session-${effectiveResumeSessionId}`
      }
    }
    const isNativeResumeFollowUp = Boolean(
      resumeSessionId &&
      reworkNote &&
      (tool === 'codex' ||
        tool === 'antigravity' ||
        tool === 'deepseek-harness')
    )
    const prompt = isNativeResumeFollowUp
      ? [
          '## 本轮续聊请求',
          reworkNote,
          '',
          row.readOnly
            ? '## 边界\n本次是只读任务：不得修改仓库文件，只输出结论与建议。'
            : '## 边界\n可以修改仓库文件；改动应最小、可回退，并在结束语说明改了哪些文件。',
          '',
          '## 结束要求',
          '1. 直接回答本轮问题，用简洁清晰的 Markdown 输出结果、改动范围和验证情况。',
          '2. 如有新交付物，每个单独一行，格式固定为：artifact: <相对仓库根的路径或链接>',
        ].join('\n')
      : buildTaskPrompt({
          ...promptInput,
          ...(confirmationRunId
            ? {
                revisionNote: `人工确认（仅针对运行 ${confirmationRunId} 的待确认事项）：\n待确认范围：${request.previousReviewNote || ''}\n确认意见：${reworkNote || '同意按所列待确认事项继续。'}\n本次确认不扩大原只读、沙箱、目录及外部系统权限；缺少配置或环境权限时继续明确说明阻塞。`,
              }
            : {}),
          knowledge: knowledgeContext(knowledge).prompt,
        })
    const promptWithImages =
      tool === 'codex' || !images.length
        ? prompt
        : `${prompt}\n\n## 参考图片（本地路径）\n${images.map((file) => `- ${file}`).join('\n')}`
    // 实际启动前采集，排队期间和检索等待期间的改动不归本轮。
    const baseline = await snapshotWorkspace(executionRoot)
    const baselineDiff = await snapshotDiffStat(executionRoot)
    await db.taskRun.update({
      where: { id: run.id },
      data: {
        baselineFiles: baseline,
        baselineDiff: (baselineDiff ?? Prisma.DbNull) as never,
        dirtyAtDispatch: Object.keys(baseline).length > 0,
      },
    })
    spawned = spawnTaskAgent({
      tool: tool as AgentToolId,
      projectRoot: executionRoot,
      teamRoot: repoRoot,
      prompt: promptWithImages,
      logAbsolute,
      readOnly: runMode === 'plan' ? true : row.readOnly,
      images,
      resumeSessionId: effectiveResumeSessionId,
    })
    await db.$transaction(async (transaction) => {
      const claimed = await transaction.task.updateMany({
        where: {
          id: row.id,
          status: STATUS.DISPATCHED,
          updatedAt: run.taskVersion,
          runs: { some: { id: run.id, status: 'QUEUED' } },
        },
        data: { status: STATUS.DISPATCHED },
      })
      if (!claimed.count) throw new UserInputError('任务已取消或状态已变化')
      await transaction.taskRun.updateMany({
        where: { id: run.id, status: 'QUEUED' },
        data: {
          pid: spawned.pid,
          status: 'RUNNING',
          ...(resumeSessionId
            ? { externalReference: `task:${run.id}:${resumeSessionId}` }
            : {}),
        },
      })
      await transaction.taskEvent.create({
        data: {
          taskRunId: run.id,
          sequence: 1,
          eventType: 'task.dispatched',
          status: 'RUNNING',
          stage: runMode === 'plan' ? 'PLANNING' : 'EXECUTION',
          agent: row.agentSlug,
          summary: `派发到 ${tool}（PID ${spawned.pid}）`,
          idempotencyKey: `${run.id}:dispatched`,
          evidence: { knowledge: knowledgeEvidence(knowledge) },
        },
      })
    })
  } catch (error) {
    if (spawned?.pid) {
      try {
        process.kill(-spawned.pid, 'SIGTERM')
      } catch (killError) {
        logger.warn(
          { error: killError, runId: run.id },
          'failed dispatch cleanup'
        )
      }
    }
    await db.taskRun.updateMany({
      where: { id: run.id, status: { in: ['QUEUED', 'RUNNING'] } },
      data: {
        status: 'FAILED',
        completedAt: new Date(),
        summary: String(error).slice(0, 1000),
      },
    })
    await db.task.updateMany({
      where: {
        id: row.id,
        status: STATUS.DISPATCHED,
        updatedAt: run.taskVersion,
        runs: { some: { id: run.id } },
      },
      data: {
        status: saved || confirmationRunId ? STATUS.FAILED : row.status,
        planPath: row.planPath,
        planNote: row.planNote,
        completedAt: row.completedAt,
        reviewedAt: row.reviewedAt,
        reviewNote: saved
          ? `派发失败：${String(error).slice(0, 1000)}`
          : row.reviewNote,
        pendingDispatch: Prisma.DbNull,
      },
    })
    if (knowledge && knowledge.status !== 'disabled') {
      await db.taskEvent.create({
        data: {
          taskRunId: run.id,
          sequence: 1,
          eventType: 'task.dispatch_failed',
          status: 'FAILED',
          stage: runMode === 'plan' ? 'PLANNING' : 'EXECUTION',
          agent: row.agentSlug,
          summary: '派发前停止，知识检索状态见证据摘要',
          idempotencyKey: `${run.id}:dispatch-failed`,
          evidence: { knowledge: knowledgeEvidence(knowledge) },
        },
      })
    }
    throw new UserInputError(
      `派发失败：${error instanceof Error ? error.message : String(error)}`
    )
  }

  if (process.env.NODE_ENV !== 'test')
    void captureSession(
      run.id,
      tool as AgentToolId,
      executionRoot,
      startedAt,
      logAbsolute
    )

  return db.task.findUnique({
    where: { id: row.id },
    include: withRelations,
  })
}

const sleep = (ms: number) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    ;(timer as unknown as { unref?: () => void }).unref?.()
  })

const captureSession = async (
  runId: string,
  tool: AgentToolId,
  projectRoot: string,
  startedAt: Date,
  logAbsolute: string
) => {
  for (const delay of [500, 1_500, 3_000, 6_000, 12_000]) {
    await sleep(delay)
    try {
      const fromLog = sessionIdFromLog(logAbsolute, tool)
      if (fromLog) {
        await db.taskRun.update({
          where: { id: runId },
          data: { externalReference: `task:${runId}:${fromLog}` },
        })
        return
      }
      // Codex 的日志会给出精确 thread_id。按工作目录和更新时间猜测，
      // 会误关联到同时运行的另一个会话；等待下一次日志读取即可。
      if (tool === 'codex') continue
      const found = await discoverSession({
        tool,
        projectRoot,
        since: startedAt,
      })
      if (found) {
        await db.taskRun.update({
          where: { id: runId },
          data: { externalReference: `task:${runId}:${found.sessionId}` },
        })
        return
      }
    } catch (error) {
      logger.warn({ error, runId }, 'task session discovery failed')
    }
  }
}

/** 岗位或并发槽位腾出时，拉起最早排队的任务（防重入） */
const promoting = new Set<string>()

const promoteQueuedFor = async (agentSlug: string) => {
  const key = agentSlug || '__worktree__'
  if (promoting.has(key)) return
  promoting.add(key)
  try {
    const nextForAgent = agentSlug
      ? await db.task.findFirst({
          where: { agentSlug, status: STATUS.QUEUED, workflow: { is: null } },
          orderBy: { createdAt: 'asc' },
        })
      : null
    if (nextForAgent) {
      await dispatchTask({ id: nextForAgent.id, resumeQueued: true })
      return
    }
    const nextWorktree = await db.task.findFirst({
      where: {
        status: STATUS.QUEUED,
        isolationMode: ISOLATION_MODE.WORKTREE,
        readOnly: false,
        workflow: { is: null },
      },
      orderBy: { createdAt: 'asc' },
    })
    if (nextWorktree) {
      await dispatchTask({ id: nextWorktree.id, resumeQueued: true })
    }
  } catch (error) {
    logger.warn({ error, agentSlug }, 'promote queued task failed')
  } finally {
    promoting.delete(key)
  }
}

/**
 * 后台巡检：回收已退出的执行、推进排队任务。
 * 由定时器调用，不再依赖前端查询。
 */
/**
 * 进程已退出但没人回收的运行。
 * 正常路径是 reconcileTask 按任务状态回收；但如果任务被别的逻辑改成终态
 * （例如评估结论回写），reconcileTask 就不再遍历它，运行会永远停在"执行中"。
 * 这里按 pid + 日志独立收尾，不依赖任务状态。
 */
/** 进程还活着但日志长时间不动 → 判定为僵死（例如 pid 被系统复用） */
const RUN_LOG_STALE_MS = 15 * 60 * 1000
/** 会话同步的运行：这么久没有新记录就认为已经结束 */
const SESSION_IDLE_MS = 2 * 60 * 1000

const logLooksStale = (logPath: string | null) => {
  const age = logAgeMs(logPath)
  return age !== null && age > RUN_LOG_STALE_MS
}

type ActiveRun = {
  id: string
  pid: number | null
  platform: string
  summary: string | null
  logPath: string | null
  baselineDiff?: unknown
  diffStat?: unknown
}

/** 按日志把运行收尾（没有日志就按"进程已退出"收尾） */
const closeRunFromLog = async (run: ActiveRun) => {
  const repoRoot = resolveRepoRoot()
  let output: ReturnType<typeof parseTaskRunOutput> | null = null
  if (run.logPath) {
    try {
      output = parseTaskRunOutput({
        logPath: path.join(repoRoot, run.logPath),
        tool: run.platform as AgentToolId,
      })
    } catch (error) {
      logger.warn({ error, runId: run.id }, 'run log parse failed')
    }
  }

  const failed = Boolean(output?.error)

  // 没有派发基线的运行（会话同步、CLI 创建）无法归因，留空由页面提示覆盖率
  let diffStat: Awaited<ReturnType<typeof computeRunDiffStat>> = null
  if (!run.diffStat && run.baselineDiff) {
    diffStat = await computeRunDiffStat({
      repoRoot,
      baseline: run.baselineDiff as never,
    })
  }

  return db.taskRun
    .update({
      where: { id: run.id },
      data: {
        status: failed ? 'FAILED' : 'COMPLETED',
        completedAt: new Date(),
        summary:
          output?.error ||
          output?.summary ||
          run.summary ||
          (failed ? '执行失败' : '执行结束'),
        ...(output?.usage
          ? {
              inputTokens: output.usage.inputTokens ?? null,
              outputTokens: output.usage.outputTokens ?? null,
              cachedTokens: output.usage.cachedTokens ?? null,
            }
          : {}),
        ...(diffStat ? { diffStat } : {}),
      },
    })
    .catch((error) => {
      logger.warn({ error, runId: run.id }, 'run close failed')
      return null
    })
}

const sweepOrphanRuns = async () => {
  const rows = await db.taskRun.findMany({
    where: { status: { in: ['RUNNING', 'QUEUED'] }, pid: { not: null } },
    orderBy: { startedAt: 'asc' },
    take: 50,
  })

  for (const run of rows) {
    if (run.pid && alive(run.pid) && !logLooksStale(run.logPath)) continue
    await closeRunFromLog(run)
  }
}

export const sweepTasks = async () => {
  const rows = await db.task.findMany({
    where: {
      status: { in: [STATUS.DISPATCHED, STATUS.RUNNING] },
      workflow: { is: null },
    },
    include: withRelations,
    take: 50,
  })

  for (const row of rows) {
    try {
      await reconcileTask(row as never)
    } catch (error) {
      logger.warn({ error, id: row.id }, 'task sweep failed')
    }
  }

  // 没有运行中任务的岗位，也可能有排队任务（例如上次推进中断）
  const queuedAgents = await db.task.findMany({
    where: { status: STATUS.QUEUED, workflow: { is: null } },
    select: { agentSlug: true },
    distinct: ['agentSlug'],
  })
  for (const { agentSlug } of queuedAgents) {
    await promoteQueuedFor(agentSlug)
  }

  await sweepOrphanRuns()
}

/** 方案待确认时，按修正意见重新出一版方案 */
export const reviseTaskPlan = async ({
  id,
  note,
  tool,
}: {
  id: string
  note: string
  tool?: string
}) => {
  const row = await db.task.findUnique({ where: { id } })
  if (!row) throw new UserInputError('任务不存在')
  if (row.status !== STATUS.AWAITING_APPROVAL) {
    throw new UserInputError('只有待确认方案的任务才能修订')
  }

  const revisionNote = (note || '').trim()
  if (!revisionNote) throw new UserInputError('请填写修正意见')
  if (revisionNote.length > 2000) {
    throw new UserInputError('修正意见不能超过 2000 字')
  }

  return dispatchTask({ id, tool, mode: 'plan', revisionNote })
}

/** 方案已确认：按任务原有权限执行 */
export const executeTaskPlan = async ({
  id,
  tool,
  planPath,
}: {
  id: string
  tool?: string
  planPath: string
}) => {
  const row = await db.task.findUnique({ where: { id } })
  if (!row) throw new UserInputError('任务不存在')
  if (row.status !== STATUS.AWAITING_APPROVAL) {
    throw new UserInputError('这条任务当前没有待确认的方案')
  }
  if (!row.planPath) {
    throw new UserInputError('没有找到方案文件，无法执行')
  }

  return dispatchTask({
    id,
    tool,
    mode: 'execute',
    expectedPlanPath: planPath,
  })
}

/** 批量派发：逐个派发，忙碌的自动进队列 */
export const dispatchTasks = async ({
  ids,
  tool = 'codex',
}: {
  ids: string[]
  tool?: string
}) => {
  if (!Array.isArray(ids) || !ids.length) {
    throw new UserInputError('请至少选择一个任务')
  }
  for (const id of ids.slice(0, 20)) {
    await dispatchTask({ id, tool })
  }
  return db.task.findMany({
    where: { id: { in: ids } },
    include: withRelations,
    orderBy: [{ updatedAt: 'desc' }],
  })
}

export const cancelTask = async ({
  id,
  version,
}: {
  id: string
  version?: number
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (row.workflow) {
    if (version == null)
      throw new UserInputError('取消工作流需携带当前版本，请刷新页面')
    return cancelWorkflow(id, version)
  }
  if (row.status === STATUS.DONE)
    throw new UserInputError('已验收完成的任务不能取消')
  if (row.status === STATUS.CANCELLED) return row

  const run = row.runs[0]
  await db.$transaction(async (transaction) => {
    const cancelled = await transaction.task.updateMany({
      where: { id, status: row.status, updatedAt: row.updatedAt },
      data: {
        status: STATUS.CANCELLED,
        pendingDispatch: Prisma.DbNull,
        ...(row.worktreePath &&
        row.worktreeStatus &&
        [WORKTREE_STATUS.ACTIVE, WORKTREE_STATUS.MERGE_CONFLICT].includes(
          row.worktreeStatus as never
        )
          ? { worktreeStatus: WORKTREE_STATUS.ORPHANED }
          : {}),
      },
    })
    if (!cancelled.count)
      throw new UserInputError('任务状态已变化，请刷新后重试')
    if (run) {
      await transaction.taskRun.updateMany({
        where: {
          id: run.id,
          status: { in: ['QUEUED', 'RUNNING', 'WAITING_CONFIRMATION'] },
        },
        data: { status: 'CANCELLED', completedAt: new Date() },
      })
    }
  })
  if (run && ['QUEUED', 'RUNNING'].includes(run.status) && alive(run.pid)) {
    try {
      process.kill(-(run.pid as number), 'SIGTERM')
    } catch (error) {
      logger.warn({ error, id }, 'task cancel kill failed')
    }
  }
  await promoteQueuedFor(row.agentSlug)
  return db.task.findUnique({
    where: { id },
    include: withRelations,
  })
}

const NON_ARCHIVABLE_STATUSES = new Set([
  STATUS.DISPATCHED,
  STATUS.RUNNING,
  STATUS.QUEUED,
])

export const archiveTask = async ({ id }: { id: string }) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (NON_ARCHIVABLE_STATUSES.has(row.status as never)) {
    throw new UserInputError('任务正在执行中，请先取消或等待完成后再归档')
  }
  if (row.workflow && ['RUNNING', 'QUEUED'].includes(row.workflow.status)) {
    throw new UserInputError('工作流正在执行中，请先取消或等待完成后再归档')
  }
  if (row.archivedAt) return row
  return db.task.update({
    where: { id },
    data: { archivedAt: new Date() },
    include: withRelations,
  })
}

export const unarchiveTask = async ({ id }: { id: string }) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (!row.archivedAt) return row
  return db.task.update({
    where: { id },
    data: { archivedAt: null },
    include: withRelations,
  })
}

export const archiveTasks = async ({ ids }: { ids: string[] }) => {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))]
  if (!uniqueIds.length) throw new UserInputError('请至少选择一个任务')
  if (uniqueIds.length > 50) {
    throw new UserInputError('单次最多归档 50 个任务')
  }
  const rows = await db.task.findMany({
    where: { id: { in: uniqueIds } },
    include: withRelations,
  })
  for (const row of rows) {
    if (NON_ARCHIVABLE_STATUSES.has(row.status as never)) {
      throw new UserInputError(
        `任务「${row.title}」正在执行中，请先取消或等待完成后再归档`
      )
    }
    if (row.workflow && ['RUNNING', 'QUEUED'].includes(row.workflow.status)) {
      throw new UserInputError(
        `工作流「${row.title}」正在执行中，请先取消或等待完成后再归档`
      )
    }
  }
  await db.task.updateMany({
    where: { id: { in: uniqueIds }, archivedAt: null },
    data: { archivedAt: new Date() },
  })
  return db.task.findMany({
    where: { id: { in: uniqueIds } },
    include: withRelations,
    orderBy: [{ updatedAt: 'desc' }],
  })
}

export const deleteTask = async ({
  id,
  cleanupWorktree = true,
}: {
  id: string
  cleanupWorktree?: boolean | null
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (NON_ARCHIVABLE_STATUSES.has(row.status as never)) {
    throw new UserInputError('任务正在执行中，请先取消后再删除')
  }
  if (row.workflow && ['RUNNING', 'QUEUED'].includes(row.workflow.status)) {
    throw new UserInputError('工作流正在执行中，请先取消后再删除')
  }

  if (
    cleanupWorktree !== false &&
    row.worktreePath &&
    existsSync(row.worktreePath)
  ) {
    const keepBranch =
      row.worktreeStatus === WORKTREE_STATUS.KEPT_BRANCH ||
      row.status === STATUS.DONE
    try {
      const project = await resolveTaskProject(row.projectId)
      await removeTaskWorktree({
        repoPath: project.repoPath,
        worktreePath: row.worktreePath,
        branchName: row.branchName,
        deleteBranch: !keepBranch,
        force: true,
      })
    } catch (error) {
      logger.warn({ error, id }, 'task delete worktree cleanup failed')
    }
  }

  await db.$transaction(async (tx) => {
    await tx.calendarTodo.updateMany({
      where: { linkedTaskId: id },
      data: { linkedTaskId: null },
    })
    await tx.calendarEventBinding.updateMany({
      where: { linkedTaskId: id },
      data: { linkedTaskId: null },
    })
    await tx.scenarioMessage.updateMany({
      where: { taskId: id },
      data: { taskId: null },
    })
    await tx.roleEvaluation.updateMany({
      where: { taskId: id },
      data: { taskId: null },
    })
    await tx.task.delete({ where: { id } })
  })
  return true
}

export const deleteTasks = async ({
  ids,
  cleanupWorktree = true,
}: {
  ids: string[]
  cleanupWorktree?: boolean | null
}) => {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))]
  if (!uniqueIds.length) throw new UserInputError('请至少选择一个任务')
  if (uniqueIds.length > 50) {
    throw new UserInputError('单次最多删除 50 个任务')
  }
  const rows = await db.task.findMany({
    where: { id: { in: uniqueIds } },
    select: {
      id: true,
      title: true,
      status: true,
      workflow: { select: { status: true } },
    },
  })
  for (const row of rows) {
    if (NON_ARCHIVABLE_STATUSES.has(row.status as never)) {
      throw new UserInputError(
        `任务「${row.title}」正在执行中，请先取消后再删除`
      )
    }
    if (row.workflow && ['RUNNING', 'QUEUED'].includes(row.workflow.status)) {
      throw new UserInputError(
        `工作流「${row.title}」正在执行中，请先取消后再删除`
      )
    }
  }
  let deleted = 0
  for (const row of rows) {
    await deleteTask({ id: row.id, cleanupWorktree })
    deleted += 1
  }
  return deleted
}

export const reviewTask = async ({
  id,
  decision,
  note,
  mergeStrategy,
}: {
  id: string
  decision: string
  note?: string | null
  mergeStrategy?: string | null
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (row.workflow)
    throw new UserInputError(
      '工作流任务请使用步骤操作，不能通过普通任务接口修改或跳过步骤'
    )

  const reviewNote = text(note, 2000, '结论')
  if (row.status !== STATUS.AWAITING_REVIEW) {
    throw new UserInputError('只有待验收的任务才能提交验收结论')
  }
  if (
    decision === 'APPROVE' &&
    (pendingTaskConfirmation(row) || taskEnvironmentBlock(row))
  ) {
    throw new UserInputError('任务仍有待确认事项，请先确认并继续执行')
  }
  const reviewedAt = new Date()
  const saveReview = async (data: {
    status: string
    reviewedAt: Date
    reviewNote: string
    completedAt: Date | null
    worktreeStatus?: string | null
    mergedCommit?: string | null
    mergedAt?: Date | null
  }) => {
    const changed = await db.task.updateMany({
      where: { id, status: row.status, updatedAt: row.updatedAt },
      data,
    })
    if (!changed.count) throw new UserInputError('任务状态已变化，请刷新后重试')
    return db.task.findUnique({ where: { id }, include: withRelations })
  }

  if (decision === 'APPROVE') {
    const hasWorktree = Boolean(
      row.worktreePath && row.branchName && row.baseBranch
    )
    const strategy =
      mergeStrategy === MERGE_STRATEGY.MERGE_LOCAL
        ? MERGE_STRATEGY.MERGE_LOCAL
        : MERGE_STRATEGY.KEEP_BRANCH

    if (hasWorktree && strategy === MERGE_STRATEGY.MERGE_LOCAL) {
      const project = await resolveTaskProject(row.projectId)
      const merged = await mergeTaskBranchLocal({
        repoPath: project.repoPath,
        worktreePath: row.worktreePath!,
        branchName: row.branchName!,
        baseBranch: row.baseBranch!,
        taskId: row.id,
        taskTitle: row.title,
        symlinkPaths: project.symlinkPaths || [],
      })
      if (!merged.ok) {
        if (merged.code === 'MERGE_CONFLICT') {
          await db.task.update({
            where: { id: row.id },
            data: { worktreeStatus: WORKTREE_STATUS.MERGE_CONFLICT },
          })
        }
        throw new UserInputError(merged.message)
      }
      return saveReview({
        status: STATUS.DONE,
        completedAt: reviewedAt,
        reviewedAt,
        reviewNote: reviewNote
          ? `${reviewNote}\n${merged.message}`
          : merged.message,
        worktreeStatus: merged.cleaned
          ? WORKTREE_STATUS.MERGED_CLEANED
          : WORKTREE_STATUS.KEPT_BRANCH,
        mergedCommit: merged.mergedCommit,
        mergedAt: reviewedAt,
      })
    }

    // 验收通过不能悄悄放过"零产物"：要么把产物补上，要么在结论里说明交付物在哪
    const artifactCount = row.runs[0]
      ? await db.taskArtifact.count({
          where: { taskId: id, lastRunId: row.runs[0].id },
        })
      : 0
    if (artifactCount === 0 && !reviewNote) {
      throw new UserInputError(
        '这次执行没有本轮交付（可能只有历史产物）：请在验收结论里说明本轮完成内容、交付物在哪或沿用了哪些历史成果，再通过。'
      )
    }

    return saveReview({
      status: STATUS.DONE,
      completedAt: reviewedAt,
      reviewedAt,
      reviewNote,
      ...(hasWorktree ? { worktreeStatus: WORKTREE_STATUS.KEPT_BRANCH } : {}),
    })
  }

  if (decision === 'REJECT') {
    if (!reviewNote) throw new UserInputError('打回需要填写原因')
    // 打回=退回重做：保留 worktree 现场供续做，仅清掉完成时间
    return saveReview({
      status: STATUS.DRAFT,
      reviewedAt,
      reviewNote,
      completedAt: null,
      ...(row.worktreePath &&
      row.worktreeStatus === WORKTREE_STATUS.MERGE_CONFLICT
        ? { worktreeStatus: WORKTREE_STATUS.ACTIVE }
        : {}),
    })
  }

  throw new UserInputError('decision 只能是 APPROVE 或 REJECT')
}

export const taskWorktreeDiff = async ({ taskId }: { taskId: string }) => {
  const row = await db.task.findUnique({
    where: { id: taskId },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (
    !row.worktreePath ||
    !row.baseCommit ||
    !row.branchName ||
    !row.baseBranch
  ) {
    return null
  }
  const project = await resolveTaskProject(row.projectId).catch(() => ({
    name: row.project?.name || '个人数字团队',
    repoPath: row.project?.repoPath || resolveRepoRoot(),
    symlinkPaths: row.project?.symlinkPaths || [],
  }))

  if (!existsSync(row.worktreePath)) {
    return {
      taskId: row.id,
      projectName: project.name,
      repoPath: project.repoPath,
      baseBranch: row.baseBranch,
      baseCommit: row.baseCommit,
      branchName: row.branchName,
      worktreePath: row.worktreePath,
      worktreeStatus: row.worktreeStatus,
      totalFiles: 0,
      totalAdded: 0,
      totalRemoved: 0,
      files: [],
    }
  }

  const diff = await collectWorktreeDiff({
    worktreePath: row.worktreePath,
    baseBranch: row.baseBranch,
    baseCommit: row.baseCommit,
    branchName: row.branchName,
    symlinkPaths: project.symlinkPaths || [],
  })

  return {
    taskId: row.id,
    projectName: project.name,
    repoPath: project.repoPath,
    worktreeStatus: row.worktreeStatus,
    ...diff,
  }
}

export const cleanupTaskWorktree = async ({
  id,
  force = false,
}: {
  id: string
  force?: boolean | null
}) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')
  if (ACTIVE_STATUSES.has(row.status as never)) {
    throw new UserInputError('任务仍在执行中，不能清理 Worktree')
  }
  if (!row.worktreePath) {
    return row
  }

  const keepBranch =
    row.worktreeStatus === WORKTREE_STATUS.KEPT_BRANCH ||
    row.status === STATUS.DONE
  if (
    !keepBranch &&
    row.worktreeStatus !== WORKTREE_STATUS.MERGED_CLEANED &&
    !force
  ) {
    throw new UserInputError(
      '该 Worktree 可能包含未合并的代码改动，请二次确认强制清理（force: true）'
    )
  }

  const project = await resolveTaskProject(row.projectId)
  await removeTaskWorktree({
    repoPath: project.repoPath,
    worktreePath: row.worktreePath,
    branchName: row.branchName,
    deleteBranch: !keepBranch,
    force: Boolean(force || keepBranch),
  })

  return db.task.update({
    where: { id: row.id },
    data: {
      worktreeStatus: keepBranch
        ? WORKTREE_STATUS.KEPT_BRANCH
        : WORKTREE_STATUS.CLEANED,
    },
    include: withRelations,
  })
}

export const addTaskArtifact = async ({
  taskId,
  input,
}: {
  taskId: string
  input: { kind?: string | null; path: string; label?: string | null }
}) => {
  const row = await db.task.findUnique({ where: { id: taskId } })
  if (!row) throw new UserInputError('任务不存在')
  if (await getWorkflow(taskId))
    throw new UserInputError(
      '工作流任务请使用步骤操作，不能通过普通任务接口修改或跳过步骤'
    )

  const kind = text(input?.kind || 'file', 16, '类型') || 'file'
  if (!ARTIFACT_KINDS.has(kind)) {
    throw new UserInputError('产物类型只能是 file / dir / url / report')
  }

  const rawPath = text(input?.path, 500, '产物路径')
  if (!rawPath) throw new UserInputError('产物路径不能为空')
  const artifactPath = normalizeArtifactPath(rawPath)

  const label = text(input?.label, 200, '名称') || path.basename(artifactPath)

  await db.$transaction(async (transaction) => {
    await acquireMutationLock(transaction, 'task-artifact:' + taskId)
    const existing = await transaction.taskArtifact.findMany({
      where: { taskId },
    })
    const matching = existing.filter(
      (item) => normalizeArtifactPath(item.path) === artifactPath
    )
    if (matching.length) {
      await transaction.taskArtifact.updateMany({
        where: { id: { in: matching.map((item) => item.id) } },
        data: { label, kind },
      })
    } else {
      await transaction.taskArtifact.create({
        data: { taskId, kind, path: artifactPath, label, source: 'manual' },
      })
    }
  })

  return db.task.findUnique({ where: { id: taskId }, include: withRelations })
}

/** 读取某次执行所属轮次的会话消息（团队派发与会话同步两种 reference 都支持） */
export const taskRunMessages = async ({ runId }: { runId: string }) => {
  const run = await db.taskRun.findUnique({ where: { id: runId } })
  if (!run) throw new UserInputError('执行记录不存在')

  const reference = parseSessionReference(run.externalReference)
  if (!reference.sessionId) return []

  const trace = await readSessionTurnTrace({
    tool: run.platform,
    sessionId: reference.sessionId,
    turn: reference.turn,
    projectRoot: resolveRepoRoot(),
    limits: { messages: 200 },
  })

  return trace.messages.map((message) => ({
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
    step: message.step ?? null,
  }))
}

/** 读取某次执行的日志尾部，用于页面内失败诊断 */
export const taskRunLog = async ({ runId }: { runId: string }) => {
  const run = await db.taskRun.findUnique({ where: { id: runId } })
  if (!run) throw new UserInputError('执行记录不存在')
  if (!run.logPath) throw new UserInputError('这次执行没有日志文件')

  const repoRoot = resolveRepoRoot()
  let absolute: string
  if (isVaultPath(run.logPath)) {
    try {
      absolute = resolveVaultFile(run.logPath, { repoRoot, allowMissing: true })
    } catch {
      throw new UserInputError('日志路径不在允许的目录内')
    }
    const vaultRelative = path.relative(
      resolveArtifactsRoot({ repoRoot }),
      absolute
    )
    if (
      vaultRelative.startsWith('..') ||
      !vaultRelative.split(path.sep).join('/').startsWith('logs/')
    ) {
      throw new UserInputError('日志路径不在允许的目录内')
    }
  } else {
    absolute = path.resolve(repoRoot, run.logPath)
    const relative = path.relative(repoRoot, absolute)
    if (relative.startsWith('..') || !relative.startsWith('docs/tasks/logs/')) {
      throw new UserInputError('日志路径不在允许的目录内')
    }
  }
  if (!existsSync(absolute)) throw new UserInputError('日志文件已不存在')

  const text = readFileSync(absolute, 'utf8')
  return text.slice(-65_536).split('\n').slice(-200).join('\n')
}

/** 总览页用的任务脉搏：待验收 / 执行中 / 排队 / 今日完成与失败 */
export const taskPulse = async () => {
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)

  const [awaitingReview, running, queued, completedToday, failedToday] =
    await Promise.all([
      db.task.count({
        where: { status: STATUS.AWAITING_REVIEW, archivedAt: null },
      }),
      db.task.count({
        where: {
          status: { in: [STATUS.DISPATCHED, STATUS.RUNNING] },
          archivedAt: null,
        },
      }),
      db.task.count({ where: { status: STATUS.QUEUED, archivedAt: null } }),
      db.task.count({
        where: {
          status: STATUS.DONE,
          archivedAt: null,
          completedAt: { gte: startOfDay },
        },
      }),
      db.task.count({
        where: {
          status: STATUS.FAILED,
          archivedAt: null,
          updatedAt: { gte: startOfDay },
        },
      }),
    ])

  return { awaitingReview, running, queued, completedToday, failedToday }
}

/** 当前工作区是否有未提交改动（派发前提示用） */
export const workspaceStatus = async () => {
  const repoRoot = resolveRepoRoot()
  const snapshot = await snapshotWorkspace(repoRoot)
  const changedCount = Object.keys(snapshot).length
  return {
    dirty: changedCount > 0,
    changedCount,
    artifactsRoot: resolveArtifactsRoot({ repoRoot }),
  }
}

/** 删除一条产物（手动清理噪音） */
export const removeTaskArtifact = async ({ id }: { id: string }) => {
  const artifact = await db.taskArtifact.findUnique({ where: { id } })
  if (!artifact) throw new UserInputError('产物不存在')
  if (artifact.source === 'workflow')
    throw new UserInputError('工作流版本产物需要保留追溯，不能单独删除')

  await db.taskArtifact.delete({ where: { id } })
  return db.task.findUnique({
    where: { id: artifact.taskId },
    include: withRelations,
  })
}

/** 只读读取本地产物空间或仓库内文本文件：边界内、非敏感目录、单文件 ≤200KB */
const readRepoText = (relativePath: string, projectRoot?: string | null) => {
  try {
    return readVaultOrRepoText(relativePath, {
      projectRoot,
      repoRoot: resolveRepoRoot(),
      denySegments: DENY_SEGMENTS,
    })
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '读取文件失败'
    )
  }
}

/** 只读读取产物内容 */
export const taskArtifactContent = async ({ id }: { id: string }) => {
  const artifact = await db.taskArtifact.findUnique({
    where: { id },
    include: { task: { include: { project: true } } },
  })
  if (!artifact) throw new UserInputError('产物不存在')
  if (artifact.kind === 'url') throw new UserInputError('链接类产物不能读内容')

  return readRepoText(artifact.path, artifact.task?.project?.repoPath)
}

/**
 * 手动刷新一条任务的状态：进程已退出或日志长时间不动时，按日志收尾并推进任务。
 * 用于"本地已经跑完但页面还停在执行中"的场景。
 */
export const refreshTask = async ({ id }: { id: string }) => {
  const row = await db.task.findUnique({
    where: { id },
    include: withRelations,
  })
  if (!row) throw new UserInputError('任务不存在')

  if (row.workflow) {
    await advanceWorkflow(id)
    await syncWorkflowPublication(id)
    return db.task.findUnique({ where: { id }, include: withRelations })
  }
  const run = row.runs[0]
  const looksDone =
    run &&
    ['RUNNING', 'QUEUED'].includes(run.status) &&
    (!run.pid || !alive(run.pid) || logLooksStale(run.logPath))

  if (looksDone) {
    await reconcileTask(row as never, { force: true })
  }

  return db.task.findUnique({ where: { id }, include: withRelations })
}

/** 手动刷新一条运行的状态，返回值是刷新后的运行 */
export const refreshRun = async ({ runId }: { runId: string }) => {
  const run = await db.taskRun.findUnique({ where: { id: runId } })
  if (!run) throw new UserInputError('执行记录不存在')
  if (run.mode === 'workflow') {
    if (run.taskId) {
      await advanceWorkflow(run.taskId)
      await syncWorkflowPublication(run.taskId)
    }
    return db.taskRun.findUnique({ where: { id: runId } })
  }
  if (!['RUNNING', 'QUEUED'].includes(run.status)) return run

  // 会话同步来的运行没有 pid：现场读一次会话快照再判断（只读，不触发清理）
  if (!run.pid) {
    const snapshot = await findSessionSnapshot(run.externalReference || '')

    if (snapshot && snapshot.status !== 'RUNNING') {
      return db.taskRun.update({
        where: { id: runId },
        data: {
          status: snapshot.status,
          currentStage: snapshot.stage,
          completedAt: snapshot.updatedAt,
          summary: run.summary,
        },
      })
    }

    // 会话还在产生记录 → 确实还在跑
    if (
      snapshot &&
      Date.now() - snapshot.updatedAt.getTime() < SESSION_IDLE_MS
    ) {
      return run
    }

    return db.taskRun.update({
      where: { id: runId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        summary: run.summary || '会话已结束',
      },
    })
  }

  // 进程还在跑且日志还在写 → 状态是对的，不动它
  if (alive(run.pid) && !logLooksStale(run.logPath)) return run

  const task = run.taskId
    ? await db.task.findUnique({
        where: { id: run.taskId },
        include: withRelations,
      })
    : null
  if (task) {
    await reconcileTask(task as never, { force: true })
  } else {
    await closeRunFromLog(run)
  }

  return db.taskRun.findUnique({ where: { id: runId } })
}

/**
 * 派发前预检：验收标准是否可核对、交付物目录是否存在、只读任务是否要求写文件等。
 * 只做确定性判断，不调用模型。
 */
export const taskPrecheck = async ({ id }: { id: string }) => {
  const row = await db.task.findUnique({
    where: { id },
    select: {
      title: true,
      brief: true,
      acceptance: true,
      readOnly: true,
      agentSlug: true,
      useKnowledge: true,
      mode: true,
    },
  })
  if (!row) throw new UserInputError('任务不存在')

  const result = {
    ...precheckTask(row, resolveRepoRoot()),
    environment: await checkTaskEnvironment(row, resolveRepoRoot()),
  }

  // 岗位评估的镜像任务：直接用普通任务派发不会走评估流程，也就不会产出报告
  const evaluation = await db.roleEvaluation.findFirst({
    where: { taskId: id },
    select: { id: true, tool: true },
  })
  if (evaluation) {
    result.warnings.push(
      '这张卡是岗位评估的镜像记录：评估请到岗位档案点「岗位评估更新」执行，用普通任务派发不会生成评估报告。'
    )
  }

  return result
}

/** 只读读取任务方案文件（docs/plans/*.md），用于阶段详情的「方案规划」 */
export const taskPlanContent = async ({
  taskId,
  planPath,
}: {
  taskId: string
  planPath?: string | null
}) => {
  const row = await db.task.findUnique({ where: { id: taskId } })
  if (!row) throw new UserInputError('任务不存在')
  if (!row.planPath) throw new UserInputError('这条任务还没有方案文件')
  if (planPath && row.planPath !== planPath) {
    throw new UserInputError('方案版本已变化，请刷新任务')
  }

  return readRepoText(row.planPath)
}

// 后台巡检：页面关掉也能回收执行并推进队列（测试环境不启动）
// 顺带回收岗位评估：没人打开面板时也要把结论写回任务看板
if (
  process.env.NODE_ENV !== 'test' &&
  process.env.JEST_WORKER_ID === undefined
) {
  startTaskTicker(async () => {
    await sweepTasks()
    await sweepWorkflows()
    await reconcileRunningEvaluations().catch((error) =>
      logger.warn({ error }, 'role evaluation sweep failed')
    )
    await syncEvaluationTasks()
    await runRegisteredScheduledScenarioSweeper().catch((error) =>
      logger.warn({ error }, 'scheduled scenario sweep failed')
    )
  })
}

export const Task = {
  workflow: (_args, { root }) => getWorkflow(root.id),
  projectName: (_args, { root }) =>
    root.project?.name || root.runs?.[0]?.projectName || '个人数字团队',
  blocker: async (_args, { root }) => {
    const row = root.runs
      ? root
      : await db.task.findUnique({
          where: { id: root.id },
          include: withRelations,
        })
    return row ? taskEnvironmentBlock(row) : null
  },
  confirmation: async (_args, { root }) => {
    const row = root.runs
      ? root
      : await db.task.findUnique({
          where: { id: root.id },
          include: withRelations,
        })
    return row ? pendingTaskConfirmation(row) : null
  },
  artifacts: async (_args, { root }) => {
    const artifacts =
      root.artifacts ||
      (await db.taskArtifact.findMany({
        where: { taskId: root.id },
        orderBy: { createdAt: 'asc' },
      }))
    return [
      ...new Map(
        artifacts.map((item) => [normalizeArtifactPath(item.path), item])
      ).values(),
    ]
  },
}

export const TaskArtifact = {
  storageScope: (_args, { root }) =>
    isVaultPath(root.path) ? 'vault' : 'repo',
  projectName: async (_args, { root }) =>
    root.lastRun?.projectName ||
    (root.lastRunId
      ? (
          await db.taskRun.findUnique({
            where: { id: root.lastRunId },
            select: { projectName: true },
          })
        )?.projectName
      : null),
  availability: async (_args, { root }) => {
    const projectRoot =
      root.task?.project?.repoPath ||
      (isVaultPath(root.path) || !root.taskId
        ? null
        : (
            await db.task.findUnique({
              where: { id: root.taskId },
              select: { project: { select: { repoPath: true } } },
            })
          )?.project?.repoPath)
    return artifactAvailability(root.path, resolveRepoRoot(), projectRoot)
  },
}
