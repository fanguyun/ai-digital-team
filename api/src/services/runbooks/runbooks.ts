import { UserInputError } from '@cedarjs/graphql-server'

import {
  readVaultOrRepoText,
  toVaultPath,
  writeVaultFile,
} from 'src/lib/artifactVault'
import { db } from 'src/lib/db'
import {
  analyzeK8sLogs,
  assertSafeEnv,
  assertSafeImage,
  buildDeployConfirmPlan,
  buildK8sHealthReport,
  executeK8sImageUpdate,
  inspectWorkloadSnapshot,
  probeKubeContexts as probeContexts,
  validateOpsPresetInput,
  type OpsEnv,
  type OpsPresetNamespace,
} from 'src/lib/k8sRunbook'
import { logger } from 'src/lib/logger'
import { publishTaskRun, type TaskRuntimePubSub } from 'src/lib/runtimeEvents'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

const RUNBOOK_AGENT_SLUG = 'platform-operations-agent'
const ALLOWED_AGENT_TOOLS = new Set([
  'codex',
  'deepseek-harness',
  'antigravity',
])
const MAX_REPORT_EXCERPT_CHARS = 2800

type RunbookServiceContext = {
  context?: {
    pubSub?: TaskRuntimePubSub
  }
}

type RunbookTaskRunStatus =
  'WAITING_CONFIRMATION' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

type RunbookStage =
  'INTAKE' | 'PLANNING' | 'EXECUTION' | 'VERIFICATION' | 'DELIVERY'

export const mapRunbookStatusToTaskRunStatus = (run: {
  status: string
  error?: string | null
}): RunbookTaskRunStatus => {
  if (run.status === 'AWAITING_CONFIRM') return 'WAITING_CONFIRMATION'
  if (run.status === 'RUNNING') return 'RUNNING'
  if (run.status === 'COMPLETED' || run.status === 'COMMAND_ONLY') {
    return 'COMPLETED'
  }
  if (run.status === 'FAILED' && run.error === '用户取消') return 'CANCELLED'
  return 'FAILED'
}

const syncRunbookTaskRun = async (
  run: {
    id: string
    title: string
    presetName: string
    namespace: string
    appName: string
    status: string
    summary?: string | null
    error?: string | null
    reportPath?: string | null
  },
  {
    stage,
    eventType,
    eventSummary,
    pubSub,
  }: {
    stage: RunbookStage
    eventType: string
    eventSummary?: string
    pubSub?: TaskRuntimePubSub
  }
) => {
  if (!db.taskRun) return null
  try {
    const externalReference = `runbook:${run.id}`
    const taskRunStatus = mapRunbookStatusToTaskRunStatus(run)
    const completedAt = ['COMPLETED', 'FAILED', 'CANCELLED'].includes(
      taskRunStatus
    )
      ? new Date()
      : null
    const summary =
      run.summary || `${run.presetName} · ${run.namespace}/${run.appName}`
    const evidence = run.reportPath ? { path: run.reportPath } : undefined
    const existing = await db.taskRun.findFirst({
      where: { externalReference },
      include: { events: { orderBy: { sequence: 'desc' }, take: 1 } },
    })

    let taskRun
    if (!existing) {
      taskRun = await db.taskRun.create({
        data: {
          title: run.title,
          platform: 'runbook',
          externalReference,
          primaryAgent: RUNBOOK_AGENT_SLUG,
          status: taskRunStatus,
          currentStage: stage,
          summary,
          completedAt,
          events: {
            create: {
              sequence: 1,
              eventType,
              status: taskRunStatus,
              stage,
              agent: RUNBOOK_AGENT_SLUG,
              skills: ['docker-k8s-ops'],
              summary: eventSummary || summary,
              ...(evidence ? { evidence } : {}),
              idempotencyKey: `${externalReference}:1:${eventType}`,
            },
          },
        },
      })
    } else {
      const nextSequence = (existing.events?.[0]?.sequence ?? 0) + 1
      taskRun = await db.taskRun.update({
        where: { id: existing.id },
        data: {
          title: run.title,
          status: taskRunStatus,
          currentStage: stage,
          summary,
          completedAt,
          version: { increment: 1 },
        },
      })
      await db.taskEvent.create({
        data: {
          taskRunId: existing.id,
          sequence: nextSequence,
          eventType,
          status: taskRunStatus,
          stage,
          agent: RUNBOOK_AGENT_SLUG,
          skills: ['docker-k8s-ops'],
          summary: eventSummary || summary,
          ...(evidence ? { evidence } : {}),
          idempotencyKey: `${externalReference}:${nextSequence}:${eventType}`,
        },
      })
    }

    await publishTaskRun(pubSub, taskRun)
    return taskRun
  } catch (error) {
    logger.warn?.({ err: error, runId: run.id }, '场景快启同步 TaskRun 失败')
    return null
  }
}

