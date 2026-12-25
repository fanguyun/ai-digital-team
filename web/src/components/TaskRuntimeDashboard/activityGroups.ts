type GroupableTask = {
  id: string
  taskId?: string | null
  title: string
  platform: string
  externalReference?: string | null
  primaryAgent: string
  summary?: string | null
  status: string
  startedAt?: string
  updatedAt: string
  inputTokens?: number | null
  outputTokens?: number | null
  cachedTokens?: number | null
}

const STATUS_PRIORITY: Record<string, number> = {
  RUNNING: 0,
  WAITING_CONFIRMATION: 1,
  QUEUED: 2,
  FAILED: 3,
  COMPLETED: 4,
  CANCELLED: 5,
}

export const normalizedActivityTitle = (value: string) =>
  value
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\s`*_>#，。！？、,.!?:：；;"“”'‘’()（）\[\]{}]+/g, '')

const taskSource = (task: GroupableTask) => {
  const reference = task.externalReference?.trim()
  const importedTask = reference?.match(
    /^((?:codex|dsh|agy)-task:[^:]+):[^:]+$/
  )
  if (importedTask) return importedTask[1]
  if (reference) return reference
  return `${task.summary || ''}:${task.primaryAgent}`.toLocaleLowerCase()
}

export const extractThreadKey = (task: GroupableTask) => {
  if (task.taskId) return `task:${task.taskId}`
  const reference = task.externalReference?.trim()
  if (reference) {
    const imported = reference.match(/^((?:codex|dsh|agy)-task:[^:]+)(?::|$)/)
    if (imported) return imported[1]
    const teamTask = reference.match(/^task:[^:]+:(.+)$/)
    if (teamTask?.[1]) return `session:${task.platform}:${teamTask[1]}`
  }
  return `run:${task.id}`
}

const compareTasks = (left: GroupableTask, right: GroupableTask) => {
  const priority =
    (STATUS_PRIORITY[left.status] ?? 99) - (STATUS_PRIORITY[right.status] ?? 99)
  if (priority !== 0) return priority
  return (
    new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  )
}

export type ActivityGroup<Task extends GroupableTask> = {
  key: string
  task: Task
  items: Task[]
}

export type ThreadGroup<Task extends GroupableTask> = {
  key: string
  latestTask: Task
  items: Task[]
  turnCount: number
  totalInputTokens: number
  totalOutputTokens: number
  totalTokens: number
}

export const groupTaskRuns = <Task extends GroupableTask>(tasks: Task[]) => {
  const groups = new Map<string, Task[]>()
  for (const task of tasks) {
    const key = [
      normalizedActivityTitle(task.title),
      task.platform.toLocaleLowerCase(),
      taskSource(task),
    ].join('::')
    const items = groups.get(key)
    if (items) items.push(task)
    else groups.set(key, [task])
  }

  // 保持服务端返回顺序（startedAt desc）：分组只合并同标题的重复任务，
  // 不再按 updatedAt 重排，否则翻页后的列表时间和分页顺序会对不上。
  return [...groups.entries()].map(([key, items]): ActivityGroup<Task> => {
    const ordered = [...items].sort(compareTasks)
    return {
      key,
      task: ordered[0],
      items: [...items].sort(
        (left, right) =>
          new Date(right.updatedAt).getTime() -
          new Date(left.updatedAt).getTime()
      ),
    }
  })
}

export const groupTaskRunsByThread = <Task extends GroupableTask>(
  tasks: Task[]
): Array<ThreadGroup<Task>> => {
  const groups = new Map<string, Task[]>()
  for (const task of tasks) {
    const key = extractThreadKey(task)
    const items = groups.get(key)
    if (items) items.push(task)
    else groups.set(key, [task])
  }

  return [...groups.entries()].map(([key, items]) => {
    const byStatus = [...items].sort(compareTasks)
    const byStarted = [...items].sort(
      (left, right) =>
        new Date(left.startedAt || left.updatedAt).getTime() -
        new Date(right.startedAt || right.updatedAt).getTime()
    )
    let totalInputTokens = 0
    let totalOutputTokens = 0
    for (const item of items) {
      if (typeof item.inputTokens === 'number') {
        totalInputTokens += item.inputTokens
      }
      if (typeof item.outputTokens === 'number') {
        totalOutputTokens += item.outputTokens
      }
    }
    return {
      key,
      latestTask: byStatus[0],
      items: byStarted,
      turnCount: items.length,
      totalInputTokens,
      totalOutputTokens,
      totalTokens: totalInputTokens + totalOutputTokens,
    }
  })
}
