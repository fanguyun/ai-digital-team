import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Pagination, Segmented, Select } from 'antd'
import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Database,
  Folder,
  Layers,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  ServerCrash,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react'

import { useQuery, useSubscription } from '@cedarjs/web'

import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import {
  TaskDetail,
  type TaskDetailTask,
} from 'src/components/TaskDetail/TaskDetail'

import { groupTaskRuns } from './activityGroups'
import { describeWorkflowStage, WORKFLOW_STAGES } from './workflowFlow'

export const QUERY = gql`
  query TaskRuntimeDashboard(
    $filter: TaskRunFilter
    $first: Int
    $skip: Int
    $groupByThread: Boolean
  ) {
    taskRuns(
      filter: $filter
      first: $first
      skip: $skip
      groupByThread: $groupByThread
    ) {
      edges {
        cursor
        node {
          id
          taskId
          title
          platform
          externalReference
          primaryAgent
          projectKey
          projectName
          status
          currentStage
          summary
          inputTokens
          outputTokens
          cachedTokens
          threadTurnCount
          threadTotalTokens
          version
          startedAt
          updatedAt
          completedAt
          events {
            id
            sequence
            eventType
            status
            stage
            agent
            skills
            summary
            evidence
            inputTokens
            outputTokens
            cachedTokens
            modelId
            createdAt
          }
        }
      }
      pageInfo {
        endCursor
        hasNextPage
      }
      totalCount
      statusCounts {
        status
        count
      }
      platformCounts {
        key
        count
        runningCount
      }
      projectCounts {
        key
        label
        count
        runningCount
      }
    }
    runtimeHealth {
      database {
        status
        message
      }
      realtime {
        status
        message
      }
      serverTime
    }
    workspaceProjects {
      id
      key
      name
    }
  }
`

const TASK_RUNS_CHANGED = gql`
  subscription TaskRunsChanged {
    taskRunsChanged {
      id
      status
      currentStage
      summary
      version
      updatedAt
      completedAt
    }
  }
`

type TaskStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'WAITING_CONFIRMATION'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'

type TaskStage =
  'INTAKE' | 'PLANNING' | 'EXECUTION' | 'VERIFICATION' | 'DELIVERY'

type TaskEvent = {
  id: string
  sequence: number
  eventType: string
  status?: TaskStatus | null
  stage: TaskStage
  agent: string
  skills: string[]
  summary: string
  evidence?: unknown
  inputTokens?: number | null
  outputTokens?: number | null
  cachedTokens?: number | null
  modelId?: string | null
  createdAt: string
}

type TaskRun = {
  id: string
  taskId?: string | null
  title: string
  platform: string
  externalReference?: string | null
  primaryAgent: string
  projectKey?: string | null
  projectName?: string | null
  status: TaskStatus
  currentStage: TaskStage
  summary?: string | null
  inputTokens?: number | null
  outputTokens?: number | null
  cachedTokens?: number | null
  threadTurnCount?: number | null
  threadTotalTokens?: number | null
  version: number
  startedAt: string
  updatedAt: string
  completedAt?: string | null
  events: TaskEvent[]
}

type RuntimeHealth = {
  database: { status: string; message?: string | null }
  realtime: { status: string; message?: string | null }
  serverTime: string
}

const SINGLE_TASK_RUN_QUERY = gql`
  query TaskRuntimeDirectRun($id: ID!) {
    taskRun(id: $id) {
      id
      taskId
      title
      platform
      externalReference
      primaryAgent
      projectKey
      projectName
      status
      currentStage
      summary
      inputTokens
      outputTokens
      cachedTokens
      version
      startedAt
      updatedAt
      completedAt
      events {
        id
        sequence
        eventType
        status
        stage
        agent
        skills
        summary
        evidence
        inputTokens
        outputTokens
        cachedTokens
        modelId
        createdAt
      }
    }
  }
`

type TaskRuntimeDashboardProps = {
  onSystemState?: (state: SystemState) => void
  onOpenSidebar?: () => void
  initialAgentFilter?: string | null
  openRunId?: string | null
  onOpenRunHandled?: () => void
}

type SystemState = {
  tone: 'danger' | 'warning' | 'active' | 'idle'
  label: string
}

type DashboardVariables = {
  filter: {
    statuses?: TaskStatus[]
    search?: string
    primaryAgent?: string
    projectKey?: string
    platform?: string
  } | null
  first: number
  skip: number
  groupByThread: boolean
}

