export const STALE_TASK_THRESHOLD_MS = 30 * 60 * 1000

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 }

const minutesSince = (value, now) =>
  Math.max(0, Math.floor((now.getTime() - new Date(value).getTime()) / 60000))

const waitLabel = (minutes) => {
  if (minutes < 1) return '刚刚更新'
  if (minutes < 60) return `${minutes} 分钟未更新`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时未更新`
  return `${Math.floor(hours / 24)} 天未更新`
}

export const extractRunSessionKey = (run) => {
  if (!run) return null
  const ref =
    typeof run.externalReference === 'string'
      ? run.externalReference.trim()
      : ''
  if (ref) {
    const synced = ref.match(/^(?:codex|dsh|agy)-task:([^:]+)/)
    if (synced?.[1]) return `${run.platform || ''}:${synced[1]}`
    const dispatched = ref.match(/^task:[^:]+:(.+)$/)
    if (dispatched?.[1]) return `${run.platform || ''}:${dispatched[1]}`
  }
  if (run.taskId) return `task:${run.taskId}`
  return null
}

export const buildActionCenterModel = ({
  taskRuns = [],
  completedRuns = [],
  tasks = [],
  automations = [],
  runtimeHealth,
  skills = [],
  queryError,
  now = new Date(),
}) => {
  const items = []
  const taskTypes = {
    AWAITING_APPROVAL: [
      'approval',
      '方案已生成，请审阅后批准执行。',
      '审阅方案',
      'plan',
    ],
    AWAITING_REVIEW: [
      'review',
      '成果已就绪，请检查产物与验证说明后验收。',
      '验收成果',
      'review',
    ],
    FAILED: [
      'failed',
      '最近一次执行失败，请查看原因后决定是否重试。',
      '查看失败原因',
      'runs',
    ],
  }
  for (const task of tasks) {
    const workflowMetadata = {
      NEEDS_INPUT: [
        'waiting',
        '研究任务需要补充资料或说明。',
        '补充研究信息',
        'workflow',
      ],
      WAITING_CONFIRMATION: [
        'waiting',
        '报告已核验，请确认正文及思源入库目标。',
        '预览并确认入库',
        'workflow',
      ],
      REVIEW_FAILED: [
        'review',
        '自动返工后核验仍未通过，请查看核验意见。',
        '查看核验并返工',
        'workflow',
      ],
      BLOCKED: [
        'blocked',
        '资料来源或执行环境不可用，请修复或缩小来源范围。',
        '处理研究阻塞',
        'workflow',
      ],
      PUBLICATION_FAILED: [
        'blocked',
        '入库结果待核对，请沿用原快照核对结果。',
        '核对入库结果',
        'workflow',
      ],
      FAILED: [
        'failed',
        '当前步骤执行失败，请查看日志后重试。',
        '重试工作流步骤',
        'workflow',
      ],
    }[task.workflow?.status]
    const metadata = task.workflow
      ? workflowMetadata
      : task.blocker
        ? ['blocked', task.blocker.prompt, '检查执行环境', 'runs']
        : task.confirmation
          ? ['waiting', task.confirmation.prompt, '查看并确认', 'runs']
          : taskTypes[task.status]
    if (!metadata) continue
    const [type, description, actionLabel, section] = metadata
    items.push({
      id: `task-${task.id}`,
      taskId: task.id,
      workflow: Boolean(task.workflow),
      type,
      priority:
        task.blocker || task.confirmation || task.priority === 'P0'
          ? 'high'
          : task.priority === 'P2'
            ? 'low'
            : 'medium',
      title: task.title,
      agent: task.agentSlug,
      description: task.workflow
        ? task.workflow.note || description
        : type === 'failed'
          ? task.runs?.[0]?.summary || task.reviewNote || description
          : description,
      meta: waitLabel(minutesSince(task.updatedAt, now)),
      updatedAt: task.updatedAt,
      projectId: task.projectId || null,
      projectKey: null,
      projectName: task.projectName || null,
      action: 'tasks',
      section,
      actionLabel,
      // 行内操作需要的上下文
      planPath: task.planPath || null,
      tool: task.runs?.[0]?.platform || null,
      hasArtifacts: (task.artifacts?.length ?? 0) > 0,
    })
  }

  const actionableTaskIds = new Set(items.map((item) => item.taskId))

  const latestHealthyBySession = new Map()
  const recordHealthyRun = (run) => {
    const key = extractRunSessionKey(run)
    if (!key) return
    const ts = new Date(run.updatedAt || 0).getTime()
    if (!Number.isFinite(ts)) return
    const prev = latestHealthyBySession.get(key) ?? -Infinity
    if (ts > prev) latestHealthyBySession.set(key, ts)
  }
  for (const run of completedRuns) recordHealthyRun(run)
  for (const run of taskRuns) {
    if (['COMPLETED', 'RUNNING', 'QUEUED'].includes(run.status)) {
      recordHealthyRun(run)
    }
  }

  const latestFailedBySession = new Map()
  for (const run of taskRuns) {
    if (run.status !== 'FAILED') continue
    if (run.taskId && actionableTaskIds.has(run.taskId)) continue
    const key = extractRunSessionKey(run)
    if (!key) continue
    const ts = new Date(run.updatedAt || 0).getTime()
    const prev = latestFailedBySession.get(key)
    if (!prev || ts > prev.ts) {
      latestFailedBySession.set(key, { id: run.id, ts })
    }
  }

  for (const task of taskRuns) {
    if (
      task.taskId &&
      (task.status === 'FAILED' || actionableTaskIds.has(task.taskId))
    )
      continue
    if (task.status === 'FAILED') {
      const sessionKey = extractRunSessionKey(task)
      if (sessionKey) {
        const failedTs = new Date(task.updatedAt || 0).getTime()
        const healthyTs = latestHealthyBySession.get(sessionKey)
        if (healthyTs !== undefined && healthyTs > failedTs) continue
        const latestFailed = latestFailedBySession.get(sessionKey)
        if (latestFailed && latestFailed.id !== task.id) continue
      }
    }
    const runbookId =
      typeof task.externalReference === 'string' &&
      task.externalReference.startsWith('runbook:')
        ? task.externalReference.slice('runbook:'.length)
        : null
    const destination = {
      ...(runbookId
        ? { action: 'runbooks', runbookId }
        : task.taskId
          ? { action: 'tasks', taskId: task.taskId, section: 'runs' }
          : { action: 'runs' }),
      runId: task.id,
    }
    const ageMinutes = minutesSince(task.updatedAt, now)

    if (task.status === 'WAITING_CONFIRMATION') {
      items.push({
        id: `waiting-${task.id}`,
        type: 'waiting',
        priority: 'high',
        title: task.title,
        agent: task.primaryAgent,
        description: task.summary || '任务正在等待你的确认后继续。',
        meta: waitLabel(ageMinutes),
        updatedAt: task.updatedAt,
        projectId: null,
        projectKey: task.projectKey || null,
        projectName: task.projectName || null,
        tool: task.platform || null,
        ...destination,
        actionLabel: runbookId ? '前往确认变更' : '查看运行记录',
      })
      continue
    }

    if (task.status === 'FAILED') {
      items.push({
        id: `failed-${task.id}`,
        type: 'failed',
        priority: 'high',
        title: task.title,
        agent: task.primaryAgent,
        description: task.summary || '任务执行失败，请查看运行事件定位原因。',
        meta: waitLabel(ageMinutes),
        updatedAt: task.updatedAt,
        projectId: null,
        projectKey: task.projectKey || null,
        projectName: task.projectName || null,
        tool: task.platform || null,
        ...destination,
        actionLabel: runbookId ? '查看运维简报' : '查看运行记录',
      })
      continue
    }

    if (
      ['QUEUED', 'RUNNING'].includes(task.status) &&
      ageMinutes * 60000 >= STALE_TASK_THRESHOLD_MS
    ) {
      items.push({
        id: `stale-${task.id}`,
        type: 'stale',
        priority: 'medium',
        title: task.title,
        agent: task.primaryAgent,
        description:
          '活跃任务长时间没有产生新事件：进程退出后 30 秒内会自动收尾；仍在跑可到任务看板取消。',
        meta: waitLabel(ageMinutes),
        updatedAt: task.updatedAt,
        projectId: null,
        projectKey: task.projectKey || null,
        projectName: task.projectName || null,
        tool: task.platform || null,
        ...destination,
        actionLabel: runbookId ? '查看运维简报' : '查看运行记录',
      })
    }
  }

  for (const auto of automations) {
    if (!auto || auto.enabled === false) continue
    if (auto.alertKind !== 'FAILED' && auto.alertKind !== 'MISSED') continue
    items.push({
      id: `automation-${auto.id}`,
      automationId: auto.id,
      automationName: auto.name,
      automationEditable: Boolean(auto.editable),
      type: auto.alertKind === 'FAILED' ? 'failed' : 'stale',
      priority: auto.alertKind === 'FAILED' ? 'high' : 'medium',
      title: `定时任务 · ${auto.name}`,
      agent: auto.schedule?.summary || '定时自动化',
      description:
        auto.alertMessage ||
        (auto.alertKind === 'FAILED'
          ? '最近一次定时执行失败。'
          : '超过预定周期未见执行产出。'),
      meta: auto.alertKind === 'FAILED' ? '定时失败' : '疑似漏跑',
      updatedAt:
        auto.expectedLastRunAt || auto.lastRunAt || auto.updatedAt || null,
      projectId: auto.projectId || null,
      projectKey: null,
      projectName: auto.projectName || null,
      tool: auto.tool || null,
      action: 'calendar',
      actionLabel: '查看历史输出',
    })
  }

  const healthComponents = [
    ['database', '数据库'],
    ['realtime', '实时连接'],
  ]
  for (const [key, label] of healthComponents) {
    const component = runtimeHealth?.[key]
    if (component && component.status !== 'UP') {
      items.push({
        id: `health-${key}`,
        type: 'health',
        priority: 'high',
        title: `${label}异常`,
        agent: '系统运行时',
        description: component.message || `${label}当前不可用。`,
        meta: '需要检查',
        action: 'runs',
        actionLabel: '查看运行状态',
      })
    }
  }

  if (queryError) {
    items.push({
      id: 'health-query',
      type: 'health',
      priority: 'high',
      title: '待处理数据同步失败',
      agent: '系统运行时',
      description: queryError.message || '暂时无法获取团队运行状态。',
      meta: '可尝试刷新',
      action: 'refresh',
      actionLabel: '重新同步',
    })
  }

  const updatableSkills = skills.filter((skill) => skill.updatable)
  if (updatableSkills.length > 0) {
    items.push({
      id: 'skill-updates',
      type: 'skills',
      priority: 'low',
      title: `${updatableSkills.length} 个 Skill 可更新`,
      agent: '插件与 Skill',
      description: updatableSkills
        .slice(0, 4)
        .map((skill) => skill.name)
        .join('、'),
      meta:
        updatableSkills.length > 4
          ? `另有 ${updatableSkills.length - 4} 个`
          : '可更新',
      action: 'market',
      marketTab: 'skills',
      actionLabel: '前往 Skill 管理',
    })
  }

  items.sort(
    (left, right) =>
      Number(right.type === 'health') - Number(left.type === 'health') ||
      Number(left.type === 'skills') - Number(right.type === 'skills') ||
      PRIORITY_WEIGHT[right.priority] - PRIORITY_WEIGHT[left.priority] ||
      new Date(left.updatedAt || now).getTime() -
        new Date(right.updatedAt || now).getTime()
  )

  return {
    items,
    taskLimitReached: tasks.length >= 100,
    counts: countActionItems(items),
  }
}

export const countActionItems = (items = []) => ({
  total: items.length,
  waiting: items.filter((item) => ['waiting', 'approval'].includes(item.type))
    .length,
  review: items.filter((item) => item.type === 'review').length,
  failed: items.filter((item) => item.type === 'failed').length,
  stale: items.filter((item) => item.type === 'stale').length,
  system: items.filter((item) =>
    ['health', 'tokens', 'skills'].includes(item.type)
  ).length,
})

const matchesWorkspaceProject = (item, project) => {
  if (!item.projectId && !item.projectKey && !item.projectName) {
    return Boolean(project.isBuiltin && item.taskId)
  }
  if (item.projectId && item.projectId === project.id) return true
  if (item.projectKey && item.projectKey === project.key) return true
  if (item.projectName && item.projectName === project.name) return true
  return false
}

export const ACTION_DISMISSED_STORAGE_KEY = 'flock.actionCenter.dismissed.v1'
const MAX_DISMISSED_KEYS = 500

export const actionDismissKey = (item) =>
  `${item?.id || ''}:${item?.updatedAt || ''}`

export const loadDismissedActionKeys = () => {
  if (typeof window === 'undefined' || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(ACTION_DISMISSED_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter((k) => typeof k === 'string' && k))]
  } catch {
    return []
  }
}

export const saveDismissedActionKeys = (keys = []) => {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const unique = [...new Set(keys.filter((k) => typeof k === 'string' && k))]
    window.localStorage.setItem(
      ACTION_DISMISSED_STORAGE_KEY,
      JSON.stringify(unique.slice(-MAX_DISMISSED_KEYS))
    )
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export const applyDismissedActions = (model, dismissedKeys = []) => {
  const keySet =
    dismissedKeys instanceof Set ? dismissedKeys : new Set(dismissedKeys || [])
  const sourceItems = model?.items || []
  const items = []
  const dismissedItems = []
  for (const item of sourceItems) {
    if (keySet.has(actionDismissKey(item))) {
      dismissedItems.push(item)
    } else {
      items.push(item)
    }
  }
  return {
    ...model,
    items,
    dismissedItems,
    counts: countActionItems(items),
    dismissedCount: dismissedItems.length,
  }
}

export const filterActionCenterModel = (model, project, tool = null) => {
  if (!project && !tool) return model
  const matches = (item) => {
    if (project && !matchesWorkspaceProject(item, project)) return false
    if (tool && item.tool !== tool) return false
    return true
  }
  const items = (model?.items || []).filter(matches)
  const hasDismissed = Array.isArray(model?.dismissedItems)
  const dismissedItems = hasDismissed
    ? model.dismissedItems.filter(matches)
    : undefined
  return {
    ...model,
    items,
    ...(hasDismissed
      ? { dismissedItems, dismissedCount: dismissedItems.length }
      : {}),
    counts: countActionItems(items),
  }
}