const parseNamespaces = (raw: string): OpsPresetNamespace[] => {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const mapPreset = (row: {
  id: string
  key: string
  name: string
  kubeContext: string
  env: string
  namespacesJson: string
  createdAt: Date
  updatedAt: Date
}) => ({
  id: row.id,
  key: row.key,
  name: row.name,
  kubeContext: row.kubeContext,
  env: row.env,
  namespaces: parseNamespaces(row.namespacesJson),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

const saveReportToVault = (runId: string, markdown: string) => {
  const reportPath = toVaultPath('reports', 'runbooks', `${runId}.md`)
  return writeVaultFile(reportPath, markdown)
}

const resolvePresetTarget = async ({
  presetKey,
  namespace,
  appName,
}: {
  presetKey: string
  namespace: string
  appName: string
}) => {
  const row = await db.opsPreset.findUnique({ where: { key: presetKey } })
  if (!row) throw new UserInputError(`运维预设不存在：${presetKey}`)
  const namespaces = parseNamespaces(row.namespacesJson)
  const ns = namespaces.find((item) => item.name === namespace)
  if (!ns)
    throw new UserInputError(`预设 ${row.name} 下未配置命名空间 ${namespace}`)
  const app = ns.apps.find((item) => item.name === appName)
  if (!app)
    throw new UserInputError(`命名空间 ${namespace} 下未配置应用 ${appName}`)
  return {
    preset: mapPreset(row),
    env: assertSafeEnv(row.env) as OpsEnv,
    namespace: ns.name,
    app,
  }
}

export const opsPresets = async () => {
  const rows = await db.opsPreset.findMany({ orderBy: { createdAt: 'asc' } })
  return rows.map(mapPreset)
}

export const probeKubeContexts = async () => probeContexts()

export const saveOpsPreset = async ({
  input,
}: {
  input: {
    key: string
    name: string
    kubeContext: string
    env?: string | null
    namespaces: Array<{
      name: string
      apps: Array<{
        name: string
        workload?: string | null
        container?: string | null
      }>
    }>
  }
}) => {
  let validated
  try {
    validated = validateOpsPresetInput(input)
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '预设配置无效'
    )
  }
  const saved = await db.opsPreset.upsert({
    where: { key: validated.key },
    create: {
      key: validated.key,
      name: validated.name,
      kubeContext: validated.kubeContext,
      env: validated.env,
      namespacesJson: JSON.stringify(validated.namespaces),
    },
    update: {
      name: validated.name,
      kubeContext: validated.kubeContext,
      env: validated.env,
      namespacesJson: JSON.stringify(validated.namespaces),
    },
  })
  return mapPreset(saved)
}

export const deleteOpsPreset = async ({ key }: { key: string }) => {
  await db.opsPreset.delete({ where: { key } }).catch(() => {
    throw new UserInputError(`预设不存在：${key}`)
  })
  return true
}

export const runbookRuns = async ({
  scenarioKey,
  presetKey,
  limit = 20,
}: {
  scenarioKey?: string | null
  presetKey?: string | null
  limit?: number | null
} = {}) =>
  db.runbookRun.findMany({
    where: {
      ...(scenarioKey ? { scenarioKey } : {}),
      ...(presetKey ? { presetKey } : {}),
    },
    orderBy: [{ createdAt: 'desc' }],
    take: Math.min(Math.max(limit || 20, 1), 100),
  })

export const runbookReportContent = async ({ id }: { id: string }) => {
  const row = await db.runbookRun.findUnique({ where: { id } })
  if (!row || !row.reportPath) {
    throw new UserInputError('该执行记录没有可读取的简报')
  }
  try {
    return readVaultOrRepoText(row.reportPath)
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '读取简报失败'
    )
  }
}

export const prepareK8sImageDeploy = async (
  {
    input,
  }: {
    input: {
      presetKey: string
      namespace: string
      appName: string
      targetImage: string
    }
  },
  { context }: RunbookServiceContext = {}
) => {
  const target = await resolvePresetTarget(input)
  let targetImage: string
  try {
    targetImage = assertSafeImage(input.targetImage)
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '镜像引用格式非法'
    )
  }

  let previousImage: string | null = null
  let summary = `待二次确认：${target.app.name} → ${targetImage}`
  try {
    const snapshot = await inspectWorkloadSnapshot({
      kubeContext: target.preset.kubeContext,
      namespace: target.namespace,
      workload: target.app.workload,
      container: target.app.container,
    })
    previousImage = snapshot.currentImage
    summary = `预检完成：${target.app.name}（${snapshot.readyReplicas}/${snapshot.desiredReplicas} Ready），当前镜像 ${previousImage || '未知'} → ${targetImage}`
  } catch (error) {
    summary = `预检未能读取当前镜像（${error instanceof Error ? error.message : '未知错误'}），请谨慎核对后确认`
  }

  const plan = buildDeployConfirmPlan({
    kubeContext: target.preset.kubeContext,
    namespace: target.namespace,
    workload: target.app.workload,
    container: target.app.container,
    targetImage,
    previousImage,
  })

  const created = await db.runbookRun.create({
    data: {
      scenarioKey: 'k8s-deploy-image',
      title: `部署 ${target.app.name} → ${targetImage}`,
      presetKey: target.preset.key,
      presetName: target.preset.name,
      kubeContext: target.preset.kubeContext,
      env: target.env,
      namespace: target.namespace,
      appName: target.app.name,
      workload: target.app.workload,
      container: target.app.container,
      status: 'AWAITING_CONFIRM',
      previousImage,
      targetImage,
      commandPreview: plan.commandPreview,
      rollbackCommand: plan.rollbackCommand,
      summary,
    },
  })
  await syncRunbookTaskRun(created, {
    stage: 'PLANNING',
    eventType: 'runbook.prepared',
    pubSub: context?.pubSub,
  })
  return created
}