const PLATFORM_OPTIONS = [
  { value: 'codex', label: 'Codex' },
  { value: 'deepseek-harness', label: 'DeepSeek Harness (dsh)' },
  { value: 'antigravity', label: 'Antigravity (agy)' },
  { value: 'runbook', label: '场景快启 (runbook)' },
]

type WorkspaceProjectOption = {
  id: string
  key: string
  name: string
}

type StatusCount = {
  status: TaskStatus
  count: number
}

type FacetCount = {
  key: string
  label?: string | null
  count: number
  runningCount: number
}

type DashboardData = {
  taskRuns: {
    edges: Array<{ cursor: string; node: TaskRun }>
    pageInfo: { endCursor?: string | null; hasNextPage: boolean }
    totalCount: number
    statusCounts: StatusCount[]
    platformCounts?: FacetCount[]
    projectCounts?: FacetCount[]
  }
  runtimeHealth: RuntimeHealth
  workspaceProjects?: WorkspaceProjectOption[]
}

const PAGE_SIZE = 20
const FACET_RAIL_THRESHOLD = 1160
const FACET_WIDTH_STORAGE_KEY = 'flock.runtimeFacetRail.width'
const FACET_DEFAULT_WIDTH = 272
const FACET_MIN_WIDTH = 220
const FACET_MAX_WIDTH = 400

const loadRuntimeFacetWidth = (fallback = FACET_DEFAULT_WIDTH) => {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = Number(window.localStorage.getItem(FACET_WIDTH_STORAGE_KEY))
    if (
      Number.isFinite(raw) &&
      raw >= FACET_MIN_WIDTH &&
      raw <= FACET_MAX_WIDTH
    ) {
      return raw
    }
  } catch {
    // ignore storage errors
  }
  return fallback
}
const SEARCH_DEBOUNCE_MS = 300
const SUBSCRIPTION_DEBOUNCE_MS = 700

const STATUS_OPTIONS: Array<{ value: TaskStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'QUEUED', label: '排队中' },
  { value: 'RUNNING', label: '进行中' },
  { value: 'WAITING_CONFIRMATION', label: '待确认' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'FAILED', label: '失败' },
  { value: 'CANCELLED', label: '已取消' },
]

const STATUS_META: Record<
  TaskStatus,
  { label: string; tone: string; icon: typeof Clock3 }
> = {
  QUEUED: { label: '排队中', tone: 'queued', icon: Clock3 },
  RUNNING: { label: '进行中', tone: 'running', icon: CircleDashed },
  WAITING_CONFIRMATION: {
    label: '待确认',
    tone: 'waiting',
    icon: AlertCircle,
  },
  COMPLETED: { label: '已完成', tone: 'completed', icon: CheckCircle2 },
  FAILED: { label: '失败', tone: 'failed', icon: XCircle },
  CANCELLED: { label: '已取消', tone: 'cancelled', icon: XCircle },
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value))

const evidenceLabel = (evidence: unknown) => {
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) {
    return null
  }
  const path = 'path' in evidence ? evidence.path : undefined
  return typeof path === 'string' ? path : JSON.stringify(evidence)
}

const calculateSystemState = (
  health: RuntimeHealth | undefined,
  taskRuns: TaskRun[]
): SystemState => {
  if (!health || health.database.status !== 'UP') {
    return { tone: 'danger', label: '数据库异常' }
  }
  if (taskRuns.some((task) => task.status === 'FAILED')) {
    return { tone: 'danger', label: '存在失败任务' }
  }
  if (taskRuns.some((task) => task.status === 'WAITING_CONFIRMATION')) {
    return { tone: 'warning', label: '等待确认' }
  }
  if (taskRuns.some((task) => task.status === 'RUNNING')) {
    return { tone: 'active', label: '任务运行中' }
  }
  return { tone: 'idle', label: '系统空闲' }
}

const Loading = () => (
  <section className="workspace-view runtime-state-panel" aria-busy="true">
    <RefreshCw className="spin" size={22} />
    <h1>正在加载运行记录</h1>
    <p>正在连接本地任务运行时。</p>
  </section>
)

const Failure = ({ error, onRetry }: { error: Error; onRetry: () => void }) => (
  <section className="workspace-view runtime-state-panel failure">
    <ServerCrash size={24} />
    <h1>任务运行时暂不可用</h1>
    <p>{error.message}</p>
    <button type="button" onClick={onRetry}>
      <RotateCcw size={15} /> 重试连接
    </button>
  </section>
)

