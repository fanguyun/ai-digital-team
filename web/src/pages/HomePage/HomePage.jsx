import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useApolloClient } from '@apollo/client'
import { Modal, Segmented } from 'antd'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Box,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Globe,
  Inbox,
  LayoutGrid,
  List,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Store,
  Sun,
  X,
} from 'lucide-react'

import { Metadata, useMutation, useQuery, useSubscription } from '@cedarjs/web'

import { useAuth } from 'src/auth'
import ActionCenter from 'src/components/ActionCenter/ActionCenter'
import {
  actionDismissKey,
  applyDismissedActions,
  buildActionCenterModel,
  loadDismissedActionKeys,
  saveDismissedActionKeys,
} from 'src/components/ActionCenter/actionItems'
import AgentCurrentTasks, {
  groupActiveTasksByAgent,
} from 'src/components/AgentCurrentTasks/AgentCurrentTasks'
import AgentMetricsOverview, {
  formatJoinedAt,
} from 'src/components/AgentMetricsOverview/AgentMetricsOverview'
import { resolveMetricsRange } from 'src/components/AgentMetricsOverview/metricsTimeRange'
import AgentOffice from 'src/components/AgentOffice/AgentOffice'
import AgentOfficeView, {
  formatTaskStage,
} from 'src/components/AgentOfficeView/AgentOfficeView'
import AgentRoleIcon, {
  roleBadgeStyle,
} from 'src/components/AgentRoleIcon/AgentRoleIcon'
import CalendarWorkspace from 'src/components/CalendarWorkspace/CalendarWorkspace'
import CapabilityHealthCenter from 'src/components/CapabilityHealthCenter/CapabilityHealthCenter'
import CommandPalette from 'src/components/CommandPalette/CommandPalette'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import OfficeStatGrid from 'src/components/OfficeStatGrid/OfficeStatGrid'
import {
  RUNTIME_FILTER_LABELS,
  filterAgentsByRuntime,
} from 'src/components/OfficeStatGrid/runtimeFilter'
import QuickLauncher from 'src/components/QuickLauncher/QuickLauncher'
import RemoteApps from 'src/components/RemoteApps/RemoteApps'
import RoleEvaluationHistory from 'src/components/RoleEvaluationHistory/RoleEvaluationHistory'
import ScenarioWorkspace from 'src/components/ScenarioWorkspace/ScenarioWorkspace'
import SidebarAgentDock, {
  summarizeRunsByPlatform,
} from 'src/components/SidebarAgentDock/SidebarAgentDock'
import SkillMarket from 'src/components/SkillMarket/SkillMarket'
import TaskBoard from 'src/components/TaskBoard/TaskBoard'
import TaskPulse from 'src/components/TaskPulse/TaskPulse'
import TaskRuntimeCell from 'src/components/TaskRuntimeDashboard/TaskRuntimeDashboard'
import TodayBriefing from 'src/components/TodayBriefing/TodayBriefing'
import TrayPopover from 'src/components/TrayPopover/TrayPopover'
import UserAvatar from 'src/components/UserAvatar/UserAvatar'
import WeeklyReport from 'src/components/WeeklyReport/WeeklyReport'
import WorkspaceTopbar, {
  WORKSPACE_VIEW_META,
} from 'src/components/WorkspaceTopbar/WorkspaceTopbar'
import { RAFIKI_CREDIT, sceneForAgent } from 'src/illustrations/rafikiScenes'
import { useThemedSceneSrc } from 'src/illustrations/useThemedSceneSrc'
import { copyText } from 'src/lib/clipboard'
import { loadDefaultStartView } from 'src/lib/defaultStartView'
import { useFocusTrap } from 'src/lib/focusTrap'
import { useUserProfile } from 'src/lib/userProfile'
import { useTheme } from 'src/theme'

import agentManifest from '../../../../agents/manifest.json'

const agents = agentManifest.agents
const groups = ['全部岗位', ...agentManifest.groups]
const agentPaths = Object.fromEntries(agents.map(({ id, slug }) => [id, slug]))
const agentDocuments = import.meta.glob('../../../../agents/*/AGENTS.md', {
  eager: true,
  import: 'default',
  query: '?raw',
})

const AGENT_RUNTIME_STATUSES = gql`
  query AgentRuntimeStatuses($overviewRange: RuntimeTimeRange) {
    taskRuns(
      filter: { statuses: [QUEUED, RUNNING, WAITING_CONFIRMATION] }
      first: 100
    ) {
      edges {
        node {
          id
          title
          platform
          externalReference
          primaryAgent
          status
          currentStage
          updatedAt
        }
      }
    }
    teamRuntimeOverview(range: $overviewRange) {
      totalWorkCount
      totalTaskCount
      trackedWorkCount
      inputTokens
      outputTokens
      cachedTokens
      totalTokens
      inputTokenCoverage
      outputTokenCoverage
      cachedTokenCoverage
      totalTokenCoverage
      agents {
        agent
        workCount
        trackedWorkCount
        inputTokens
        outputTokens
        cachedTokens
        totalTokens
        inputTokenCoverage
        outputTokenCoverage
        cachedTokenCoverage
        totalTokenCoverage
        latestModelId
        firstTaskAt
        lastTaskAt
      }
    }
  }
`

const AGENT_RUNTIME_CHANGED = gql`
  subscription AgentRuntimeChanged {
    taskRunsChanged {
      id
      primaryAgent
      status
      updatedAt
    }
  }
`

const ACTION_CENTER_OVERVIEW = gql`
  query ActionCenterOverview {
    taskRuns(
      filter: { statuses: [QUEUED, RUNNING, WAITING_CONFIRMATION, FAILED] }
      first: 100
    ) {
      edges {
        node {
          id
          title
          platform
          externalReference
          primaryAgent
          status
          summary
          taskId
          projectKey
          projectName
          updatedAt
        }
      }
    }
    recentCompletedRuns: taskRuns(
      filter: { statuses: [COMPLETED] }
      first: 100
    ) {
      edges {
        node {
          id
          platform
          externalReference
          taskId
          updatedAt
        }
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
    }
    installedSkills {
      id
      name
      updatable
    }
    scenarioScheduledDigests(limit: 20) {
      id
      taskId
      threadKey
      scenarioName
      actionLabel
      title
      status
      tool
      agentSlug
      projectName
      summary
      latestRunId
      createdAt
      updatedAt
    }
    automations {
      id
      name
      source
      editable
      tool
      fallbackTool
      enabled
      status
      projectId
      projectName
      lastRunAt
      lastRunStatus
      expectedLastRunAt
      alertKind
      alertMessage
      updatedAt
      schedule {
        summary
      }
    }
    tasks(
      statuses: [
        "AWAITING_APPROVAL"
        "AWAITING_REVIEW"
        "WAITING_CONFIRMATION"
        "ENVIRONMENT_BLOCKED"
        "FAILED"
      ]
    ) {
      id
      title
      agentSlug
      priority
      status
      projectId
      projectName
      updatedAt
      reviewNote
      workflow {
        status
        currentStep
        note
      }
      planPath
      blocker {
        prompt
      }
      confirmation {
        runId
        prompt
      }
      artifacts {
        id
      }
      runs {
        summary
        platform
      }
    }
    workspaceProjects {
      id
      key
      name
      isBuiltin
    }
  }
`

const ROLE_EVALUATION_TOOLS = gql`
  query RoleEvaluationTools {
    roleEvaluationTools {
      id
      name
      available
      version
      reason
    }
  }
`

const DISPATCH_ROLE_EVALUATION = gql`
  mutation DispatchRoleEvaluation($input: DispatchRoleEvaluationInput!) {
    dispatchRoleEvaluation(input: $input) {
      id
      agentSlug
      agentName
      tool
      startedAt
      reportPath
      logPath
      pid
    }
  }
`

const ROLE_EVALUATION_PROBE = gql`
  query RoleEvaluationProbe($agentSlug: String) {
    roleEvaluations(agentSlug: $agentSlug) {
      id
      status
      reportPath
      failureReason
    }
  }
`

/** 派发后只在这个窗口内盯着评估状态，之后交给评估记录与任务看板 */
const EVALUATION_PROBE_TIMEOUT_MS = 20_000

const EVALUATION_TOOL_STORAGE_KEY = 'pdt.roleEvaluation.tool'

const readEvaluationToolPreference = () => {
  try {
    return window.localStorage.getItem(EVALUATION_TOOL_STORAGE_KEY) || 'codex'
  } catch {
    return 'codex'
  }
}