export const confirmK8sImageDeploy = async (
  {
    id,
    expectedTargetImage,
  }: {
    id: string
    expectedTargetImage: string
  },
  { context }: RunbookServiceContext = {}
) => {
  const row = await db.runbookRun.findUnique({ where: { id } })
  if (!row) throw new UserInputError('部署确认单不存在')
  if (row.status !== 'AWAITING_CONFIRM') {
    throw new UserInputError('该确认单状态已变化，不能重复执行')
  }
  if (!row.targetImage || row.targetImage !== expectedTargetImage.trim()) {
    throw new UserInputError('目标镜像已变化，请重新预检确认')
  }

  const running = await db.runbookRun.update({
    where: { id },
    data: { status: 'RUNNING' },
  })
  await syncRunbookTaskRun(running, {
    stage: 'EXECUTION',
    eventType: 'runbook.executing',
    eventSummary: `正在更新镜像：${row.appName} → ${row.targetImage}`,
    pubSub: context?.pubSub,
  })

  const result = await executeK8sImageUpdate({
    presetName: row.presetName,
    kubeContext: row.kubeContext,
    env: assertSafeEnv(row.env),
    namespace: row.namespace,
    appName: row.appName,
    workload: row.workload,
    container: row.container,
    targetImage: row.targetImage,
    previousImage: row.previousImage,
  })
  const reportPath = saveReportToVault(id, result.markdown)
  const updated = await db.runbookRun.update({
    where: { id },
    data: {
      status: result.status,
      reportPath,
      summary: result.summary,
      error: result.error,
    },
  })
  await syncRunbookTaskRun(updated, {
    stage: 'DELIVERY',
    eventType: 'runbook.completed',
    pubSub: context?.pubSub,
  })
  return updated
}

