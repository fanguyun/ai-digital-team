export const ACTIVE_STATUS_PRIORITY = {
  WAITING_CONFIRMATION: 3,
  RUNNING: 2,
  QUEUED: 1,
}

const KNOWN_PLATFORM_TAGS = new Map([
  ['codex', 'codex'],
  ['deepseek-harness', 'dsh'],
  ['dsh', 'dsh'],
  ['antigravity', 'agy'],
  ['agy', 'agy'],
])

export const formatAgentPlatformTag = (platform) => {
  const normalized = String(platform || '')
    .trim()
    .toLowerCase()
  if (!normalized) return ''
  return KNOWN_PLATFORM_TAGS.get(normalized) || normalized
}

const platformClassFor = (platformTag) => {
  if (
    platformTag === 'codex' ||
    platformTag === 'dsh' ||
    platformTag === 'agy'
  ) {
    return platformTag
  }
  return 'other'
}

const compareActiveTasks = (left, right) => {
  const priorityDiff =
    (ACTIVE_STATUS_PRIORITY[right.status] || 0) -
    (ACTIVE_STATUS_PRIORITY[left.status] || 0)
  if (priorityDiff !== 0) return priorityDiff

  const timeDiff =
    (new Date(right.updatedAt).getTime() || 0) -
    (new Date(left.updatedAt).getTime() || 0)
  if (timeDiff !== 0) return timeDiff

  return String(left.id || '').localeCompare(String(right.id || ''))
}

export const groupActiveTasksByAgent = (edges = []) => {
  const grouped = new Map()
  for (const edge of edges || []) {
    const task = edge?.node
    if (!task?.primaryAgent) continue
    const list = grouped.get(task.primaryAgent) || []
    list.push(task)
    grouped.set(task.primaryAgent, list)
  }

  for (const list of grouped.values()) {
    list.sort(compareActiveTasks)
  }

  return grouped
}

const AgentCurrentTasks = ({ tasks = [], formatStage }) => {
  if (!tasks || tasks.length === 0) {
    return null
  }

  return (
    <div className="detail-block">
      <div className="detail-label-row">
        <span className="detail-label">当前任务</span>
        {tasks.length > 1 && (
          <span className="skill-total">{tasks.length} 项</span>
        )}
      </div>
      <div className="detail-current-task-list" role="list">
        {tasks.map((task) => {
          const platformTag = formatAgentPlatformTag(task.platform)
          const platformClass = platformClassFor(platformTag)
          const stageLabel = formatStage
            ? formatStage(task.currentStage)
            : task.currentStage

          return (
            <div key={task.id} className="detail-current-task" role="listitem">
              <strong>{task.title}</strong>
              <div className="detail-current-task-meta">
                <div className="detail-current-task-badges">
                  <span className="detail-current-task-stage">
                    {stageLabel}
                  </span>
                  {task.status === 'WAITING_CONFIRMATION' && (
                    <span className="detail-current-task-status is-waiting">
                      待确认
                    </span>
                  )}
                  {task.status === 'QUEUED' && (
                    <span className="detail-current-task-status is-queued">
                      排队中
                    </span>
                  )}
                </div>
                {platformTag && (
                  <span
                    className={`detail-current-task-platform is-${platformClass}`}
                  >
                    {platformTag}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default AgentCurrentTasks