const getAgentRuntimeState = ({
  activeTasks = [],
  activeTask,
  loading,
  error,
}) => {
  const tasks =
    activeTasks.length > 0 ? activeTasks : activeTask ? [activeTask] : []
  const primaryTask = tasks[0] || null
  if (!primaryTask && loading) {
    return { label: '同步中', tone: 'syncing', task: null, tasks: [] }
  }
  if (!primaryTask && error) {
    return { label: '状态未知', tone: 'unknown', task: null, tasks: [] }
  }
  if (!primaryTask) {
    return { label: '空闲', tone: 'idle', task: null, tasks: [] }
  }
  if (primaryTask.status === 'WAITING_CONFIRMATION') {
    return { label: '待确认', tone: 'waiting', task: primaryTask, tasks }
  }
  return {
    label: primaryTask.status === 'QUEUED' ? '排队中' : '工作中',
    tone: 'working',
    task: primaryTask,
    tasks,
  }
}

const WORKSPACE_VIEWS = new Set(Object.keys(WORKSPACE_VIEW_META))

const initialWorkspaceView = () => {
  if (typeof window === 'undefined') return 'overview'
  const view = new URLSearchParams(window.location.search).get('view')
  if (WORKSPACE_VIEWS.has(view)) return view
  return loadDefaultStartView()
}

const SETTINGS_TABS = new Set([
  'health',
  'security',
  'maintenance',
  'updates',
  'appearance',
  'actions',
  'workflows',
  'ops-presets',
  'projects',
  'knowledge',
])

const initialSettingsTab = () => {
  if (typeof window === 'undefined') return 'health'
  const tab = new URLSearchParams(window.location.search).get('tab')
  return SETTINGS_TABS.has(tab) ? tab : 'health'
}

const initialTaskAgent = () => {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('agent')
}

const initialTaskOpenRequest = () => {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const taskId = params.get('taskId')
  if (!taskId) return null
  return { taskId, section: params.get('section') || 'brief' }
}

const initialRunbookOpenId = () => {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('runbookId')
}

const initialAutomationOpenId = () => {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('automationId')
}

const surfaceMode = () => {
  if (typeof window === 'undefined') return 'workspace'
  const surface = new URLSearchParams(window.location.search).get('surface')
  if (surface === 'launcher' || surface === 'tray') return surface
  return 'workspace'
}