export const cancelK8sImageDeploy = async (
  { id }: { id: string },
  { context }: RunbookServiceContext = {}
) => {
  const row = await db.runbookRun.findUnique({ where: { id } })
  if (!row) throw new UserInputError('确认单不存在')
  if (row.status !== 'AWAITING_CONFIRM') {
    throw new UserInputError('只有待确认的部署单可以取消')
  }
  const updated = await db.runbookRun.update({
    where: { id },
    data: {
      status: 'FAILED',
      summary: '已取消本次镜像更新',
      error: '用户取消',
    },
  })
  await syncRunbookTaskRun(updated, {
    stage: 'DELIVERY',
    eventType: 'runbook.cancelled',
    pubSub: context?.pubSub,
  })
  return updated
}

export const verifyK8sDeployment = async (
  { id }: { id: string },
  { context }: RunbookServiceContext = {}
) => {
  const row = await db.runbookRun.findUnique({ where: { id } })
  if (!row) throw new UserInputError('执行记录不存在')
  const health = await buildK8sHealthReport({
    presetName: row.presetName,
    kubeContext: row.kubeContext,
    env: assertSafeEnv(row.env),
    namespace: row.namespace,
    appName: row.appName,
    workload: row.workload,
    container: row.container,
  })
  const reportPath = saveReportToVault(id, health.markdown)
  const updated = await db.runbookRun.update({
    where: { id },
    data: {
      reportPath,
      summary: `重新校验完成：${health.summary}`,
      error: null,
    },
  })
  await syncRunbookTaskRun(updated, {
    stage: 'VERIFICATION',
    eventType: 'runbook.verified',
    pubSub: context?.pubSub,
  })
  return updated
}

export const runK8sLogAnalysis = async (
  {
    input,
  }: {
    input: {
      presetKey: string
      namespace: string
      appName: string
      since?: string | null
      tailLines?: number | null
      previous?: boolean | null
    }
  },
  { context }: RunbookServiceContext = {}
) => {
  const target = await resolvePresetTarget(input)
  const since = input.since || '1h'
  const previous = Boolean(input.previous)
  const record = await db.runbookRun.create({
    data: {
      scenarioKey: 'k8s-log-analysis',
      title: `日志分析 · ${target.app.name}（近 ${since}${previous ? ' · 重启前' : ''}）`,
      presetKey: target.preset.key,
      presetName: target.preset.name,
      kubeContext: target.preset.kubeContext,
      env: target.env,
      namespace: target.namespace,
      appName: target.app.name,
      workload: target.app.workload,
      container: target.app.container,
      status: 'RUNNING',
    },
  })
  await syncRunbookTaskRun(record, {
    stage: 'EXECUTION',
    eventType: 'runbook.started',
    eventSummary: `正在采集只读日志：${target.namespace}/${target.app.name}`,
    pubSub: context?.pubSub,
  })
  try {
    const result = await analyzeK8sLogs({
      presetName: target.preset.name,
      kubeContext: target.preset.kubeContext,
      env: target.env,
      namespace: target.namespace,
      appName: target.app.name,
      workload: target.app.workload,
      container: target.app.container,
      since,
      tailLines: input.tailLines,
      previous,
    })
    const reportPath = saveReportToVault(record.id, result.markdown)
    const updated = await db.runbookRun.update({
      where: { id: record.id },
      data: { status: 'COMPLETED', reportPath, summary: result.summary },
    })
    await syncRunbookTaskRun(updated, {
      stage: 'DELIVERY',
      eventType: 'runbook.completed',
      pubSub: context?.pubSub,
    })
    return updated
  } catch (error) {
    const message = error instanceof Error ? error.message : '日志分析失败'
    const failed = await db.runbookRun.update({
      where: { id: record.id },
      data: { status: 'FAILED', summary: message, error: message },
    })
    await syncRunbookTaskRun(failed, {
      stage: 'DELIVERY',
      eventType: 'runbook.failed',
      pubSub: context?.pubSub,
    })
    return failed
  }
}