const RealtimeStatus = ({
  connected,
  health,
}: {
  connected: boolean
  health: RuntimeHealth
}) => (
  <span className={`realtime-badge ${connected ? 'online' : 'offline'}`}>
    {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
    {connected && health.realtime.status === 'UP' ? '实时在线' : '实时重连中'}
  </span>
)

const stageLabel = (stage: TaskStage) =>
  WORKFLOW_STAGES.find((item) => item.value === stage)?.label || stage

const ActivityView = ({
  taskRuns,
  projects,
  projectKey,
  platform,
  viewMode,
  page,
  pendingPage,
  totalCount,
  statusCounts,
  platformCounts,
  projectCounts,
  pageLoading,
  status,
  searchInput,
  onViewModeChange,
  onStatusChange,
  onSearchInputChange,
  onProjectKeyChange,
  onPlatformChange,
  onPageChange,
  onRefresh,
}: {
  taskRuns: TaskRun[]
  projects: WorkspaceProjectOption[]
  projectKey: string | null
  platform: string | null
  viewMode: 'thread' | 'run'
  page: number
  pendingPage: number | null
  totalCount: number
  statusCounts: Record<TaskStatus, number>
  platformCounts: FacetCount[]
  projectCounts: FacetCount[]
  pageLoading: boolean
  status: TaskStatus | 'ALL'
  searchInput: string
  onViewModeChange: (mode: 'thread' | 'run') => void
  onStatusChange: (status: TaskStatus | 'ALL') => void
  onSearchInputChange: (value: string) => void
  onProjectKeyChange: (projectKey: string | null) => void
  onPlatformChange: (platform: string | null) => void
  onPageChange: (page: number) => void
  onRefresh?: () => void
}) => {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const shellRef = useRef<HTMLDivElement | null>(null)
  const prevWideRef = useRef<boolean | null>(null)
  const [isWideShell, setIsWideShell] = useState(false)
  const [railUserCollapsed, setRailUserCollapsed] = useState(false)
  const [facetWidth, setFacetWidth] = useState(() => loadRuntimeFacetWidth())
  const [facetDragging, setFacetDragging] = useState(false)
  const facetDragRef = useRef({ x: 0, width: FACET_DEFAULT_WIDTH })
  const showFacetRail = isWideShell && !railUserCollapsed

  const handleStartFacetResize = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    event.preventDefault()
    facetDragRef.current = { x: event.clientX, width: facetWidth }
    setFacetDragging(true)
    const onMove = (moveEvent: PointerEvent) => {
      const next = Math.max(
        FACET_MIN_WIDTH,
        Math.min(
          FACET_MAX_WIDTH,
          facetDragRef.current.width +
            (moveEvent.clientX - facetDragRef.current.x)
        )
      )
      setFacetWidth(next)
    }
    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setFacetDragging(false)
      const finalWidth = Math.max(
        FACET_MIN_WIDTH,
        Math.min(
          FACET_MAX_WIDTH,
          facetDragRef.current.width +
            (upEvent.clientX - facetDragRef.current.x)
        )
      )
      setFacetWidth(finalWidth)
      try {
        window.localStorage.setItem(
          FACET_WIDTH_STORAGE_KEY,
          String(Math.round(finalWidth))
        )
      } catch {
        // ignore storage errors
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const handleResetFacetWidth = () => {
    setFacetWidth(FACET_DEFAULT_WIDTH)
    try {
      window.localStorage.setItem(
        FACET_WIDTH_STORAGE_KEY,
        String(FACET_DEFAULT_WIDTH)
      )
    } catch {
      // ignore storage errors
    }
  }
  // 线程模式已由服务端完成聚合与分页，直接使用服务端返回的节点，避免本页收缩闪动。
  const groupedTasks = useMemo(() => groupTaskRuns(taskRuns), [taskRuns])
  const displayRows = useMemo(() => {
    if (viewMode === 'thread') {
      return taskRuns.map((task) => {
        const turnCount = task.threadTurnCount ?? 1
        const totalTokens =
          task.threadTotalTokens ??
          (task.inputTokens ?? 0) + (task.outputTokens ?? 0)
        return {
          key: task.id,
          task,
          count: turnCount,
          countLabel: `共 ${turnCount} 轮`,
          totalTokens,
        }
      })
    }
    return groupedTasks.map((g) => ({
      key: g.key,
      task: g.task,
      count: g.items.length,
      countLabel: `共 ${g.items.length} 次`,
      totalTokens: 0,
    }))
  }, [groupedTasks, taskRuns, viewMode])

  const countFor = (option: TaskStatus | 'ALL') =>
    option === 'ALL' ? totalCount : (statusCounts[option] ?? 0)

  const selectedTask = taskRuns.find((task) => task.id === selectedTaskId)
  const hasSelectedTask = Boolean(selectedTask)

  const platformCountMap = useMemo(
    () => new Map(platformCounts.map((entry) => [entry.key, entry])),
    [platformCounts]
  )
  const projectCountMap = useMemo(
    () => new Map(projectCounts.map((entry) => [entry.key, entry])),
    [projectCounts]
  )
  const mergedProjects = useMemo(() => {
    const list: Array<{
      key: string
      name: string
      isManaged: boolean
    }> = []
    const seen = new Set<string>()
    for (const project of projects) {
      if (!project?.key || seen.has(project.key)) continue
      seen.add(project.key)
      list.push({
        key: project.key,
        name: project.name || project.key,
        isManaged: true,
      })
    }
    const localEntries = projectCounts
      .filter((entry) => entry?.key && !seen.has(entry.key))
      .sort(
        (left, right) =>
          right.count - left.count ||
          (left.label || left.key).localeCompare(
            right.label || right.key,
            'zh-CN'
          )
      )
    for (const entry of localEntries) {
      seen.add(entry.key)
      list.push({
        key: entry.key,
        name: entry.label || entry.key.replace(/^local:/, ''),
        isManaged: false,
      })
    }
    if (projectKey && !seen.has(projectKey)) {
      list.push({
        key: projectKey,
        name: projectKey.replace(/^local:/, ''),
        isManaged: false,
      })
    }
    return list
  }, [projects, projectCounts, projectKey])
  const allPlatformTotal = useMemo(
    () => platformCounts.reduce((sum, entry) => sum + entry.count, 0),
    [platformCounts]
  )
  const allPlatformRunning = useMemo(
    () => platformCounts.reduce((sum, entry) => sum + entry.runningCount, 0),
    [platformCounts]
  )

  useEffect(() => {
    if (hasSelectedTask) return
    const el = shellRef.current
    if (!el) return

    const updateWidth = () => {
      const nextWide = el.clientWidth >= FACET_RAIL_THRESHOLD
      if (nextWide !== prevWideRef.current) {
        setIsWideShell(nextWide)
        if (prevWideRef.current !== null) {
          setRailUserCollapsed(false)
        }
        prevWideRef.current = nextWide
      }
    }

    updateWidth()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasSelectedTask])

  if (selectedTask) {
    return (
      <TaskDetail
        task={selectedTask as TaskDetailTask}
        onBack={() => setSelectedTaskId(null)}
        onRefresh={onRefresh}
      />
    )
  }

  const hasFacetFilter = Boolean(platform || projectKey)
  const facetToolLabel = (option: { value: string; label: string }) => {
    if (option.value === 'deepseek-harness') return 'DeepSeek Harness'
    if (option.value === 'runbook') return '场景快启'
    return option.label
  }
  const activePlatformEntry = platform ? platformCountMap.get(platform) : null
  const allProjectTotal = activePlatformEntry
    ? activePlatformEntry.count
    : allPlatformTotal
  const allProjectRunning = activePlatformEntry
    ? activePlatformEntry.runningCount
    : allPlatformRunning

  const renderFacetMeta = (count: number, runningCount: number) => (
    <span className="runtime-facet-meta">
      {runningCount > 0 && (
        <span
          className="runtime-facet-live-dot"
          role="img"
          aria-label={`${runningCount} 个运行中`}
          title={`${runningCount} 个运行中`}
        />
      )}
      <span className="runtime-facet-count">{count}</span>
    </span>
  )

  return (
    <div
      className={`runtime-activity-shell${showFacetRail ? ' has-facet-rail' : ''}${facetDragging ? ' is-facet-dragging' : ''}`}
      style={
        { '--runtime-facet-width': `${facetWidth}px` } as React.CSSProperties
      }
      ref={shellRef}
    >
      {showFacetRail && (
        <aside className="runtime-facet-rail" aria-label="快速筛选">
          <div className="runtime-facet-header">
            <span>快速筛选</span>
            <div className="runtime-facet-actions">
              {hasFacetFilter && (
                <button
                  type="button"
                  className="runtime-facet-action-btn"
                  onClick={() => {
                    onPlatformChange(null)
                    onProjectKeyChange(null)
                  }}
                >
                  重置
                </button>
              )}
              <button
                type="button"
                className="runtime-facet-action-btn"
                aria-label="收起左侧筛选栏"
                onClick={() => setRailUserCollapsed(true)}
              >
                <PanelLeftClose size={13} aria-hidden="true" />
                <span>收起</span>
              </button>
            </div>
          </div>

          <section className="runtime-facet-group">
            <h3 className="runtime-facet-heading">本地 Agent 工具</h3>
            <div className="runtime-facet-list">
              <button
                type="button"
                className={`runtime-facet-item${!platform ? ' active' : ''}`}
                onClick={() => onPlatformChange(null)}
              >
                <Layers size={13} aria-hidden="true" />
                <span className="runtime-facet-label">全部工具</span>
                {renderFacetMeta(allPlatformTotal, allPlatformRunning)}
              </button>
              {PLATFORM_OPTIONS.map((option) => {
                const stat = platformCountMap.get(option.value)
                return (
                  <button
                    type="button"
                    key={option.value}
                    className={`runtime-facet-item${platform === option.value ? ' active' : ''}`}
                    title={option.label}
                    onClick={() => onPlatformChange(option.value)}
                  >
                    <AgentToolIcon tool={option.value} size={13} />
                    <span className="runtime-facet-label">
                      {facetToolLabel(option)}
                    </span>
                    {renderFacetMeta(stat?.count ?? 0, stat?.runningCount ?? 0)}
                  </button>
                )
              })}
            </div>
          </section>

          {mergedProjects.length > 0 && (
            <section className="runtime-facet-group is-projects-group">
              <h3 className="runtime-facet-heading">工作区</h3>
              <div className="runtime-facet-list is-projects">
                <button
                  type="button"
                  className={`runtime-facet-item${!projectKey ? ' active' : ''}`}
                  onClick={() => onProjectKeyChange(null)}
                >
                  <Layers size={13} aria-hidden="true" />
                  <span className="runtime-facet-label">全部项目</span>
                  {renderFacetMeta(allProjectTotal, allProjectRunning)}
                </button>
                {mergedProjects.map((project) => {
                  const stat = projectCountMap.get(project.key)
                  return (
                    <button
                      type="button"
                      key={project.key}
                      className={`runtime-facet-item${projectKey === project.key ? ' active' : ''}`}
                      title={
                        project.isManaged
                          ? project.name
                          : `${project.name}（本地 Agent 项目）`
                      }
                      onClick={() => onProjectKeyChange(project.key)}
                    >
                      <Folder size={13} aria-hidden="true" />
                      <span className="runtime-facet-label">
                        {project.name}
                      </span>
                      {renderFacetMeta(
                        stat?.count ?? 0,
                        stat?.runningCount ?? 0
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          )}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="调整快速筛选栏宽度"
            title="拖拽调整宽度（双击复位）"
            className={`runtime-facet-resizer${facetDragging ? ' is-dragging' : ''}`}
            onPointerDown={handleStartFacetResize}
            onDoubleClick={handleResetFacetWidth}
          />
        </aside>
      )}

      <div className="runtime-activity-main">
        <div className="runtime-toolbar">
          {isWideShell && railUserCollapsed && (
            <button
              type="button"
              className="runtime-facet-expand"
              aria-label="展开左侧筛选栏"
              onClick={() => setRailUserCollapsed(false)}
            >
              <PanelLeftOpen size={14} aria-hidden="true" />
              <span>筛选栏</span>
            </button>
          )}
          <Segmented
            aria-label="运行记录视图"
            value={viewMode}
            onChange={(value) => onViewModeChange(value as 'thread' | 'run')}
            options={[
              { label: '按线程', value: 'thread' },
              { label: '按轮次', value: 'run' },
            ]}
          />
          <label className="runtime-search">
            <input
              aria-label="搜索运行记录"
              placeholder="搜索任务、岗位或阶段"
              value={searchInput}
              onChange={(event) => onSearchInputChange(event.target.value)}
            />
          </label>
          {!showFacetRail && mergedProjects.length > 0 && (
            <Select
              allowClear
              aria-label="筛选工作区项目"
              placeholder="全部项目"
              style={{ minWidth: 168 }}
              value={projectKey}
              onChange={(value) => onProjectKeyChange(value || null)}
              options={mergedProjects.map((project) => ({
                value: project.key,
                label: project.name,
              }))}
            />
          )}
          {!showFacetRail && (
            <Select
              allowClear
              aria-label="筛选本地 Agent 工具"
              placeholder="全部工具"
              style={{ minWidth: 168 }}
              value={platform}
              onChange={(value) => onPlatformChange(value || null)}
              options={PLATFORM_OPTIONS}
            />
          )}
        </div>
        <div className="runtime-filter" aria-label="运行状态筛选">
          {STATUS_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.value}
              className={status === option.value ? 'active' : ''}
              onClick={() => onStatusChange(option.value)}
            >
              {option.label}
              <span>{countFor(option.value)}</span>
            </button>
          ))}
        </div>
        {displayRows.length ? (
          <div className="runtime-list">
            {displayRows.map((group) => {
              const task = group.task
              const statusMeta = STATUS_META[task.status]
              const StatusIcon = statusMeta.icon
              const latestEvent = task.events.at(-1)
              const evidence = evidenceLabel(latestEvent?.evidence)
              return (
                <article className="runtime-row" key={group.key}>
                  <button
                    type="button"
                    className="runtime-row-main"
                    onClick={() => setSelectedTaskId(task.id)}
                    aria-label={`查看任务详情：${task.title}`}
                  >
                    <span className={`runtime-status-icon ${statusMeta.tone}`}>
                      <StatusIcon size={17} />
                    </span>
                    <span className="runtime-row-copy">
                      <span className="runtime-row-title">
                        {task.title}
                        {group.count > 1 && (
                          <span className="runtime-repeat-count">
                            {group.countLabel}
                          </span>
                        )}
                      </span>
                      <span className="runtime-row-summary">
                        {task.summary || '暂无摘要'}
                      </span>
                      <span className="runtime-row-meta">
                        <b className="runtime-tool-pill">
                          <AgentToolIcon tool={task.platform} size={12} />
                          <span>{formatToolLabel(task.platform, true)}</span>
                        </b>
                        <span>{task.primaryAgent}</span>
                        {group.totalTokens > 0 && (
                          <span>
                            {group.totalTokens >= 1000
                              ? `${(group.totalTokens / 1000).toFixed(1)}K tokens`
                              : `${group.totalTokens} tokens`}
                          </span>
                        )}
                        {task.projectName && (
                          <span className="runtime-project-tag">
                            {task.projectName}
                          </span>
                        )}
                        <span>{stageLabel(task.currentStage)}</span>
                        <span
                          className="runtime-stage-track"
                          aria-label={`阶段进度：${WORKFLOW_STAGES.map(
                            (stage, index) => {
                              const described = describeWorkflowStage(
                                task,
                                stage.value,
                                index
                              )
                              const status = {
                                done: '已完成',
                                active: '进行中',
                                waiting: '待确认',
                                failed: '异常',
                                next: '未开始',
                              }[described.state]
                              return `${stage.label}${status}`
                            }
                          ).join('，')}`}
                        >
                          <span className="runtime-stage-label">阶段进度</span>
                          {WORKFLOW_STAGES.map((stage, index) => {
                            const described = describeWorkflowStage(
                              task,
                              stage.value,
                              index
                            )
                            const status = {
                              done: '已完成',
                              active: '进行中',
                              waiting: '待确认',
                              failed: '异常',
                              next: '未开始',
                            }[described.state]
                            const tooltip = `${stage.label}：${status}`
                            return (
                              <i
                                key={stage.value}
                                className={described.state}
                                role="img"
                                aria-label={tooltip}
                                data-tooltip={tooltip}
                                title={tooltip}
                              />
                            )
                          })}
                        </span>
                        {latestEvent?.skills.map((skill) => (
                          <em key={skill}>{skill}</em>
                        ))}
                      </span>
                      {evidence && (
                        <span className="runtime-evidence">
                          证据：{evidence}
                        </span>
                      )}
                    </span>
                    <span className="runtime-row-side">
                      <span className={`runtime-status ${statusMeta.tone}`}>
                        {statusMeta.label}
                      </span>
                      <time
                        dateTime={task.startedAt}
                        title={`开始时间 ${formatDate(task.startedAt)}`}
                      >
                        {formatDate(task.startedAt)}
                      </time>
                    </span>
                  </button>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="runtime-empty-inline">
            <Database size={22} />
            <strong>暂无匹配记录</strong>
            <span>换个关键词，或切换状态筛选。</span>
          </div>
        )}
        {totalCount > PAGE_SIZE && (
          <nav className="runtime-pagination" aria-label="运行记录分页">
            <span className="runtime-pagination-summary">
              {pendingPage === null
                ? viewMode === 'thread'
                  ? `共 ${totalCount} 个线程 · 每页 ${PAGE_SIZE} 个`
                  : `共 ${totalCount} 条 · 每页 ${PAGE_SIZE} 条`
                : `正在加载第 ${pendingPage + 1} 页…`}
            </span>
            <Pagination
              current={page + 1}
              pageSize={PAGE_SIZE}
              total={totalCount}
              disabled={pageLoading}
              responsive
              showLessItems
              showSizeChanger={false}
              showTitle={false}
              onChange={onPageChange}
            />
          </nav>
        )}
      </div>
    </div>
  )
}

const TaskRuntimeDashboard = ({
  onSystemState,
  onOpenSidebar,
  initialAgentFilter = null,
  openRunId = null,
  onOpenRunHandled,
}: TaskRuntimeDashboardProps) => {
  const [viewMode, setViewMode] = useState<'thread' | 'run'>('thread')
  const [directRunId, setDirectRunId] = useState<string | null>(null)

  useEffect(() => {
    if (!openRunId) return
    setDirectRunId(openRunId)
    onOpenRunHandled?.()
  }, [openRunId, onOpenRunHandled])

  const { data: directRunData } = useQuery<{ taskRun?: TaskRun | null }>(
    SINGLE_TASK_RUN_QUERY,
    {
      variables: { id: directRunId || '' },
      skip: !directRunId,
      fetchPolicy: 'cache-and-network',
    }
  )
  const [requestedPage, setRequestedPage] = useState(0)
  const [displayedPage, setDisplayedPage] = useState(0)
  const [view, setView] = useState<DashboardData | null>(null)
  const [status, setStatus] = useState<TaskStatus | 'ALL'>('ALL')
  const [projectKey, setProjectKey] = useState<string | null>(null)
  const [platform, setPlatform] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [searchKeyword, setSearchKeyword] = useState('')
  const [subscriptionFailed, setSubscriptionFailed] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchKeyword(searchInput.trim())
    }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const variables = useMemo<DashboardVariables>(() => {
    const filter: {
      statuses?: TaskStatus[]
      search?: string
      primaryAgent?: string
      projectKey?: string
      platform?: string
    } = {}
    if (status !== 'ALL') filter.statuses = [status]
    if (searchKeyword) filter.search = searchKeyword
    if (initialAgentFilter) filter.primaryAgent = initialAgentFilter
    if (projectKey) filter.projectKey = projectKey
    if (platform) filter.platform = platform
    return {
      filter: Object.keys(filter).length ? filter : null,
      first: PAGE_SIZE,
      skip: requestedPage * PAGE_SIZE,
      groupByThread: viewMode === 'thread',
    }
  }, [
    initialAgentFilter,
    platform,
    projectKey,
    requestedPage,
    searchKeyword,
    status,
    viewMode,
  ])

  const { data, error, loading, refetch } = useQuery<
    DashboardData,
    DashboardVariables
  >(QUERY, {
    variables,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  })

  // Apollo 在 variables 变化时可能继续暴露上一页的 data。只有目标页请求完成后
  // 才同时提交页码和数据，避免出现“新页码 + 旧列表”的错位状态。
  useEffect(() => {
    if (loading || error || !data) return

    const nextPageCount = Math.max(
      1,
      Math.ceil(data.taskRuns.totalCount / PAGE_SIZE)
    )
    if (requestedPage > nextPageCount - 1) {
      setRequestedPage(nextPageCount - 1)
      return
    }

    setView(data)
    setDisplayedPage(requestedPage)
  }, [data, error, loading, requestedPage])

  useEffect(() => {
    if (error && view && requestedPage !== displayedPage) {
      setRequestedPage(displayedPage)
    }
  }, [displayedPage, error, requestedPage, view])

  const variablesRef = useRef(variables)
  variablesRef.current = variables

  const refreshLatest = useCallback(() => {
    if (requestedPage !== 0) {
      setRequestedPage(0)
      return
    }
    void refetch({ ...variablesRef.current, skip: 0 })
  }, [refetch, requestedPage])

  const refreshTimer = useRef<number | null>(null)
  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current !== null) {
      window.clearTimeout(refreshTimer.current)
    }
    refreshTimer.current = window.setTimeout(() => {
      refreshTimer.current = null
      refreshLatest()
    }, SUBSCRIPTION_DEBOUNCE_MS)
  }, [refreshLatest])

  useEffect(
    () => () => {
      if (refreshTimer.current !== null) {
        window.clearTimeout(refreshTimer.current)
      }
    },
    []
  )

  useSubscription(TASK_RUNS_CHANGED, {
    onData: () => {
      setSubscriptionFailed(false)
      scheduleRefresh()
    },
    onError: () => setSubscriptionFailed(true),
  })

  useEffect(() => {
    const reconnect = () => {
      setSubscriptionFailed(false)
      scheduleRefresh()
    }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [scheduleRefresh])

  const tasks = useMemo(
    () => view?.taskRuns.edges.map((edge) => edge.node) ?? [],
    [view]
  )
  const totalCount = view?.taskRuns.totalCount ?? 0
  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(
      Object.keys(STATUS_META).map((status) => [status, 0])
    ) as Record<TaskStatus, number>
    for (const entry of view?.taskRuns.statusCounts ?? []) {
      counts[entry.status] = entry.count
    }
    return counts
  }, [view])
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const systemState = calculateSystemState(view?.runtimeHealth, tasks)

  useEffect(() => {
    onSystemState?.({ label: systemState.label, tone: systemState.tone })
  }, [onSystemState, systemState.label, systemState.tone])

  const changeViewMode = (nextMode: 'thread' | 'run') => {
    setViewMode(nextMode)
    setRequestedPage(0)
  }

  const changeStatus = (nextStatus: TaskStatus | 'ALL') => {
    setStatus(nextStatus)
    setRequestedPage(0)
  }

  const changeSearchInput = (value: string) => {
    setSearchInput(value)
    setRequestedPage(0)
  }

  const changeProjectKey = (nextProjectKey: string | null) => {
    setProjectKey(nextProjectKey)
    setRequestedPage(0)
  }

  const changePlatform = (nextPlatform: string | null) => {
    setPlatform(nextPlatform)
    setRequestedPage(0)
  }

  const changePage = (targetPage: number) => {
    const targetIndex = targetPage - 1
    if (
      targetIndex < 0 ||
      targetIndex >= pageCount ||
      targetIndex === requestedPage
    ) {
      return
    }
    setRequestedPage(targetIndex)
  }

  if (directRunId && directRunData?.taskRun) {
    return (
      <section className="workspace-view task-runtime-view">
        <TaskDetail
          task={directRunData.taskRun as TaskDetailTask}
          onBack={() => setDirectRunId(null)}
          onRefresh={refreshLatest}
        />
      </section>
    )
  }

  if (!view) {
    if (error) return <Failure error={error} onRetry={refreshLatest} />
    if (loading) return <Loading />
    return null
  }

  const { runtimeHealth } = view

  return (
    <section className="workspace-view task-runtime-view">
      <div className="page-intro runtime-page-intro">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="section-kicker">执行追踪</div>
          <h1>运行记录</h1>
          <p>点击任务记录查看阶段、日志、岗位、Skill、证据、模型和 Token。</p>
        </div>
        <div className="runtime-page-actions">
          <span className={`system-state ${systemState.tone}`}>
            {systemState.label}
          </span>
          <RealtimeStatus
            connected={
              !subscriptionFailed && runtimeHealth.realtime.status === 'UP'
            }
            health={runtimeHealth}
          />
          <button
            type="button"
            className="runtime-refresh"
            onClick={refreshLatest}
            disabled={loading}
            aria-label="刷新任务状态"
            title="刷新任务状态"
          >
            <RefreshCw className={loading ? 'spin' : ''} size={17} />
          </button>
        </div>
      </div>
      <ActivityView
        taskRuns={tasks}
        projects={view?.workspaceProjects ?? []}
        projectKey={projectKey}
        platform={platform}
        viewMode={viewMode}
        page={displayedPage}
        pendingPage={
          loading && requestedPage !== displayedPage ? requestedPage : null
        }
        totalCount={totalCount}
        statusCounts={statusCounts}
        platformCounts={view?.taskRuns.platformCounts ?? []}
        projectCounts={view?.taskRuns.projectCounts ?? []}
        pageLoading={loading}
        status={status}
        searchInput={searchInput}
        onViewModeChange={changeViewMode}
        onStatusChange={changeStatus}
        onSearchInputChange={changeSearchInput}
        onProjectKeyChange={changeProjectKey}
        onPlatformChange={changePlatform}
        onRefresh={refreshLatest}
        onPageChange={changePage}
      />
    </section>
  )
}

export default TaskRuntimeDashboard