function WorkspaceApp() {
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuth()
  const { profile: userProfile, displayName } = useUserProfile(
    user?.username || 'Fan'
  )
  const apolloClient = useApolloClient()
  const [workspaceView, setWorkspaceView] = useState(initialWorkspaceView)
  const [settingsTab, setSettingsTab] = useState(initialSettingsTab)
  const [marketTab, setMarketTab] = useState('plugins')
  const [refreshing, setRefreshing] = useState(false)
  const [isPageVisible, setIsPageVisible] = useState(
    () =>
      typeof document === 'undefined' || document.visibilityState !== 'hidden'
  )
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const handleVisibility = () => {
      setIsPageVisible(document.visibilityState !== 'hidden')
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility)
  }, [])
  const showRuntime =
    workspaceView === 'overview' || workspaceView === 'agent-office'
  const [runAgent, setRunAgent] = useState(initialTaskAgent)
  const [directoryMode, setDirectoryMode] = useState('office')
  const [activeGroup, setActiveGroup] = useState('全部岗位')
  const [query, setQuery] = useState('')
  const [runtimeFilter, setRuntimeFilter] = useState('all')
  const [selectedId, setSelectedId] = useState('main')
  const [detailOpen, setDetailOpen] = useState(false)
  const [taskDraft, setTaskDraft] = useState(null)
  const [taskFilterRequest, setTaskFilterRequest] = useState(null)
  const [taskOpenRequest, setTaskOpenRequest] = useState(initialTaskOpenRequest)
  const [runOpenId, setRunOpenId] = useState(null)
  const [scenarioThreadOpenKey, setScenarioThreadOpenKey] = useState(null)
  const [knowledgePreview, setKnowledgePreview] = useState(null)
  const [runbookOpenId, setRunbookOpenId] = useState(initialRunbookOpenId)
  const [calendarOpenAutomationId, setCalendarOpenAutomationId] = useState(
    initialAutomationOpenId
  )
  const [copyNotice, setCopyNotice] = useState('')
  const [copiedCommand, setCopiedCommand] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [quickLauncherState, setQuickLauncherState] = useState({
    open: false,
    initialInput: '',
    autoSubmit: false,
    token: 0,
  })
  const [pendingEvaluation, setPendingEvaluation] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('pdt-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const toggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('pdt-sidebar-collapsed', String(next))
      } catch {
        // Ignore storage errors in private browsing.
      }
      return next
    })
  }, [])
  const [showSkills, setShowSkills] = useState(false)
  const detailPanelRef = useRef(null)
  const documentModalRef = useRef(null)
  const evaluationModalRef = useRef(null)
  const lastFocusRef = useRef(null)

  const rememberFocus = useCallback(() => {
    if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement
    ) {
      lastFocusRef.current = document.activeElement
    }
  }, [])

  const restoreFocus = useCallback(() => {
    const el = lastFocusRef.current
    lastFocusRef.current = null
    if (el && el.isConnected) {
      window.requestAnimationFrame(() => el.focus())
    }
  }, [])

  const openQuickLauncher = useCallback(
    (initialInput = '', options = {}) => {
      rememberFocus()
      setCommandPaletteOpen(false)
      setQuickLauncherState({
        open: true,
        initialInput,
        autoSubmit: Boolean(options.autoSubmit),
        token: Date.now(),
      })
    },
    [rememberFocus]
  )

  const closeQuickLauncher = useCallback(() => {
    setQuickLauncherState((state) => ({
      ...state,
      open: false,
      autoSubmit: false,
    }))
    restoreFocus()
  }, [restoreFocus])

  const navigateView = useCallback((nextView, options = {}) => {
    const target = WORKSPACE_VIEWS.has(nextView) ? nextView : 'overview'
    setWorkspaceView(target)
    setRunAgent(options.runAgent || null)
    const nextSettingsTab =
      target === 'health' && SETTINGS_TABS.has(options.settingsTab)
        ? options.settingsTab
        : target === 'health'
          ? 'health'
          : null
    if (nextSettingsTab) setSettingsTab(nextSettingsTab)
    if (target === 'market' && options.marketTab) {
      setMarketTab(options.marketTab)
    }
    setSidebarOpen(false)
    if (!options.keepDetail) {
      setDetailOpen(false)
    }
    if (typeof window !== 'undefined' && !options.skipHistory) {
      try {
        const url = new URL(window.location.href)
        if (options.runAgent) url.searchParams.set('agent', options.runAgent)
        else if (target === 'runs' || url.searchParams.get('view') === 'runs')
          url.searchParams.delete('agent')
        if (target === 'overview') {
          url.searchParams.delete('view')
        } else {
          url.searchParams.set('view', target)
        }
        if (nextSettingsTab && nextSettingsTab !== 'health') {
          url.searchParams.set('tab', nextSettingsTab)
        } else {
          url.searchParams.delete('tab')
        }
        const nextUrl = `${url.pathname}${url.search}${url.hash}`
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
        if (nextUrl !== currentUrl) {
          window.history.pushState({ view: target }, '', nextUrl)
        }
      } catch {
        // Ignore history errors in restricted contexts.
      }
    }
  }, [])

  const handleSettingsTabChange = useCallback((nextTab) => {
    const valid = SETTINGS_TABS.has(nextTab) ? nextTab : 'health'
    setSettingsTab(valid)
    if (typeof window === 'undefined') return
    try {
      const url = new URL(window.location.href)
      if (valid === 'health') url.searchParams.delete('tab')
      else url.searchParams.set('tab', valid)
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${url.search}${url.hash}`
      )
    } catch {
      // Ignore history errors in restricted contexts.
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const handlePopState = () => {
      setWorkspaceView(initialWorkspaceView())
      setSettingsTab(initialSettingsTab())
      setRunAgent(initialTaskAgent())
      const nextTask = initialTaskOpenRequest()
      if (nextTask) setTaskOpenRequest(nextTask)
      setSidebarOpen(false)
      setDetailOpen(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])
  const [documentState, setDocumentState] = useState({
    open: false,
    loading: false,
    content: '',
    error: '',
  })
  const [evaluation, setEvaluation] = useState({
    open: false,
    tool: 'codex',
    submitting: false,
    error: '',
    notice: null,
  })
  const [systemState, setSystemState] = useState({
    tone: 'idle',
    label: '系统状态待同步',
  })
  const [metricsPreset, setMetricsPreset] = useState('all')
  const [metricsCustomRange, setMetricsCustomRange] = useState({
    from: '',
    to: '',
  })
  const metricsRange = useMemo(
    () =>
      resolveMetricsRange({
        preset: metricsPreset,
        customFrom: metricsCustomRange.from,
        customTo: metricsCustomRange.to,
      }),
    [metricsCustomRange.from, metricsCustomRange.to, metricsPreset]
  )
  const metricsRangeError = metricsRange?.invalid
    ? '开始日期不能晚于结束日期'
    : ''
  const metricsRangeHint = metricsRange?.incomplete
    ? '请选择开始和结束日期'
    : ''
  const [overviewRange, setOverviewRange] = useState(null)
  useEffect(() => {
    if (metricsRange?.incomplete || metricsRange?.invalid) return
    setOverviewRange(
      metricsRange
        ? {
            from: metricsRange.from.toISOString(),
            to: metricsRange.to.toISOString(),
          }
        : null
    )
  }, [metricsRange])
  const {
    data: runtimeData,
    loading: runtimeLoading,
    error: runtimeError,
    refetch: refetchRuntimeStatuses,
  } = useQuery(AGENT_RUNTIME_STATUSES, {
    skip: !showRuntime,
    fetchPolicy: 'cache-and-network',
    nextFetchPolicy: 'cache-first',
    // 后端每 5s 同步本地 DSH/Codex/AGY 会话状态，前台同频轮询以实时点亮 Agent，
    // 窗口不可见时降频至 20s 避免空耗。
    pollInterval: isPageVisible ? 5_000 : 20_000,
    variables: { overviewRange },
  })
  const {
    data: actionCenterData,
    loading: actionCenterLoading,
    error: actionCenterError,
    refetch: refetchActionCenter,
  } = useQuery(ACTION_CENTER_OVERVIEW, {
    fetchPolicy: 'cache-and-network',
    nextFetchPolicy: 'cache-first',
    pollInterval: workspaceView === 'actions' ? 10_000 : 0,
  })
  const {
    data: evaluationToolsData,
    loading: evaluationToolsLoading,
    error: evaluationToolsError,
  } = useQuery(ROLE_EVALUATION_TOOLS, {
    skip: !evaluation.open,
    fetchPolicy: 'cache-first',
  })
  const [dispatchRoleEvaluation] = useMutation(DISPATCH_ROLE_EVALUATION)
  const { data: evaluationProbe } = useQuery(ROLE_EVALUATION_PROBE, {
    variables: { agentSlug: pendingEvaluation?.agentSlug },
    skip: !pendingEvaluation,
    fetchPolicy: 'network-only',
    pollInterval: 2_000,
  })
  const evaluationTools = useMemo(
    () => evaluationToolsData?.roleEvaluationTools || [],
    [evaluationToolsData]
  )

  const dockRuns = useMemo(
    () => actionCenterData?.taskRuns?.edges?.map((edge) => edge.node) || [],
    [actionCenterData?.taskRuns?.edges]
  )

  const liveRuns = useMemo(() => {
    return dockRuns.filter(
      (run) => run.status === 'RUNNING' || run.status === 'QUEUED'
    )
  }, [dockRuns])

  const engineHealthMap = useMemo(
    () => summarizeRunsByPlatform(dockRuns),
    [dockRuns]
  )

  const recentFailedRun = useMemo(
    () => dockRuns.find((run) => run.status === 'FAILED') || null,
    [dockRuns]
  )

  const [dismissedActionKeys, setDismissedActionKeys] = useState(() =>
    loadDismissedActionKeys()
  )

  const actionCenterModel = useMemo(
    () =>
      applyDismissedActions(
        buildActionCenterModel({
          tasks: actionCenterData?.tasks || [],
          automations: actionCenterData?.automations || [],
          taskRuns:
            actionCenterData?.taskRuns?.edges?.map((edge) => edge.node) || [],
          completedRuns:
            actionCenterData?.recentCompletedRuns?.edges?.map(
              (edge) => edge.node
            ) || [],
          runtimeHealth: actionCenterData?.runtimeHealth,
          skills: actionCenterData?.installedSkills || [],
          queryError: actionCenterError,
        }),
        dismissedActionKeys
      ),
    [actionCenterData, actionCenterError, dismissedActionKeys]
  )

  const actionCenterTotal = actionCenterModel.counts.total
  useEffect(() => {
    window.flockDesktop?.setBadgeCount?.(actionCenterTotal)
  }, [actionCenterTotal])

  const handleDismissActionItems = (targets) => {
    const keysToAdd = (targets || []).map(actionDismissKey).filter(Boolean)
    if (!keysToAdd.length) return
    setDismissedActionKeys((prev) => {
      const next = [...new Set([...prev, ...keysToAdd])]
      saveDismissedActionKeys(next)
      return next
    })
  }

  const handleRestoreActionItems = (targets) => {
    const removeSet = new Set(
      (targets || []).map(actionDismissKey).filter(Boolean)
    )
    if (!removeSet.size) return
    setDismissedActionKeys((prev) => {
      const next = prev.filter((k) => !removeSet.has(k))
      saveDismissedActionKeys(next)
      return next
    })
  }

  const handleClearDismissedActions = () => {
    setDismissedActionKeys([])
    saveDismissedActionKeys([])
  }

  useSubscription(AGENT_RUNTIME_CHANGED, {
    skip: !showRuntime,
    onData: () => void refetchRuntimeStatuses(),
  })
  useSubscription(AGENT_RUNTIME_CHANGED, {
    onData: () => void refetchActionCenter(),
  })

  const evaluationToolId = evaluation.tool || 'codex'
  const selectedEvaluationTool = evaluationTools.find(
    (tool) => tool.id === evaluationToolId
  )
  const canDispatchEvaluation =
    !evaluationToolsLoading &&
    !evaluationToolsError &&
    Boolean(selectedEvaluationTool?.available)

  // 默认工具不可用时自动落到第一个可用工具，避免按钮点了没反应。
  useEffect(() => {
    if (!evaluation.open || evaluationToolsLoading || !evaluationTools.length) {
      return
    }
    if (selectedEvaluationTool?.available) return
    const fallback = evaluationTools.find((tool) => tool.available)
    if (fallback) {
      setEvaluation((state) => ({ ...state, tool: fallback.id }))
    }
  }, [
    evaluation.open,
    evaluationTools,
    evaluationToolsLoading,
    selectedEvaluationTool,
  ])

  const openEvaluation = () => {
    setEvaluation((state) => ({
      ...state,
      open: true,
      tool: readEvaluationToolPreference(),
      submitting: false,
      error: '',
    }))
  }

  const closeEvaluation = () => {
    setEvaluation((state) => ({
      ...state,
      open: false,
      submitting: false,
      error: '',
    }))
  }

  const selectEvaluationTool = (toolId) => {
    setEvaluation((state) => ({ ...state, tool: toolId, error: '' }))
  }

  const submitEvaluation = async () => {
    if (evaluation.submitting) return
    setEvaluation((state) => ({ ...state, submitting: true, error: '' }))
    try {
      const { data } = await dispatchRoleEvaluation({
        variables: {
          input: { agentSlug: selected.slug, tool: evaluationToolId },
        },
      })
      const dispatch = data?.dispatchRoleEvaluation
      try {
        window.localStorage.setItem(
          EVALUATION_TOOL_STORAGE_KEY,
          evaluationToolId
        )
      } catch {
        // 隐私模式下写不了偏好，不影响派发结果
      }
      const toolName = selectedEvaluationTool?.name || evaluationToolId
      setEvaluation({
        open: false,
        tool: evaluationToolId,
        submitting: false,
        error: '',
        notice: {
          tone: 'success',
          text: `已派发到 ${toolName}（PID ${dispatch?.pid ?? '—'}），并已登记到任务看板；报告将写入 ${dispatch?.reportPath || 'docs/role-evaluations/'}，跑完进入待验收。`,
        },
      })
      // 盯 20 秒：进程起不来（缺凭据等）时直接把原因显示在面板里
      setPendingEvaluation({
        agentSlug: selected.slug,
        reportPath: dispatch?.reportPath,
        at: Date.now(),
      })
      await refetchRuntimeStatuses()
    } catch (error) {
      setEvaluation((state) => ({
        ...state,
        submitting: false,
        error: error.message,
      }))
    }
  }

  const activeTasksByAgent = useMemo(
    () => groupActiveTasksByAgent(runtimeData?.taskRuns?.edges),
    [runtimeData]
  )

  const runtimeStateFor = useCallback(
    (agent) =>
      getAgentRuntimeState({
        activeTasks: activeTasksByAgent.get(agent.slug) || [],
        loading: runtimeLoading && !runtimeData,
        error: runtimeError && !runtimeData,
      }),
    [activeTasksByAgent, runtimeData, runtimeError, runtimeLoading]
  )

  useEffect(() => {
    if (!showRuntime) return
    if (runtimeError && !runtimeData) {
      setSystemState({ tone: 'danger', label: '运行时不可用' })
      return
    }
    if (runtimeLoading && !runtimeData) {
      setSystemState({ tone: 'idle', label: '正在同步状态' })
      return
    }

    const activeTasks = [...activeTasksByAgent.values()].flat()
    if (activeTasks.some((task) => task.status === 'WAITING_CONFIRMATION')) {
      setSystemState({ tone: 'warning', label: '等待确认' })
    } else if (activeTasks.length > 0) {
      setSystemState({ tone: 'active', label: '任务运行中' })
    } else {
      setSystemState({ tone: 'idle', label: '系统空闲' })
    }
  }, [
    activeTasksByAgent,
    runtimeData,
    runtimeError,
    runtimeLoading,
    showRuntime,
  ])

  const filtered = useMemo(
    () =>
      filterAgentsByRuntime(
        agents.filter((agent) => {
          const inGroup =
            activeGroup === '全部岗位' || agent.group === activeGroup
          const text =
            `${agent.name} ${agent.en} ${agent.role} ${agent.skills.join(' ')}`.toLowerCase()
          return inGroup && text.includes(query.toLowerCase())
        }),
        runtimeFilter,
        runtimeStateFor
      ),
    [activeGroup, query, runtimeFilter, runtimeStateFor]
  )

  const selected = agents.find((agent) => agent.id === selectedId) || agents[0]
  const selectedRuntimeState = runtimeStateFor(selected)
  const selectedScene = sceneForAgent(selected.slug)
  const officeHero = useThemedSceneSrc('/illustrations/rafiki/team-work.svg')
  const detailScene = useThemedSceneSrc(selectedScene.src)
  const teamStats = agents.reduce(
    (stats, agent) => {
      const tone = runtimeStateFor(agent).tone
      if (tone === 'working') stats.working += 1
      if (tone === 'waiting') stats.waiting += 1
      if (tone === 'idle') stats.idle += 1
      return stats
    },
    { total: agents.length, working: 0, waiting: 0, idle: 0 }
  )

  const closeDetail = useCallback(() => {
    setDetailOpen(false)
    restoreFocus()
  }, [restoreFocus])

  const closeAgentDocument = useCallback(() => {
    setDocumentState((state) => ({ ...state, open: false }))
    if (detailOpen) {
      window.requestAnimationFrame(() => detailPanelRef.current?.focus())
    } else {
      restoreFocus()
    }
  }, [detailOpen, restoreFocus])

  const selectAgent = (agent) => {
    rememberFocus()
    setSelectedId(agent.id)
    setDetailOpen(true)
    setCopiedCommand(false)
    setCopyNotice('')
    setEvaluation((state) => ({
      ...state,
      open: false,
      submitting: false,
      error: '',
      notice: null,
    }))
  }

  const openAgentDocument = async () => {
    setDocumentState({ open: true, loading: true, content: '', error: '' })
    try {
      const documentPath = `../../../../agents/${agentPaths[selected.id]}/AGENTS.md`
      let content = agentDocuments[documentPath]
      if (!content) {
        const response = await fetch(
          `/agents/${agentPaths[selected.id]}/AGENTS.md`
        )
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const buffer = await response.arrayBuffer()
        content = new TextDecoder('utf-8').decode(buffer)
      }
      setDocumentState({ open: true, loading: false, content, error: '' })
    } catch (error) {
      setDocumentState({
        open: true,
        loading: false,
        content: '',
        error: `暂时无法读取岗位规则（${error.message}）。请确认应用运行在项目根目录。`,
      })
    }
  }

  useEffect(() => {
    if (detailPanelRef.current) {
      detailPanelRef.current.inert = !detailOpen
    }
    if (detailOpen) {
      window.requestAnimationFrame(() => detailPanelRef.current?.focus())
    }
  }, [detailOpen])

  useEffect(() => {
    if (documentState.open) {
      window.requestAnimationFrame(() => documentModalRef.current?.focus())
    }
  }, [documentState.open])

  useEffect(() => {
    if (evaluation.open) {
      window.requestAnimationFrame(() => evaluationModalRef.current?.focus())
    }
  }, [evaluation.open])

  useFocusTrap(
    detailPanelRef,
    detailOpen &&
      !documentState.open &&
      !evaluation.open &&
      !commandPaletteOpen &&
      !quickLauncherState.open
  )
  useFocusTrap(
    documentModalRef,
    documentState.open && !commandPaletteOpen && !quickLauncherState.open
  )
  useFocusTrap(
    evaluationModalRef,
    evaluation.open && !commandPaletteOpen && !quickLauncherState.open
  )

  const handleRefreshWorkspace = useCallback(async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      await Promise.allSettled([
        apolloClient.refetchQueries({ include: 'active' }),
        showRuntime ? refetchRuntimeStatuses() : Promise.resolve(),
        refetchActionCenter(),
      ])
    } finally {
      setRefreshing(false)
    }
  }, [
    apolloClient,
    refetchActionCenter,
    refetchRuntimeStatuses,
    refreshing,
    showRuntime,
  ])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const handleGlobalKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setQuickLauncherState((state) =>
          state.open ? { ...state, open: false, autoSubmit: false } : state
        )
        setCommandPaletteOpen((open) => {
          if (!open) rememberFocus()
          return !open
        })
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        if (quickLauncherState.open) {
          closeQuickLauncher()
        } else {
          openQuickLauncher()
        }
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        const target = event.target
        if (
          target &&
          typeof target.closest === 'function' &&
          target.closest('.cm-editor, textarea, [contenteditable="true"]')
        ) {
          return
        }
        event.preventDefault()
        toggleSidebarCollapse()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault()
        navigateView('health', { settingsTab: 'appearance' })
        return
      }
      if (event.key !== 'Escape') return
      if (quickLauncherState.open) {
        event.preventDefault()
        closeQuickLauncher()
      } else if (commandPaletteOpen) {
        event.preventDefault()
        setCommandPaletteOpen(false)
        restoreFocus()
      } else if (evaluation.open) {
        event.preventDefault()
        closeEvaluation()
        if (detailOpen) {
          window.requestAnimationFrame(() => detailPanelRef.current?.focus())
        }
      } else if (documentState.open) {
        event.preventDefault()
        closeAgentDocument()
      } else if (detailOpen) {
        event.preventDefault()
        closeDetail()
      } else if (sidebarOpen) {
        event.preventDefault()
        setSidebarOpen(false)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [
    closeAgentDocument,
    closeDetail,
    closeQuickLauncher,
    commandPaletteOpen,
    detailOpen,
    documentState.open,
    evaluation.open,
    navigateView,
    openQuickLauncher,
    quickLauncherState.open,
    rememberFocus,
    restoreFocus,
    sidebarOpen,
    toggleSidebarCollapse,
  ])

  // 派发后短轮询评估状态：启动失败直接给出原因，完成则提示可验收
  useEffect(() => {
    if (!pendingEvaluation || !evaluationProbe) return

    const rows = evaluationProbe.roleEvaluations || []
    const row = rows.find(
      (item) => item.reportPath === pendingEvaluation.reportPath
    )
    const expired =
      Date.now() - pendingEvaluation.at > EVALUATION_PROBE_TIMEOUT_MS

    if (row?.status === 'failed') {
      setEvaluation((state) => ({
        ...state,
        notice: {
          tone: 'error',
          text: `评估进程启动失败：${
            row.failureReason || '请到「评估记录」查看日志'
          }`,
        },
      }))
      // 报错可能比进程退出晚一瞬才写进日志：拿不到原因就继续盯到超时
      if (row.failureReason) setPendingEvaluation(null)
      else if (expired) setPendingEvaluation(null)
      return
    }

    if (row?.status === 'completed') {
      setEvaluation((state) => ({
        ...state,
        notice: {
          tone: 'success',
          text: `评估已完成，报告写入 ${row.reportPath}，可在任务看板验收。`,
        },
      }))
      setPendingEvaluation(null)
      return
    }

    if (expired) setPendingEvaluation(null)
  }, [evaluationProbe, pendingEvaluation])

  const startTaskForRole = () => {
    setTaskDraft({ agentSlug: selected.slug, token: Date.now() })
    navigateView('tasks')
  }

  const startQuickTask = () => {
    setTaskDraft({ agentSlug: 'main-agent', token: Date.now() })
    navigateView('tasks')
  }

  const copyInvokeCommand = async () => {
    const command = `$${selected.slug}`
    const copied = await copyText(command)
    setCopiedCommand(copied)
    setCopyNotice(
      copied ? `已复制调用指令 ${command}` : `复制失败，请手动输入 ${command}`
    )
    window.setTimeout(() => {
      setCopyNotice('')
      setCopiedCommand(false)
    }, 3200)
  }

  return (
    <div
      className={`app-shell view-${workspaceView} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
    >
      <Metadata title={WORKSPACE_VIEW_META[workspaceView].label} />
      <button
        type="button"
        className={`sidebar-backdrop ${sidebarOpen ? 'visible' : ''}`}
        aria-label="关闭导航"
        tabIndex={sidebarOpen ? 0 : -1}
        aria-hidden={!sidebarOpen}
        onClick={() => setSidebarOpen(false)}
      />
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand-lockup" title="Flock · 数字办公室">
          <img className="brand-mark" src="/flock.svg" alt="" />
          <div className="brand-copy">
            <strong>Flock</strong>
            <small>数字办公室</small>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="关闭导航"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <nav className="side-nav" aria-label="团队导航">
          <div className="nav-caption">工作区</div>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'today' ? 'active' : ''}`}
            aria-current={workspaceView === 'today' ? 'page' : undefined}
            title="今日简报"
            onClick={() => navigateView('today')}
          >
            <Sun size={16} aria-hidden="true" />
            <span className="nav-label">今日简报</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'overview' ? 'active' : ''}`}
            aria-current={workspaceView === 'overview' ? 'page' : undefined}
            title="团队总览"
            onClick={() => navigateView('overview')}
          >
            <LayoutGrid size={16} aria-hidden="true" />
            <span className="nav-label">团队总览</span>
            <span className="nav-count">{agents.length}</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'runbooks' ? 'active' : ''}`}
            aria-current={workspaceView === 'runbooks' ? 'page' : undefined}
            title="场景工作台"
            onClick={() => navigateView('runbooks')}
          >
            <Rocket size={16} aria-hidden="true" />
            <span className="nav-label">场景工作台</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'runs' || workspaceView === 'tasks' ? 'active' : ''}`}
            aria-current={
              workspaceView === 'runs' || workspaceView === 'tasks'
                ? 'page'
                : undefined
            }
            title="运行记录"
            onClick={() => navigateView('runs')}
          >
            <Activity size={16} aria-hidden="true" />
            <span className="nav-label">运行记录</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'actions' ? 'active' : ''}`}
            aria-current={workspaceView === 'actions' ? 'page' : undefined}
            title="待处理"
            onClick={() => navigateView('actions')}
          >
            <Inbox size={16} aria-hidden="true" />
            <span className="nav-label">待处理</span>
            {actionCenterModel.counts.total > 0 && (
              <span className="nav-count action-count">
                {actionCenterModel.counts.total}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'calendar' ? 'active' : ''}`}
            aria-current={workspaceView === 'calendar' ? 'page' : undefined}
            title="日程与待办"
            onClick={() => navigateView('calendar')}
          >
            <CalendarDays size={16} aria-hidden="true" />
            <span className="nav-label">日程与待办</span>
          </button>
          <button
            type="button"
            className={
              workspaceView === 'agent-office' ? 'nav-item active' : 'nav-item'
            }
            aria-current={workspaceView === 'agent-office' ? 'page' : undefined}
            title="Agent Office"
            onClick={() => navigateView('agent-office')}
          >
            <Box size={16} aria-hidden="true" />
            <span className="nav-label">Agent Office</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'report' ? 'active' : ''}`}
            aria-current={workspaceView === 'report' ? 'page' : undefined}
            title="工作总结"
            onClick={() => navigateView('report')}
          >
            <BarChart3 size={16} aria-hidden="true" />
            <span className="nav-label">工作总结</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'market' ? 'active' : ''}`}
            aria-current={workspaceView === 'market' ? 'page' : undefined}
            title="插件、Skill 与 MCP"
            onClick={() => navigateView('market')}
          >
            <Store size={16} aria-hidden="true" />
            <span className="nav-label">插件、Skill 与 MCP</span>
          </button>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'apps' ? 'active' : ''}`}
            aria-current={workspaceView === 'apps' ? 'page' : undefined}
            title="应用中心"
            onClick={() => navigateView('apps')}
          >
            <Globe size={16} aria-hidden="true" />
            <span className="nav-label">应用中心</span>
          </button>
          <div className="nav-caption separated">管理</div>
          <button
            type="button"
            className={`nav-item ${workspaceView === 'health' ? 'active' : ''}`}
            aria-current={workspaceView === 'health' ? 'page' : undefined}
            title="设置与健康"
            onClick={() => navigateView('health', { settingsTab: 'health' })}
          >
            <Settings size={16} aria-hidden="true" />
            <span className="nav-label">设置与健康</span>
          </button>
        </nav>
        <SidebarAgentDock
          runs={dockRuns}
          collapsed={sidebarCollapsed}
          onOpenRun={(runId) => {
            setRunOpenId(runId)
            navigateView('runs')
          }}
          onOpenRuns={() => navigateView('runs')}
        />
        <div className="sidebar-footer">
          <div className="profile">
            <button
              type="button"
              className="profile-trigger"
              title={`${displayName} · 点击修改头像与昵称`}
              aria-label={`${displayName}，点击前往修改头像与昵称`}
              onClick={() =>
                navigateView('health', { settingsTab: 'security' })
              }
            >
              <UserAvatar
                avatarId={userProfile.avatarId}
                name={displayName}
                size={30}
                className="avatar"
              />
              <span className="profile-copy">
                <strong>{displayName}</strong>
                <small>团队所有者</small>
              </span>
            </button>
            <button type="button" className="logout-button" onClick={logout}>
              退出
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <WorkspaceTopbar
          workspaceView={workspaceView}
          systemState={systemState}
          actionCount={actionCenterModel.counts.total}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSidebar={() => setSidebarOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={toggleSidebarCollapse}
          onOpenCommandPalette={() => {
            rememberFocus()
            setCommandPaletteOpen(true)
          }}
          onOpenQuickLauncher={() => openQuickLauncher()}
          onNavigate={navigateView}
          onRefresh={handleRefreshWorkspace}
          refreshing={refreshing}
          onOpenSettings={() =>
            navigateView('health', { settingsTab: 'appearance' })
          }
          liveRuns={liveRuns}
          onOpenLiveRun={(runId) => {
            setRunOpenId(runId)
            navigateView('runs')
          }}
        />

        {workspaceView === 'overview' ? (
          <>
            <section className="directory-section">
              <div className="office-overview">
                <div className="office-overview-copy">
                  <div className="office-emblem" aria-hidden="true">
                    <Building2 size={20} />
                  </div>
                  <div>
                    <div className="section-kicker">团队实时状态</div>
                    <h1>数字办公室</h1>
                    <p>按部门查看每位数字员工的职位与当前工作状态。</p>
                  </div>
                </div>
                <figure className="office-hero-art">
                  <img
                    className={officeHero.pending ? 'is-pending' : undefined}
                    src={officeHero.src}
                    alt="团队协作"
                    width={168}
                    height={120}
                  />
                  <figcaption>
                    <a
                      href={RAFIKI_CREDIT.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {RAFIKI_CREDIT.label}
                    </a>
                  </figcaption>
                </figure>
                <OfficeStatGrid
                  stats={teamStats}
                  active={runtimeFilter}
                  onSelect={(key) =>
                    setRuntimeFilter((current) =>
                      current === key ? 'all' : key
                    )
                  }
                />
              </div>
              <TaskPulse
                onOpenTasks={(filter) => {
                  setTaskFilterRequest(
                    filter ? { ...filter, token: Date.now() } : null
                  )
                  navigateView('tasks')
                }}
              />
              <div className="section-heading">
                <div>
                  <div className="section-kicker">数字员工</div>
                  <h2>
                    员工与岗位 <span>{filtered.length}</span>
                  </h2>
                </div>
                <div className="directory-tools">
                  <label className="search-box">
                    <Search size={16} aria-hidden="true" />
                    <input
                      value={query}
                      aria-label="搜索角色或 Skill"
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="搜索角色或 Skill"
                    />
                    {query && (
                      <button
                        type="button"
                        className="search-clear"
                        aria-label="清空搜索"
                        onClick={() => setQuery('')}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </label>
                  <div
                    className="directory-view-switch"
                    role="group"
                    aria-label="员工视图"
                  >
                    <button
                      type="button"
                      aria-pressed={directoryMode === 'office'}
                      className={directoryMode === 'office' ? 'active' : ''}
                      onClick={() => setDirectoryMode('office')}
                    >
                      <Building2 size={14} aria-hidden="true" /> 办公室
                    </button>
                    <button
                      type="button"
                      aria-pressed={directoryMode === 'list'}
                      className={directoryMode === 'list' ? 'active' : ''}
                      onClick={() => setDirectoryMode('list')}
                    >
                      <List size={14} aria-hidden="true" /> 列表
                    </button>
                    <button
                      type="button"
                      aria-pressed={directoryMode === 'metrics'}
                      className={directoryMode === 'metrics' ? 'active' : ''}
                      onClick={() => setDirectoryMode('metrics')}
                    >
                      <BarChart3 size={14} aria-hidden="true" /> 数据总览
                    </button>
                  </div>
                  {directoryMode === 'list' && (
                    <button
                      type="button"
                      aria-pressed={showSkills}
                      className={`view-toggle ${showSkills ? 'selected' : ''}`}
                      onClick={() => setShowSkills(!showSkills)}
                    >
                      <FileText size={15} aria-hidden="true" />{' '}
                      {showSkills ? '收起 Skill' : '显示 Skill'}
                    </button>
                  )}
                </div>
              </div>
              {runtimeFilter !== 'all' && (
                <div className="directory-filter-hint" role="status">
                  <span>
                    已筛选：<b>{RUNTIME_FILTER_LABELS[runtimeFilter]}</b> ·{' '}
                    {filtered.length} 人
                  </span>
                  <button type="button" onClick={() => setRuntimeFilter('all')}>
                    清除筛选
                  </button>
                </div>
              )}
              <div className="filter-row" role="group" aria-label="按部门筛选">
                {groups.map((group) => (
                  <button
                    type="button"
                    key={group}
                    aria-pressed={activeGroup === group}
                    className={
                      activeGroup === group ? 'filter active' : 'filter'
                    }
                    onClick={() => setActiveGroup(group)}
                  >
                    {group}
                    {group === '全部岗位' && <span>{agents.length}</span>}
                  </button>
                ))}
              </div>
              {filtered.length > 0 && directoryMode === 'office' && (
                <AgentOfficeView
                  agents={filtered}
                  groups={agentManifest.groups}
                  runtimeStateFor={runtimeStateFor}
                  selectedId={selectedId}
                  onSelectAgent={selectAgent}
                />
              )}
              {filtered.length > 0 && directoryMode === 'list' && (
                <div className="agent-grid">
                  {filtered.map((agent) => {
                    const runtimeState = runtimeStateFor(agent)
                    return (
                      <div
                        className={`agent-card ${selectedId === agent.id ? 'selected' : ''}`}
                        key={agent.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${agent.name}，${agent.group}，${runtimeState.label}`}
                        onClick={() => selectAgent(agent)}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') return
                          event.preventDefault()
                          selectAgent(agent)
                        }}
                      >
                        <div className="card-top">
                          <div
                            className="agent-icon"
                            aria-hidden="true"
                            style={roleBadgeStyle(agent.color)}
                          >
                            <AgentRoleIcon
                              slug={agent.slug}
                              size={18}
                              strokeWidth={1.75}
                            />
                          </div>
                          <span className="agent-open" aria-hidden="true">
                            <ChevronRight size={15} />
                          </span>
                        </div>
                        <div className="agent-card-content">
                          <div className="agent-card-heading">
                            <h3>{agent.name}</h3>
                            <span className="agent-group">{agent.group}</span>
                          </div>
                          <p className="agent-role">{agent.role}</p>
                          <p className="agent-en">{agent.en}</p>
                        </div>
                        {showSkills && (
                          <div className="skill-list">
                            {agent.skills.map((skill) => (
                              <span key={skill}>{skill}</span>
                            ))}
                          </div>
                        )}
                        <div className="card-footer">
                          <span
                            className={`agent-runtime-state ${runtimeState.tone}`}
                            title={
                              runtimeState.task?.title || runtimeState.label
                            }
                          >
                            <i className="mini-pulse" aria-hidden="true" />{' '}
                            {runtimeState.label}
                          </span>
                          <span>{formatJoinedAt(agent.joinedAt)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              {filtered.length > 0 && directoryMode === 'metrics' && (
                <AgentMetricsOverview
                  agents={filtered}
                  totalAgents={agents.length}
                  overview={runtimeData?.teamRuntimeOverview}
                  runtimeStateFor={runtimeStateFor}
                  loading={runtimeLoading}
                  error={runtimeError}
                  onSelectAgent={selectAgent}
                  rangePreset={metricsPreset}
                  customRange={metricsCustomRange}
                  rangeError={metricsRangeError}
                  rangeHint={metricsRangeHint}
                  onRangeChange={({ preset, customRange }) => {
                    setMetricsPreset(preset)
                    setMetricsCustomRange(customRange)
                  }}
                />
              )}
              {filtered.length === 0 && (
                <div className="empty-state" role="status">
                  <Search size={24} aria-hidden="true" />
                  <h3>没有匹配的角色</h3>
                  <p>换个关键词，或清除当前筛选条件。</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      setActiveGroup('全部岗位')
                      setRuntimeFilter('all')
                    }}
                  >
                    清除筛选
                  </button>
                </div>
              )}
            </section>
          </>
        ) : workspaceView === 'today' ? (
          <TodayBriefing
            displayName={displayName}
            actionCenterModel={actionCenterModel}
            automations={actionCenterData?.automations || []}
            onOpenSidebar={() => setSidebarOpen(true)}
            onNavigate={navigateView}
            onOpenRun={(runId) => {
              setRunOpenId(runId)
              navigateView('runs')
            }}
            onOpenThread={(threadKey) => {
              setScenarioThreadOpenKey(threadKey)
              navigateView('runbooks')
            }}
            onOpenTask={(taskId, section) => {
              setTaskOpenRequest({ taskId, section: section || 'runs' })
              navigateView('tasks')
            }}
            onRefreshGlobal={() => {
              void refetchActionCenter()
            }}
          />
        ) : workspaceView === 'agent-office' ? (
          <AgentOffice
            agents={agents}
            runtimeStateFor={runtimeStateFor}
            selectedId={detailOpen ? selectedId : null}
            onSelect={selectAgent}
            error={Boolean(runtimeError)}
            onRetry={refetchRuntimeStatuses}
          />
        ) : workspaceView === 'actions' ? (
          <ActionCenter
            model={actionCenterModel}
            loading={actionCenterLoading}
            projects={actionCenterData?.workspaceProjects || []}
            digests={actionCenterData?.scenarioScheduledDigests || []}
            onOpenThread={(threadKey) => {
              setScenarioThreadOpenKey(threadKey)
              navigateView('runbooks')
            }}
            onOpenRun={(runId) => {
              setRunOpenId(runId)
              navigateView('runs')
            }}
            onNavigate={(view, request) => {
              if (request?.runbookId) {
                setRunbookOpenId(request.runbookId)
              } else if (request?.automationId) {
                setCalendarOpenAutomationId(request.automationId)
              } else if (request?.marketTab) {
                setMarketTab(request.marketTab)
              } else {
                setTaskOpenRequest(request || null)
              }
              navigateView(
                view,
                request?.marketTab
                  ? { marketTab: request.marketTab }
                  : undefined
              )
            }}
            onRefresh={() => refetchActionCenter()}
            onOpenSidebar={() => setSidebarOpen(true)}
            onDismissItems={handleDismissActionItems}
            onRestoreItems={handleRestoreActionItems}
            onClearDismissed={handleClearDismissedActions}
          />
        ) : workspaceView === 'tasks' ? (
          <>
            <div className="workspace-subview-bar">
              <Segmented
                aria-label="运行记录视图切换"
                value="tasks"
                onChange={(value) => navigateView(String(value))}
                options={[
                  { label: '执行线程', value: 'runs' },
                  { label: '任务与归档', value: 'tasks' },
                ]}
              />
            </div>
            <TaskBoard
              onOpenSidebar={() => setSidebarOpen(true)}
              initialAgentFilter={initialTaskAgent()}
              createRequest={taskDraft}
              onCreateRequestHandled={() => setTaskDraft(null)}
              openRequest={taskOpenRequest}
              onOpenRequestHandled={() => {
                setTaskOpenRequest(null)
                if (typeof window === 'undefined') return
                try {
                  const url = new URL(window.location.href)
                  if (
                    url.searchParams.has('taskId') ||
                    url.searchParams.has('section')
                  ) {
                    url.searchParams.delete('taskId')
                    url.searchParams.delete('section')
                    window.history.replaceState(
                      window.history.state,
                      '',
                      `${url.pathname}${url.search}${url.hash}`
                    )
                  }
                } catch {
                  // Ignore history errors in restricted contexts.
                }
              }}
              filterRequest={taskFilterRequest}
              onFilterRequestHandled={() => setTaskFilterRequest(null)}
              onTaskChanged={() => void refetchActionCenter()}
            />
          </>
        ) : workspaceView === 'calendar' ? (
          <CalendarWorkspace
            agents={agents}
            onOpenSidebar={() => setSidebarOpen(true)}
            openAutomationId={calendarOpenAutomationId}
            onOpenAutomationHandled={() => {
              setCalendarOpenAutomationId(null)
              if (typeof window === 'undefined') return
              try {
                const url = new URL(window.location.href)
                if (url.searchParams.has('automationId')) {
                  url.searchParams.delete('automationId')
                  window.history.replaceState(
                    window.history.state,
                    '',
                    `${url.pathname}${url.search}${url.hash}`
                  )
                }
              } catch {
                // Ignore history errors in restricted contexts.
              }
            }}
            onOpenTask={(taskId) => {
              setTaskOpenRequest({ taskId, section: 'runs' })
              navigateView('tasks')
            }}
            onOpenThread={(threadKey) => {
              setScenarioThreadOpenKey(threadKey)
              navigateView('runbooks')
            }}
            onOpenRun={(runId) => {
              setRunOpenId(runId)
              navigateView('runs')
            }}
          />
        ) : workspaceView === 'runbooks' ? (
          <ScenarioWorkspace
            agents={agents}
            engineHealthMap={engineHealthMap}
            onOpenSidebar={() => setSidebarOpen(true)}
            onOpenOpsPresets={() =>
              navigateView('health', { settingsTab: 'ops-presets' })
            }
            openRunbookId={runbookOpenId}
            openThreadKey={scenarioThreadOpenKey}
            onOpenThreadHandled={() => setScenarioThreadOpenKey(null)}
            onOpenRunbookHandled={() => {
              setRunbookOpenId(null)
              if (typeof window === 'undefined') return
              try {
                const url = new URL(window.location.href)
                if (url.searchParams.has('runbookId')) {
                  url.searchParams.delete('runbookId')
                  window.history.replaceState(
                    window.history.state,
                    '',
                    `${url.pathname}${url.search}${url.hash}`
                  )
                }
              } catch {
                // Ignore history errors in restricted contexts.
              }
            }}
            onOpenTask={(taskId) => {
              setTaskOpenRequest({ taskId, section: 'runs' })
              navigateView('tasks')
            }}
          />
        ) : workspaceView === 'market' ? (
          <SkillMarket
            activeTab={marketTab}
            onTabChange={setMarketTab}
            onOpenSidebar={() => setSidebarOpen(true)}
          />
        ) : workspaceView === 'apps' ? (
          <RemoteApps onOpenSidebar={() => setSidebarOpen(true)} />
        ) : workspaceView === 'health' ? (
          <CapabilityHealthCenter
            onOpenSidebar={() => setSidebarOpen(true)}
            initialTab={settingsTab}
            onTabChange={handleSettingsTabChange}
          />
        ) : workspaceView === 'report' ? (
          <WeeklyReport onOpenSidebar={() => setSidebarOpen(true)} />
        ) : (
          <>
            <div className="workspace-subview-bar">
              <Segmented
                aria-label="运行记录视图切换"
                value="runs"
                onChange={(value) => navigateView(String(value))}
                options={[
                  { label: '执行线程', value: 'runs' },
                  { label: '任务与归档', value: 'tasks' },
                ]}
              />
            </div>
            {runAgent && (
              <button
                type="button"
                className="detail-action-chip"
                onClick={() => navigateView('runs')}
              >
                {agents.find((agent) => agent.slug === runAgent)?.name ||
                  runAgent}{' '}
                · 清除岗位筛选 <X size={14} aria-hidden="true" />
              </button>
            )}
            <TaskRuntimeCell
              key={runAgent}
              onSystemState={setSystemState}
              onOpenSidebar={() => setSidebarOpen(true)}
              initialAgentFilter={runAgent}
              openRunId={runOpenId}
              onOpenRunHandled={() => setRunOpenId(null)}
            />
          </>
        )}
      </main>

      {detailOpen && (
        <div
          className="detail-backdrop"
          role="presentation"
          onClick={closeDetail}
        />
      )}
      <aside
        ref={detailPanelRef}
        className={`detail-panel ${detailOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${selected.name}岗位详情`}
        aria-hidden={!detailOpen}
        tabIndex={-1}
      >
        <div className="detail-head">
          <span>岗位档案</span>
          <button type="button" onClick={closeDetail} aria-label="关闭岗位详情">
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <div className="detail-hero">
          <figure className="detail-scene">
            <img
              className={detailScene.pending ? 'is-pending' : undefined}
              src={detailScene.src}
              alt={selectedScene.title}
              width={320}
              height={160}
            />
            <figcaption>
              <a
                href={RAFIKI_CREDIT.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {RAFIKI_CREDIT.label}
              </a>
            </figcaption>
          </figure>
          <div
            className="detail-icon"
            aria-hidden="true"
            style={roleBadgeStyle(selected.color)}
          >
            <AgentRoleIcon slug={selected.slug} size={20} strokeWidth={1.75} />
          </div>
          <span
            className={`detail-online ${selectedRuntimeState.tone}`}
            title={selectedRuntimeState.task?.title || undefined}
            aria-live="polite"
          >
            <i aria-hidden="true" /> {selectedRuntimeState.label}
          </span>
        </div>
        <h2>{selected.name}</h2>
        <p className="detail-en">{selected.en}</p>
        <div className="detail-actions-panel">
          <button
            type="button"
            className="open-agent primary-cta"
            onClick={startTaskForRole}
          >
            <span>用该角色发起任务</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <div className="detail-secondary-actions">
            {workspaceView === 'agent-office' && (
              <button
                type="button"
                className="detail-action-chip"
                onClick={() =>
                  navigateView('runs', { runAgent: selected.slug })
                }
              >
                <Activity size={14} aria-hidden="true" /> 运行记录
              </button>
            )}
            <button
              type="button"
              className="detail-action-chip"
              onClick={openAgentDocument}
            >
              <FileText size={14} aria-hidden="true" />
              <span>查看规则</span>
            </button>
            <button
              type="button"
              className="detail-action-chip"
              onClick={openEvaluation}
              disabled={evaluation.submitting}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{evaluation.submitting ? '派发中…' : '评估更新'}</span>
            </button>
            <button
              type="button"
              className={`detail-action-chip ${copiedCommand ? 'is-copied' : ''}`}
              onClick={copyInvokeCommand}
            >
              {copiedCommand ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copiedCommand ? '已复制' : '复制指令'}</span>
            </button>
          </div>
        </div>
        {copyNotice && (
          <p className="detail-dispatch" role="status" aria-live="polite">
            {copyNotice}
          </p>
        )}
        {evaluation.notice && (
          <p
            className={`detail-dispatch ${evaluation.notice.tone || ''}`}
            role="status"
            aria-live="polite"
          >
            {evaluation.notice.text}
          </p>
        )}
        <div className="detail-rule" />
        <div className="detail-block">
          <span className="detail-label">入职时间</span>
          <p>{formatJoinedAt(selected.joinedAt)}</p>
        </div>
        <div className="detail-block">
          <span className="detail-label">岗位使命</span>
          <p>{selected.role}</p>
        </div>
        <AgentCurrentTasks
          tasks={selectedRuntimeState.tasks}
          formatStage={formatTaskStage}
        />
        <div className="detail-block">
          <span className="detail-label">触发条件</span>
          <div className="trigger-box">{selected.trigger}</div>
        </div>
        <div className="detail-block">
          <div className="detail-label-row">
            <span className="detail-label">已连接 Skill</span>
            <span className="skill-total">{selected.skills.length} 项</span>
          </div>
          <div className="detail-skills">
            {selected.skills.map((skill) => (
              <span key={skill}>
                <b aria-hidden="true">•</b>
                {skill}
              </span>
            ))}
          </div>
        </div>
        <RoleEvaluationHistory agentSlug={selected.slug} />
        <div className="detail-note">
          <span aria-hidden="true">i</span> 所有岗位遵循团队公共边界与确认机制。
        </div>
      </aside>
      {documentState.open && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeAgentDocument()
          }
        >
          <section
            ref={documentModalRef}
            className="agent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="agent-document-title"
            tabIndex={-1}
          >
            <header className="modal-header">
              <div>
                <span className="modal-kicker">岗位规则</span>
                <h2 id="agent-document-title">{selected.name}</h2>
                <p>{selected.en}</p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={closeAgentDocument}
                aria-label="关闭岗位规则"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </header>
            <div className="modal-body">
              {documentState.loading ? (
                <div className="modal-loading" role="status" aria-busy="true">
                  <span className="pulse" aria-hidden="true" />{' '}
                  正在读取岗位规则…
                </div>
              ) : documentState.error ? (
                <div className="modal-error" role="alert">
                  {documentState.error}
                </div>
              ) : (
                <MarkdownDocument content={documentState.content} />
              )}
            </div>
          </section>
        </div>
      )}
      {evaluation.open && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && closeEvaluation()
          }
        >
          <section
            ref={evaluationModalRef}
            className="dispatch-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-evaluation-title"
            tabIndex={-1}
          >
            <header className="modal-header">
              <div>
                <span className="modal-kicker">能力评估</span>
                <h2 id="role-evaluation-title">岗位评估更新</h2>
                <p>
                  {selected.name} · {selected.en}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={closeEvaluation}
                aria-label="关闭评估弹窗"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </header>
            <div className="modal-body dispatch-body">
              <p className="dispatch-lead">
                将调用「岗位发展与能力评估」对「{selected.name}
                」做一次只读评估，报告写入 <code>docs/role-evaluations/</code>
                。不会修改岗位规则、不安装 Skill、不提交代码。
              </p>
              <div className="dispatch-tools">
                <span className="detail-label">执行工具</span>
                {evaluationToolsLoading ? (
                  <div
                    className="dispatch-loading"
                    role="status"
                    aria-busy="true"
                  >
                    <span className="pulse" aria-hidden="true" />{' '}
                    正在探测本机工具…
                  </div>
                ) : evaluationToolsError ? (
                  <div className="dispatch-error" role="alert">
                    无法探测执行工具（{evaluationToolsError.message}）
                  </div>
                ) : (
                  evaluationTools.map((tool) => (
                    <label
                      key={tool.id}
                      htmlFor={`role-eval-tool-${tool.id}`}
                      className={`dispatch-tool ${tool.available ? '' : 'unavailable'}`}
                    >
                      <input
                        id={`role-eval-tool-${tool.id}`}
                        type="radio"
                        name="role-evaluation-tool"
                        value={tool.id}
                        aria-label={tool.name}
                        checked={evaluationToolId === tool.id}
                        disabled={!tool.available}
                        onChange={() => selectEvaluationTool(tool.id)}
                      />
                      <span>
                        <strong>{tool.name}</strong>
                        <em>
                          {tool.available
                            ? tool.version || '已就绪'
                            : tool.reason}
                        </em>
                      </span>
                    </label>
                  ))
                )}
              </div>
              {evaluationToolId === 'deepseek-harness' && (
                <p className="dispatch-hint">
                  DeepSeek Harness 走 headless 配置，需要启动环境或{' '}
                  <code>.env</code> 里存在 API Key。
                </p>
              )}
              {evaluationToolId === 'antigravity' && (
                <p className="dispatch-hint">
                  Antigravity 使用本机 <code>agy</code> CLI
                  沙箱模式运行，需先在本机完成 Antigravity 登录认证。
                </p>
              )}
              {evaluation.error && (
                <div className="dispatch-error" role="alert">
                  {evaluation.error}
                </div>
              )}
            </div>
            <footer className="dispatch-actions">
              <button
                type="button"
                className="dispatch-cancel"
                onClick={closeEvaluation}
              >
                取消
              </button>
              <button
                type="button"
                className="dispatch-submit"
                onClick={submitEvaluation}
                disabled={!canDispatchEvaluation || evaluation.submitting}
                aria-busy={evaluation.submitting}
              >
                {evaluation.submitting ? '正在派发…' : '开始评估'}
              </button>
            </footer>
          </section>
        </div>
      )}
      <CommandPalette
        open={commandPaletteOpen}
        agents={agents}
        workspaceView={workspaceView}
        theme={theme}
        onClose={() => {
          setCommandPaletteOpen(false)
          restoreFocus()
        }}
        onNavigate={(view, options) => navigateView(view, options)}
        recentFailedRun={recentFailedRun}
        onOpenAppearance={() =>
          navigateView('health', { settingsTab: 'appearance' })
        }
        onTriggerAction={(action) => {
          if (action.kind === 'open-actions') {
            navigateView('actions')
            return
          }
          openQuickLauncher(`${action.alias} `)
        }}
        onRunQuickCommand={(rawInput, opts) =>
          openQuickLauncher(rawInput, opts)
        }
        onSelectAgent={(agent) => {
          navigateView('overview', { keepDetail: true })
          selectAgent(agent)
        }}
        onToggleTheme={toggleTheme}
        onCreateTask={startQuickTask}
        onOpenSearchRun={(runId) => {
          if (
            typeof runId === 'string' &&
            /^(?:codex|dsh|agy)-session:/.test(runId)
          ) {
            setScenarioThreadOpenKey(`run:${runId}`)
            navigateView('runbooks')
            return
          }
          setRunOpenId(runId)
          navigateView('runs')
        }}
        onOpenSearchThread={(threadKey) => {
          setScenarioThreadOpenKey(threadKey)
          navigateView('runbooks')
        }}
        onOpenSearchArtifact={(taskId) => {
          setTaskOpenRequest({ taskId, section: 'artifacts' })
          navigateView('tasks')
        }}
        onOpenSearchKnowledge={(hit) => setKnowledgePreview(hit)}
      />
      <Modal
        open={Boolean(knowledgePreview)}
        title={knowledgePreview?.title || '知识库详情'}
        footer={null}
        width={680}
        onCancel={() => setKnowledgePreview(null)}
        destroyOnHidden
      >
        {knowledgePreview && (
          <div className="task-detail-preview-body">
            <div className="task-detail-preview-path">
              <code>{knowledgePreview.path}</code>
            </div>
            <MarkdownDocument content={knowledgePreview.content || ''} />
          </div>
        )}
      </Modal>
      {quickLauncherState.open && (
        <div
          className="modal-backdrop quick-launcher-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeQuickLauncher()
          }}
        >
          <QuickLauncher
            embedded
            initialInput={quickLauncherState.initialInput}
            autoSubmit={quickLauncherState.autoSubmit}
            requestToken={quickLauncherState.token}
            onClose={closeQuickLauncher}
            onNavigateMain={(target) => {
              if (target?.taskId) {
                setTaskOpenRequest({
                  taskId: target.taskId,
                  section: target.section || 'brief',
                })
              }
              navigateView(target?.view || 'overview')
            }}
          />
        </div>
      )}
    </div>
  )
}

function App() {
  const mode = surfaceMode()
  if (mode === 'launcher') {
    return (
      <>
        <Metadata title="快速命令条" />
        <QuickLauncher />
      </>
    )
  }
  if (mode === 'tray') {
    return (
      <>
        <Metadata title="菜单栏面板" />
        <TrayPopover />
      </>
    )
  }
  return <WorkspaceApp />
}

export default App