export const runK8sHealthReport = async (
  {
    input,
  }: {
    input: {
      presetKey: string
      namespace: string
      appName: string
    }
  },
  { context }: RunbookServiceContext = {}
) => {
  const target = await resolvePresetTarget(input)
  const record = await db.runbookRun.create({
    data: {
      scenarioKey: 'k8s-health-report',
      title: `健康简报 · ${target.app.name}`,
      presetKey: target.preset.key,
      presetName: target.preset.name,
      kubeContext: target.preset.kubeContext,
      env: target.env,
      namespace: target.namespace,
      appName: target.app.name,
      workload: target.app.workload,
      container: target.app.container,
      status: 'RUNNING',
    },
  })
  await syncRunbookTaskRun(record, {
    stage: 'EXECUTION',
    eventType: 'runbook.started',
    eventSummary: `正在巡检应用健康状态：${target.namespace}/${target.app.name}`,
    pubSub: context?.pubSub,
  })
  try {
    const result = await buildK8sHealthReport({
      presetName: target.preset.name,
      kubeContext: target.preset.kubeContext,
      env: target.env,
      namespace: target.namespace,
      appName: target.app.name,
      workload: target.app.workload,
      container: target.app.container,
    })
    const reportPath = saveReportToVault(record.id, result.markdown)
    const updated = await db.runbookRun.update({
      where: { id: record.id },
      data: { status: 'COMPLETED', reportPath, summary: result.summary },
    })
    await syncRunbookTaskRun(updated, {
      stage: 'DELIVERY',
      eventType: 'runbook.completed',
      pubSub: context?.pubSub,
    })
    return updated
  } catch (error) {
    const message = error instanceof Error ? error.message : '健康巡检失败'
    const failed = await db.runbookRun.update({
      where: { id: record.id },
      data: { status: 'FAILED', summary: message, error: message },
    })
    await syncRunbookTaskRun(failed, {
      stage: 'DELIVERY',
      eventType: 'runbook.failed',
      pubSub: context?.pubSub,
    })
    return failed
  }
}

export const dispatchRunbookAgentAnalysis = async ({
  id,
  tool,
  extraPrompt,
}: {
  id: string
  tool: string
  extraPrompt?: string | null
}) => {
  const normalizedTool = String(tool || '').trim()
  if (!ALLOWED_AGENT_TOOLS.has(normalizedTool)) {
    throw new UserInputError(
      '仅支持 codex / deepseek-harness / antigravity 本地工具'
    )
  }

  const row = await db.runbookRun.findUnique({ where: { id } })
  if (!row || !row.reportPath) {
    throw new UserInputError('该执行记录没有可供深度分析的简报正文')
  }

  let reportContent: string
  try {
    reportContent = readVaultOrRepoText(row.reportPath)
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '读取简报失败'
    )
  }

  const truncatedReport =
    reportContent.length > MAX_REPORT_EXCERPT_CHARS
      ? `${reportContent.slice(0, MAX_REPORT_EXCERPT_CHARS)}\n\n...（简报已截断，完整内容见 ${row.reportPath}）`
      : reportContent

  const extra = String(extraPrompt || '').trim()
  const headerLines = [
    '请基于以下 Kubernetes 只读采集简报进行深度根因分析与排查建议：',
    `- 集群预设：${row.presetName}（context: ${row.kubeContext}，环境: ${row.env}）`,
    `- 目标应用：${row.namespace} / ${row.workload}（容器: ${row.container}）`,
    `- 原始简报路径：${row.reportPath}`,
    '',
    '【安全红线】本次为纯只读分析任务：禁止执行任何 kubectl 写操作，禁止修改集群配置或业务仓库文件。',
    ...(extra ? ['', '补充排查要求：', extra.slice(0, 400)] : []),
    '',
    '---',
    '',
  ]
  const header = headerLines.join('\n')
  const available = Math.max(0, 4000 - header.length)
  const brief = `${header}${truncatedReport.slice(0, available)}`
  const title = `[深度分析] ${row.title}`.slice(0, 120)

  const created = await createTask({
    input: {
      title,
      brief,
      acceptance:
        '输出结构化根因判断、高优先级排查建议与只读验证命令，不得修改任何文件或集群状态。',
      agentSlug: RUNBOOK_AGENT_SLUG,
      priority: 'P1',
      readOnly: true,
      mode: 'auto',
    },
  })

  await dispatchTask({
    id: created.id,
    tool: normalizedTool,
    mode: 'auto',
  })

  return {
    taskId: created.id,
    taskTitle: created.title,
    tool: normalizedTool,
    agentSlug: RUNBOOK_AGENT_SLUG,
  }
}
