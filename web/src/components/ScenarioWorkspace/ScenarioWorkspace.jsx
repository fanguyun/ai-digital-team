import { useEffect, useMemo, useRef, useState } from 'react'

import {
  Alert,
  Button,
  Drawer,
  Flex,
  Input,
  Modal,
  Popconfirm,
  Popover,
  Select,
  Tag,
  Tooltip,
  message,
} from 'antd'
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Bot,
  Briefcase,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  CornerDownLeft,
  ExternalLink,
  FileText,
  FolderGit2,
  PanelRight,
  Pin,
  Quote,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import ConversationWorkbench, {
  loadWorkbenchWidth,
} from 'src/components/ConversationWorkbench/ConversationWorkbench'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import RunbookCenter from 'src/components/RunbookCenter/RunbookCenter'
import SaveKnowledgeModal from 'src/components/SaveKnowledgeModal/SaveKnowledgeModal'
import InlineRunTrace from 'src/components/ThreadConversation/InlineRunTrace'
import ThreadConversationView from 'src/components/ThreadConversation/ThreadConversationView'

import {
  clearComposerDraft,
  loadComposerDraft,
  saveComposerDraft,
} from './composerDrafts'
import {
  COMPOSER_SKILLS_QUERY,
  composePromptWithContext,
} from './promptContext'
import ScenarioComposer from './ScenarioComposer'
import ScenarioEditorDrawer from './ScenarioEditorDrawer'
import {
  formatSyncSourceLabel,
  parseAssistantReply,
  shouldClampMarkdown,
} from './scenarioMessageFormat'
import ScenarioThreadSidebar from './ScenarioThreadSidebar'
import {
  clearPinnedMessages,
  filterThreadMessageIds,
  findPrecedingUserPrompt,
  loadPinnedMessages,
  togglePinnedMessage,
} from './threadMessageTools'
import {
  loadThreadPrefs,
  removeThreadPref,
  renameThread,
  saveThreadPrefs,
  togglePinThread,
} from './threadPrefs'
import {
  collectReplyThreads,
  computeUnreadThreadKeys,
  loadSeenReplies,
  markThreadReplySeen,
  reconcileSeenReplies,
  saveSeenReplies,
} from './threadUnread'

const SCENARIO_SIDEBAR_WIDTH_KEY = 'flock.scenarioSidebar.width'
const SCENARIO_SIDEBAR_DEFAULT_WIDTH = 288
const SCENARIO_SIDEBAR_MIN_WIDTH = 220
const SCENARIO_SIDEBAR_MAX_WIDTH = 420

const loadScenarioSidebarWidth = (
  fallback = SCENARIO_SIDEBAR_DEFAULT_WIDTH
) => {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = Number(window.localStorage.getItem(SCENARIO_SIDEBAR_WIDTH_KEY))
    if (
      Number.isFinite(raw) &&
      raw >= SCENARIO_SIDEBAR_MIN_WIDTH &&
      raw <= SCENARIO_SIDEBAR_MAX_WIDTH
    ) {
      return raw
    }
  } catch {
    // ignore storage errors
  }
  return fallback
}

const parseProjectIdFromThreadKey = (threadKey) => {
  const key = String(threadKey || '')
  if (!key.startsWith('project:')) return undefined
  const rest = key.slice('project:'.length)
  const colonIdx = rest.startsWith('local:')
    ? rest.indexOf(':', 'local:'.length)
    : rest.indexOf(':')
  return (colonIdx === -1 ? rest : rest.slice(0, colonIdx)) || undefined
}

const pickLatestRun = (runs) => {
  if (!Array.isArray(runs) || runs.length === 0) return null
  return [...runs].sort((a, b) => {
    const aTime = new Date(a?.startedAt || a?.updatedAt || 0).getTime()
    const bTime = new Date(b?.startedAt || b?.updatedAt || 0).getTime()
    return bTime - aTime
  })[0]
}

export const SCENARIO_WORKSPACE_QUERY = gql`
  query ScenarioWorkspaceData {
    scenarioWorkspace {
      scenarios {
        id
        key
        name
        description
        greeting
        placeholder
        icon
        kind
        agentSlug
        defaultTool
        defaultProjectId
        workflowTemplateKey
        systemPrompt
        quickActions {
          id
          label
          prompt
          kind
        }
        templateConfig {
          guardrailMode
          confirmNotice
          parameters {
            key
            label
            type
            placeholder
            defaultValue
            options
            required
          }
          agentChain {
            agentSlug
            name
            goal
          }
          schedule {
            enabled
            frequency
            hour
            minute
            weekday
            intervalHours
            prompt
            lastRunAt
            lastRunKey
          }
        }
        readOnly
        builtin
        sortOrder
        lastMessagePreview
        lastActivityAt
        lastReplyAt
        activeTaskCount
        runningTaskCount
        createdAt
        updatedAt
      }
      projectThreads {
        projectId
        projectKey
        projectName
        rootPath
        defaultBranch
        gitValid
        platforms
        nativePositions
        threadKey
        lastMessagePreview
        lastActivityAt
        activeTaskCount
        threads {
          threadKey
          title
          projectId
          source
          platform
          runId
          taskId
          status
          lastMessagePreview
          lastActivityAt
          lastReplyAt
          activeTaskCount
          runningTaskCount
          messageCount
          nativeOrder
        }
      }
      standaloneThreads {
        threadKey
        title
        projectId
        source
        platform
        runId
        taskId
        status
        lastMessagePreview
        lastActivityAt
        lastReplyAt
        activeTaskCount
        runningTaskCount
        messageCount
        nativeOrder
      }
    }
    workspaceProjects {
      id
      key
      name
      defaultBranch
      gitValid
    }
    workflowTemplates {
      key
      name
      enabled
    }
  }
`

export const SCENARIO_THREAD_QUERY = gql`
  query ScenarioThreadData($threadKey: String!, $limit: Int) {
    scenarioThread(threadKey: $threadKey, limit: $limit) {
      threadKey
      title
      subtitle
      greeting
      placeholder
      projectId
      projectName
      scenario {
        id
        key
        name
        description
        greeting
        placeholder
        icon
        kind
        agentSlug
        defaultTool
        defaultProjectId
        workflowTemplateKey
        systemPrompt
        quickActions {
          id
          label
          prompt
          kind
        }
        templateConfig {
          guardrailMode
          confirmNotice
          parameters {
            key
            label
            type
            placeholder
            defaultValue
            options
            required
          }
          agentChain {
            agentSlug
            name
            goal
          }
          schedule {
            enabled
            frequency
            hour
            minute
            weekday
            intervalHours
            prompt
            lastRunAt
            lastRunKey
          }
        }
        readOnly
        builtin
        sortOrder
        activeTaskCount
      }
      messages {
        id
        threadKey
        scenarioId
        role
        content
        taskId
        runbookRunId
        tool
        agentSlug
        actionLabel
        source
        createdAt
        task {
          id
          title
          status
          agentSlug
          readOnly
          mode
          projectId
          projectName
          latestRunId
          latestRunPlatform
          latestRunStatus
          latestRunExternalReference
          latestSummary
          latestOutput
          latestActivity
          artifactCount
          workflowTemplateKey
          updatedAt
        }
      }
      tasks {
        id
        title
        status
        agentSlug
        readOnly
        mode
        projectId
        projectName
        latestRunId
        latestRunPlatform
        latestRunStatus
        latestRunExternalReference
        latestSummary
        latestOutput
        latestActivity
        artifactCount
        workflowTemplateKey
        updatedAt
      }
    }
  }
`

const SAVE_SCENARIO = gql`
  mutation SaveScenario($input: SaveScenarioInput!) {
    saveScenario(input: $input) {
      id
      key
      name
    }
  }
`

const DELETE_SCENARIO = gql`
  mutation DeleteScenario($id: ID!) {
    deleteScenario(id: $id)
  }
`

const CANCEL_SCENARIO_TASK = gql`
  mutation CancelScenarioTask($id: ID!) {
    cancelTask(id: $id) {
      id
      status
    }
  }
`

const CONTINUE_LOCAL_RUN_SESSION = gql`
  mutation ContinueLocalRunInScenario(
    $runId: ID!
    $prompt: String!
    $readOnly: Boolean
  ) {
    continueRunSession(runId: $runId, prompt: $prompt, readOnly: $readOnly) {
      id
      status
      runs {
        id
        status
        startedAt
        updatedAt
      }
    }
  }
`

const ADOPT_WORKSPACE_PROJECT = gql`
  mutation AdoptWorkspaceProject($input: CreateWorkspaceProjectInput!) {
    createWorkspaceProject(input: $input) {
      id
      key
      name
      repoPath
      defaultBranch
    }
  }
`

const SEND_SCENARIO_MESSAGE = gql`
  mutation SendScenarioMessage($input: SendScenarioMessageInput!) {
    sendScenarioMessage(input: $input) {
      threadKey
      title
      subtitle
      greeting
      placeholder
      projectId
      projectName
      messages {
        id
        threadKey
        scenarioId
        role
        content
        taskId
        runbookRunId
        tool
        agentSlug
        actionLabel
        source
        createdAt
        task {
          id
          title
          status
          agentSlug
          readOnly
          mode
          projectId
          projectName
          latestRunId
          latestRunPlatform
          latestRunStatus
          latestRunExternalReference
          latestSummary
          latestOutput
          latestActivity
          artifactCount
          workflowTemplateKey
          updatedAt
        }
      }
      tasks {
        id
        title
        status
        agentSlug
        readOnly
        mode
        projectId
        projectName
        latestRunId
        latestRunPlatform
        latestRunStatus
        latestRunExternalReference
        latestSummary
        latestOutput
        latestActivity
        artifactCount
        workflowTemplateKey
        updatedAt
      }
    }
  }
`

const CLEAR_SCENARIO_THREAD = gql`
  mutation ClearScenarioThread($threadKey: String!) {
    clearScenarioThread(threadKey: $threadKey)
  }
`

const TASK_STATUS_META = {
  DRAFT: { label: '草稿', color: 'default' },
  QUEUED: { label: '排队中', color: 'processing' },
  DISPATCHED: { label: '已派发', color: 'processing' },
  RUNNING: { label: '执行中', color: 'processing' },
  WAITING_CONFIRMATION: { label: '待确认', color: 'warning' },
  AWAITING_APPROVAL: { label: '待批准', color: 'warning' },
  AWAITING_REVIEW: { label: '待验收', color: 'purple' },
  ENVIRONMENT_BLOCKED: { label: '环境阻塞', color: 'error' },
  DONE: { label: '已完成', color: 'success' },
  FAILED: { label: '失败', color: 'error' },
  CANCELLED: { label: '已取消', color: 'default' },
}

const ACTIVE_STATUS_SET = new Set([
  'QUEUED',
  'DISPATCHED',
  'RUNNING',
  'WAITING_CONFIRMATION',
  'AWAITING_APPROVAL',
  'ENVIRONMENT_BLOCKED',
])

const DEFAULT_PROJECT_QUICK_ACTIONS = [
  {
    id: 'proj-progress',
    label: '查看本周进展',
    prompt: '请只读汇总当前项目本周的进展、已完成交付与待处理问题。',
    kind: 'prompt',
  },
  {
    id: 'proj-changes',
    label: '梳理未提交改动',
    prompt: '请只读检查当前项目的未提交改动，按模块概括并提示潜在风险。',
    kind: 'prompt',
  },
  {
    id: 'proj-risks',
    label: '检查待办与风险',
    prompt: '请基于当前项目状态列出最值得优先关注的待办与风险项。',
    kind: 'prompt',
  },
]

const renderScenarioIcon = (iconName, size = 16) => {
  switch (iconName) {
    case 'rocket':
      return <Rocket size={size} aria-hidden="true" />
    case 'briefcase':
      return <Briefcase size={size} aria-hidden="true" />
    case 'code':
      return <Code2 size={size} aria-hidden="true" />
    case 'bot':
      return <Bot size={size} aria-hidden="true" />
    case 'terminal':
      return <Terminal size={size} aria-hidden="true" />
    case 'file':
      return <FileText size={size} aria-hidden="true" />
    case 'calendar':
      return <CalendarDays size={size} aria-hidden="true" />
    default:
      return <Sparkles size={size} aria-hidden="true" />
  }
}

const formatClockTime = (value) => {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`
}

const ScenarioWorkspace = ({
  agents = [],
  engineHealthMap = null,
  onOpenSidebar,
  onOpenOpsPresets,
  openRunbookId = null,
  onOpenRunbookHandled,
  openThreadKey = null,
  onOpenThreadHandled,
  onOpenTask,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeThreadKey, setActiveThreadKey] = useState('scenario:main-chat')

  useEffect(() => {
    if (!openThreadKey) return
    setActiveThreadKey(openThreadKey)
    onOpenThreadHandled?.()
  }, [openThreadKey, onOpenThreadHandled])
  const [draftInput, setDraftInput] = useState(() =>
    loadComposerDraft('scenario:main-chat')
  )
  const draftThreadKeyRef = useRef('scenario:main-chat')
  const [msgSearchOpen, setMsgSearchOpen] = useState(false)
  const [msgSearchQuery, setMsgSearchQuery] = useState('')
  const msgSearchInputRef = useRef(null)
  useEffect(() => {
    if (msgSearchOpen) {
      msgSearchInputRef.current?.focus()
    }
  }, [msgSearchOpen])
  const [pinnedMessages, setPinnedMessages] = useState(() =>
    loadPinnedMessages('scenario:main-chat')
  )
  const [pinnedOpen, setPinnedOpen] = useState(false)
  const [flashMessageId, setFlashMessageId] = useState('')
  const [retryPopoverMsgId, setRetryPopoverMsgId] = useState(null)
  const [selectedTool, setSelectedTool] = useState('codex')
  const [selectedMode, setSelectedMode] = useState('auto')
  const [requiresConfirmation, setRequiresConfirmation] = useState(false)
  const [seenReplies, setSeenReplies] = useState(() => loadSeenReplies())
  const [selectedProjectId, setSelectedProjectId] = useState(undefined)
  const [continueTask, setContinueTask] = useState(null)
  const [attachedFiles, setAttachedFiles] = useState([])
  const [selectedSkills, setSelectedSkills] = useState([])
  const [overrideAgentSlug, setOverrideAgentSlug] = useState(null)
  const [overrideWorkflowKey, setOverrideWorkflowKey] = useState(null)
  const [errorBanner, setErrorBanner] = useState('')
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [workbenchTab, setWorkbenchTab] = useState('overview')
  const [workbenchWidth, setWorkbenchWidth] = useState(() =>
    loadWorkbenchWidth(420)
  )
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    loadScenarioSidebarWidth()
  )
  const [sidebarDragging, setSidebarDragging] = useState(false)
  const sidebarDragRef = useRef({ x: 0, width: SCENARIO_SIDEBAR_DEFAULT_WIDTH })

  const handleStartSidebarResize = (event) => {
    event.preventDefault()
    sidebarDragRef.current = { x: event.clientX, width: sidebarWidth }
    setSidebarDragging(true)
    const onMove = (moveEvent) => {
      const next = Math.max(
        SCENARIO_SIDEBAR_MIN_WIDTH,
        Math.min(
          SCENARIO_SIDEBAR_MAX_WIDTH,
          sidebarDragRef.current.width +
            (moveEvent.clientX - sidebarDragRef.current.x)
        )
      )
      setSidebarWidth(next)
    }
    const onUp = (upEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setSidebarDragging(false)
      const finalWidth = Math.max(
        SCENARIO_SIDEBAR_MIN_WIDTH,
        Math.min(
          SCENARIO_SIDEBAR_MAX_WIDTH,
          sidebarDragRef.current.width +
            (upEvent.clientX - sidebarDragRef.current.x)
        )
      )
      setSidebarWidth(finalWidth)
      try {
        window.localStorage.setItem(
          SCENARIO_SIDEBAR_WIDTH_KEY,
          String(Math.round(finalWidth))
        )
      } catch {
        // ignore storage errors
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const handleResetSidebarWidth = () => {
    setSidebarWidth(SCENARIO_SIDEBAR_DEFAULT_WIDTH)
    try {
      window.localStorage.setItem(
        SCENARIO_SIDEBAR_WIDTH_KEY,
        String(SCENARIO_SIDEBAR_DEFAULT_WIDTH)
      )
    } catch {
      // ignore storage errors
    }
  }
  const [selectedWorkbenchArtifact, setSelectedWorkbenchArtifact] =
    useState(null)
  const [draftThreads, setDraftThreads] = useState([])
  const [threadPrefs, setThreadPrefs] = useState(() => loadThreadPrefs())
  const [localRunDraft, setLocalRunDraft] = useState('')
  const [localRunAttachedFile, setLocalRunAttachedFile] = useState(null)
  const [localRunFallback, setLocalRunFallback] = useState(null)
  const [workbenchRefreshNonce, setWorkbenchRefreshNonce] = useState(0)
  const prevActivityRunningRef = useRef(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingScenario, setEditingScenario] = useState(null)
  const [k8sPanelOpen, setK8sPanelOpen] = useState(false)
  const [paramDrawerOpen, setParamDrawerOpen] = useState(false)
  const [paramBasePrompt, setParamBasePrompt] = useState('')
  const [paramActionLabel, setParamActionLabel] = useState(null)
  const [paramValues, setParamValues] = useState({})
  const [paramExtraNote, setParamExtraNote] = useState('')
  const [confirmPayload, setConfirmPayload] = useState(null)
  const [kbDraft, setKbDraft] = useState(null)
  const [k8sDrawerWidth, setK8sDrawerWidth] = useState('min(1080px, 92vw)')
  const [expandedTaskOutputs, setExpandedTaskOutputs] = useState({})
  const [expandedReports, setExpandedReports] = useState({})
  const [copiedMsgId, setCopiedMsgId] = useState(null)
  const [queuedMessage, setQueuedMessage] = useState('')
  const prevHasActiveTaskRef = useRef(false)
  const [isNearBottom, setIsNearBottom] = useState(true)
  const [isNearTop, setIsNearTop] = useState(true)
  const messagesContainerRef = useRef(null)
  const isNearBottomRef = useRef(true)
  const prevMsgCountRef = useRef(0)
  const prevThreadKeyRef = useRef(null)
  const messagesEndRef = useRef(null)
  const workspaceRef = useRef(null)
  const scenarioSidebarRef = useRef(null)

  useEffect(() => {
    const updateWidth = () => {
      const workspaceEl = workspaceRef.current
      const sidebarEl = scenarioSidebarRef.current
      if (!workspaceEl) return
      const workspaceWidth = workspaceEl.getBoundingClientRect().width
      const sidebarWidth = sidebarEl
        ? sidebarEl.getBoundingClientRect().width
        : 0
      if (workspaceWidth <= 0) return
      const rightAreaWidth = workspaceWidth - sidebarWidth
      if (
        sidebarWidth > 0 &&
        sidebarWidth < workspaceWidth * 0.9 &&
        rightAreaWidth >= 360
      ) {
        setK8sDrawerWidth(`${Math.round(rightAreaWidth)}px`)
      } else {
        setK8sDrawerWidth(`${Math.round(workspaceWidth)}px`)
      }
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateWidth)
        : null
    if (observer && workspaceRef.current) {
      observer.observe(workspaceRef.current)
    }
    if (observer && scenarioSidebarRef.current) {
      observer.observe(scenarioSidebarRef.current)
    }
    return () => {
      window.removeEventListener('resize', updateWidth)
      observer?.disconnect()
    }
  }, [k8sPanelOpen])

  const handleCopyReply = (msgId, text) => {
    if (!text) return
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedMsgId(msgId)
    setTimeout(() => {
      setCopiedMsgId((current) => (current === msgId ? null : current))
    }, 1500)
  }

  const toggleReportExpanded = (msgId) => {
    setExpandedReports((prev) => ({ ...prev, [msgId]: !prev[msgId] }))
  }

  const agentNameBySlug = useMemo(
    () => Object.fromEntries(agents.map((a) => [a.slug, a.name])),
    [agents]
  )

  const {
    data: workspaceData,
    loading: workspaceLoading,
    refetch: refetchWorkspace,
  } = useQuery(SCENARIO_WORKSPACE_QUERY, { fetchPolicy: 'cache-and-network' })

  const { data: skillsData } = useQuery(COMPOSER_SKILLS_QUERY, {
    fetchPolicy: 'cache-first',
  })
  const installedSkills = useMemo(
    () => skillsData?.installedSkills || [],
    [skillsData]
  )

  const scenarios = useMemo(
    () => workspaceData?.scenarioWorkspace?.scenarios || [],
    [workspaceData]
  )
  const projectThreads = useMemo(
    () => workspaceData?.scenarioWorkspace?.projectThreads || [],
    [workspaceData]
  )
  const standaloneThreads = useMemo(
    () => workspaceData?.scenarioWorkspace?.standaloneThreads || [],
    [workspaceData]
  )

  // 新回复未读：以线程最近一次完成回复的时间对比本地已读游标
  const replyThreads = useMemo(
    () =>
      collectReplyThreads({
        scenarios,
        standaloneThreads,
        projectThreads,
      }),
    [scenarios, standaloneThreads, projectThreads]
  )
  const hasAnyActiveThread = useMemo(
    () =>
      scenarios.some((item) => (item?.runningTaskCount || 0) > 0) ||
      standaloneThreads.some((item) => (item?.runningTaskCount || 0) > 0) ||
      projectThreads.some((project) =>
        (project?.threads || []).some(
          (item) => (item?.runningTaskCount || 0) > 0
        )
      ),
    [scenarios, standaloneThreads, projectThreads]
  )
  const unreadThreadKeys = useMemo(
    () => computeUnreadThreadKeys(replyThreads, seenReplies, activeThreadKey),
    [replyThreads, seenReplies, activeThreadKey]
  )

  useEffect(() => {
    setSeenReplies((prev) => {
      const { seen: next, changed } = reconcileSeenReplies(prev, replyThreads)
      if (!changed) return prev
      saveSeenReplies(next)
      return next
    })
  }, [replyThreads])

  useEffect(() => {
    const active = replyThreads.find(
      (item) => item.threadKey === activeThreadKey
    )
    if (!active?.lastReplyAt) return
    setSeenReplies((prev) => {
      const { seen: next, changed } = markThreadReplySeen(
        prev,
        activeThreadKey,
        active.lastReplyAt
      )
      if (!changed) return prev
      saveSeenReplies(next)
      return next
    })
  }, [activeThreadKey, replyThreads])

  // Drop draft threads once persisted messages exist in workspace response
  useEffect(() => {
    if (draftThreads.length === 0) return
    const persistedKeys = new Set(standaloneThreads.map((t) => t.threadKey))
    for (const pt of projectThreads) {
      for (const t of pt.threads || []) persistedKeys.add(t.threadKey)
    }
    setDraftThreads((prev) => {
      const next = prev.filter((d) => !persistedKeys.has(d.threadKey))
      return next.length === prev.length ? prev : next
    })
  }, [projectThreads, standaloneThreads, draftThreads.length])
  const workspaceProjects = useMemo(
    () => workspaceData?.workspaceProjects || [],
    [workspaceData]
  )
  const selectableProjects = useMemo(() => {
    const projectMap = new Map()
    const threadById = new Map()
    for (const pt of projectThreads) {
      if (pt?.projectId) threadById.set(pt.projectId, pt)
    }
    for (const p of workspaceProjects) {
      if (!p?.id) continue
      const threadMeta = threadById.get(p.id)
      projectMap.set(p.id, {
        ...p,
        rootPath: threadMeta?.rootPath || p.rootPath || null,
        platforms: threadMeta?.platforms || [],
        isManaged: true,
      })
    }
    for (const pt of projectThreads) {
      if (!pt?.projectId || projectMap.has(pt.projectId)) continue
      projectMap.set(pt.projectId, {
        id: pt.projectId,
        key: pt.projectKey,
        name: pt.projectName,
        rootPath: pt.rootPath || null,
        defaultBranch: pt.defaultBranch || '',
        gitValid: Boolean(pt.gitValid),
        platforms: pt.platforms || [],
        isManaged: false,
      })
    }
    return [...projectMap.values()]
  }, [workspaceProjects, projectThreads])
  const workflowTemplates = useMemo(
    () => workspaceData?.workflowTemplates || [],
    [workspaceData]
  )

  useEffect(() => {
    if (!openRunbookId) return
    setActiveThreadKey('scenario:k8s-ops')
    setK8sPanelOpen(true)
  }, [openRunbookId])

  useEffect(() => {
    if (!scenarios.length) return
    if (activeThreadKey.startsWith('scenario:')) {
      const targetKey = activeThreadKey.slice('scenario:'.length)
      const exists = scenarios.some((item) => item.key === targetKey)
      if (!exists) {
        setActiveThreadKey(`scenario:${scenarios[0].key}`)
      }
    }
  }, [scenarios, activeThreadKey])

  const activeLocalRun = useMemo(() => {
    if (!activeThreadKey.startsWith('run:')) return null
    const standaloneHit = standaloneThreads.find(
      (item) => item.threadKey === activeThreadKey
    )
    if (standaloneHit) return standaloneHit
    for (const pt of projectThreads) {
      const hit = (pt.threads || []).find(
        (item) => item.threadKey === activeThreadKey
      )
      if (hit) return hit
    }
    if (localRunFallback && localRunFallback.threadKey === activeThreadKey) {
      return localRunFallback
    }
    return null
  }, [activeThreadKey, projectThreads, standaloneThreads, localRunFallback])

  // 当前线程所属引擎：切换线程时同步输入区与工作区的 Agent 显示
  const activeThreadPlatform = useMemo(() => {
    if (activeThreadKey.startsWith('run:')) {
      return activeLocalRun?.platform || null
    }
    const standaloneHit = standaloneThreads.find(
      (item) => item.threadKey === activeThreadKey
    )
    if (standaloneHit?.platform) return standaloneHit.platform
    for (const project of projectThreads) {
      const hit = (project.threads || []).find(
        (item) => item.threadKey === activeThreadKey
      )
      if (hit?.platform) return hit.platform
    }
    return null
  }, [activeThreadKey, activeLocalRun, projectThreads, standaloneThreads])

  useEffect(() => {
    if (!localRunFallback) return
    if (activeThreadKey !== localRunFallback.threadKey) {
      setLocalRunFallback(null)
      return
    }
    const foundInStandalone = standaloneThreads.some(
      (item) => item.threadKey === localRunFallback.threadKey
    )
    const foundInProject = projectThreads.some((pt) =>
      (pt.threads || []).some(
        (item) => item.threadKey === localRunFallback.threadKey
      )
    )
    if (foundInStandalone || foundInProject) {
      setLocalRunFallback(null)
    }
  }, [activeThreadKey, localRunFallback, standaloneThreads, projectThreads])

  const isLocalRunThread = Boolean(activeThreadKey.startsWith('run:'))

  const activeScenario = useMemo(() => {
    if (!activeThreadKey.startsWith('scenario:')) return null
    const targetKey = activeThreadKey.slice('scenario:'.length)
    return scenarios.find((item) => item.key === targetKey) || null
  }, [scenarios, activeThreadKey])

  const activeScenarioId = activeScenario?.id
  const activeScenarioDefaultTool = activeScenario?.defaultTool
  const activeScenarioReadOnly = activeScenario?.readOnly
  const activeScenarioGuardrail =
    activeScenario?.templateConfig?.guardrailMode || 'NONE'
  const activeScenarioDefaultProjectId = activeScenario?.defaultProjectId

  useEffect(() => {
    if (activeScenarioId) {
      setSelectedTool(activeScenarioDefaultTool || 'codex')
      setSelectedMode(
        activeScenarioGuardrail === 'READ_ONLY' || activeScenarioReadOnly
          ? 'readonly'
          : 'auto'
      )
      setSelectedProjectId(activeScenarioDefaultProjectId || undefined)
    } else if (activeThreadKey.startsWith('project:')) {
      setSelectedProjectId(parseProjectIdFromThreadKey(activeThreadKey))
      setSelectedMode('readonly')
      if (activeThreadPlatform) setSelectedTool(activeThreadPlatform)
    } else if (activeThreadKey.startsWith('thread:')) {
      setSelectedProjectId(undefined)
      setSelectedMode('auto')
      if (activeThreadPlatform) setSelectedTool(activeThreadPlatform)
    } else if (activeThreadKey.startsWith('run:')) {
      setSelectedProjectId(activeLocalRun?.projectId || undefined)
      if (activeLocalRun?.platform) setSelectedTool(activeLocalRun.platform)
    }
    setContinueTask(null)
    setAttachedFiles([])
    setSelectedSkills([])
    setOverrideAgentSlug(null)
    setOverrideWorkflowKey(null)
    setRequiresConfirmation(false)
    setErrorBanner('')
    setParamDrawerOpen(false)
    setConfirmPayload(null)
    if (draftThreadKeyRef.current !== activeThreadKey) {
      draftThreadKeyRef.current = activeThreadKey
      setDraftInput(loadComposerDraft(activeThreadKey))
    }
    setPinnedMessages(loadPinnedMessages(activeThreadKey))
    setPinnedOpen(false)
    setMsgSearchOpen(false)
    setMsgSearchQuery('')
    setRetryPopoverMsgId(null)
  }, [
    activeThreadKey,
    activeScenarioId,
    activeScenarioDefaultTool,
    activeScenarioReadOnly,
    activeScenarioGuardrail,
    activeScenarioDefaultProjectId,
    activeLocalRun?.projectId,
    activeLocalRun?.platform,
    activeThreadPlatform,
  ])

  useEffect(() => {
    if (!activeThreadKey || draftThreadKeyRef.current !== activeThreadKey) {
      return
    }
    saveComposerDraft(activeThreadKey, draftInput)
  }, [activeThreadKey, draftInput])

  const {
    data: threadData,
    loading: threadLoading,
    refetch: refetchThread,
  } = useQuery(SCENARIO_THREAD_QUERY, {
    variables: { threadKey: activeThreadKey, limit: 80 },
    skip: !activeThreadKey || isLocalRunThread,
    fetchPolicy: 'cache-and-network',
  })

  const thread = threadData?.scenarioThread || null
  const hasActiveTask = Boolean(
    thread?.tasks?.some((item) => ACTIVE_STATUS_SET.has(item.status))
  )

  const hasActiveLocalRun = Boolean(
    isLocalRunThread &&
    activeLocalRun &&
    ACTIVE_STATUS_SET.has(activeLocalRun.status)
  )

  useEffect(() => {
    if (!hasActiveTask || !activeThreadKey) return undefined
    const timer = setInterval(() => {
      void refetchThread()
      void refetchWorkspace()
    }, 3000)
    return () => clearInterval(timer)
  }, [hasActiveTask, activeThreadKey, refetchThread, refetchWorkspace])

  // 任意线程有任务在跑时轮询工作区，完成后 lastReplyAt 更新即可触发未读闪标
  useEffect(() => {
    if (!hasAnyActiveThread) return undefined
    const timer = setInterval(() => {
      void refetchWorkspace()
    }, 3000)
    return () => clearInterval(timer)
  }, [hasAnyActiveThread, refetchWorkspace])

  useEffect(() => {
    if (!hasActiveLocalRun) return undefined
    const timer = setInterval(() => {
      void refetchWorkspace()
    }, 3000)
    return () => clearInterval(timer)
  }, [hasActiveLocalRun, refetchWorkspace])

  useEffect(() => {
    const count = thread?.messages?.length || 0
    const threadChanged = prevThreadKeyRef.current !== activeThreadKey
    const countIncreased = count > prevMsgCountRef.current
    prevThreadKeyRef.current = activeThreadKey
    prevMsgCountRef.current = count

    if (
      (threadChanged || isNearBottomRef.current) &&
      (threadChanged || countIncreased)
    ) {
      if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
        messagesEndRef.current.scrollIntoView({
          behavior: threadChanged ? 'auto' : 'smooth',
        })
      }
      isNearBottomRef.current = true
      setIsNearBottom(true)
      setIsNearTop(count <= 2)
    }
  }, [thread?.messages?.length, activeThreadKey])

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    const near = distance <= 120
    isNearBottomRef.current = near
    setIsNearBottom(near)
    setIsNearTop(el.scrollTop <= 160)
  }

  const handleJumpToTop = () => {
    setIsNearTop(true)
    if (typeof messagesContainerRef.current?.scrollTo === 'function') {
      messagesContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleJumpToBottom = () => {
    isNearBottomRef.current = true
    setIsNearBottom(true)
    if ((messagesContainerRef.current?.scrollHeight || 0) > 160) {
      setIsNearTop(false)
    }
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const [saveScenarioMutation, { loading: savingScenario }] =
    useMutation(SAVE_SCENARIO)
  const [deleteScenarioMutation, { loading: deletingScenario }] =
    useMutation(DELETE_SCENARIO)
  const [sendMessageMutation, { loading: sending }] = useMutation(
    SEND_SCENARIO_MESSAGE
  )
  const [clearThreadMutation] = useMutation(CLEAR_SCENARIO_THREAD)
  const [cancelTaskMutation, { loading: cancellingTask }] =
    useMutation(CANCEL_SCENARIO_TASK)
  const [continueRunSessionMutation] = useMutation(CONTINUE_LOCAL_RUN_SESSION)
  const [adoptWorkspaceProjectMutation] = useMutation(ADOPT_WORKSPACE_PROJECT)
  const [adoptingProjectId, setAdoptingProjectId] = useState(null)

  const handleAdoptProject = async (project) => {
    if (!project?.rootPath) {
      message.error('该项目缺少本地路径，无法直接纳管')
      return
    }
    setAdoptingProjectId(project.projectId)
    try {
      await adoptWorkspaceProjectMutation({
        variables: {
          input: {
            name: project.projectName,
            repoPath: project.rootPath,
          },
        },
      })
      message.success(`已纳管项目「${project.projectName}」`)
      await refetchWorkspace()
    } catch (err) {
      const text = err instanceof Error ? err.message : '纳管项目失败'
      message.error(text)
      setErrorBanner(text)
    } finally {
      setAdoptingProjectId(null)
    }
  }

  const activeRunningTask = useMemo(
    () =>
      thread?.tasks?.find((item) => ACTIVE_STATUS_SET.has(item.status)) || null,
    [thread?.tasks]
  )

  const lastUserPrompt = useMemo(() => {
    const list = thread?.messages || []
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i].role === 'user' && list[i].content?.trim()) {
        return list[i].content.trim()
      }
    }
    return ''
  }, [thread?.messages])

  const handleCancelActiveTask = async () => {
    if (!activeRunningTask) return
    try {
      await cancelTaskMutation({ variables: { id: activeRunningTask.id } })
      await refetchThread()
      await refetchWorkspace()
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : '停止任务失败')
    }
  }

  const handleCreateThread = (projectId = null) => {
    const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const nextKey = projectId
      ? `project:${projectId}:${suffix}`
      : `thread:${suffix}`
    const draft = {
      threadKey: nextKey,
      title: '新线程',
      projectId: projectId || null,
      createdAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      activeTaskCount: 0,
    }
    setDraftThreads((prev) => [draft, ...prev])
    setActiveThreadKey(nextKey)
    setContinueTask(null)
    setDraftInput('')
    setAttachedFiles([])
    setSelectedProjectId(projectId || undefined)
  }

  const handleDeleteThread = async (threadKey) => {
    const isDraft = draftThreads.some((item) => item.threadKey === threadKey)
    if (isDraft) {
      setDraftThreads((prev) =>
        prev.filter((item) => item.threadKey !== threadKey)
      )
    } else {
      try {
        await clearThreadMutation({ variables: { threadKey } })
        await refetchWorkspace()
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : '删除线程失败')
        return
      }
    }
    setDraftThreads((prev) =>
      prev.filter((item) => item.threadKey !== threadKey)
    )
    setThreadPrefs((prev) => {
      const next = removeThreadPref(prev, threadKey)
      saveThreadPrefs(next)
      return next
    })
    if (activeThreadKey === threadKey) {
      const fallback = scenarios[0]
        ? `scenario:${scenarios[0].key}`
        : standaloneThreads.find((t) => t.threadKey !== threadKey)?.threadKey
      if (fallback) setActiveThreadKey(fallback)
    }
  }

  const handleTogglePinThread = (threadKey) => {
    setThreadPrefs((prev) => {
      const next = togglePinThread(prev, threadKey)
      saveThreadPrefs(next)
      return next
    })
  }

  const handleRenameThread = (threadKey, newTitle) => {
    setThreadPrefs((prev) => {
      const next = renameThread(prev, threadKey, newTitle)
      saveThreadPrefs(next)
      return next
    })
  }

  const currentQuickActions = useMemo(() => {
    if (activeScenario) return activeScenario.quickActions || []
    if (activeThreadKey.startsWith('project:'))
      return DEFAULT_PROJECT_QUICK_ACTIONS
    return []
  }, [activeScenario, activeThreadKey])

  const isOpsScenario = activeScenario?.kind === 'OPS_K8S'

  const handleOpenCreate = () => {
    setEditingScenario(null)
    setEditorOpen(true)
  }

  const handleOpenEdit = (scenario, event) => {
    if (event) event.stopPropagation()
    setEditingScenario(scenario)
    setEditorOpen(true)
  }

  const handleSaveScenario = async (input) => {
    const result = await saveScenarioMutation({ variables: { input } })
    const saved = result?.data?.saveScenario
    setEditorOpen(false)
    setEditingScenario(null)
    await refetchWorkspace()
    if (saved?.key) {
      setActiveThreadKey(`scenario:${saved.key}`)
      await refetchThread({ threadKey: `scenario:${saved.key}`, limit: 80 })
    }
  }

  const handleDeleteScenario = async (id) => {
    await deleteScenarioMutation({ variables: { id } })
    setEditorOpen(false)
    setEditingScenario(null)
    const fallback = scenarios.find((item) => item.id !== id)
    if (fallback) setActiveThreadKey(`scenario:${fallback.key}`)
    await refetchWorkspace()
  }

  const templateConfig = activeScenario?.templateConfig || {
    guardrailMode: 'NONE',
    confirmNotice: '',
    parameters: [],
    agentChain: [],
  }
  const templateParams = templateConfig.parameters || []
  const templateChain = templateConfig.agentChain || []
  const isReadOnlyLocked = templateConfig.guardrailMode === 'READ_ONLY'
  const requiresConfirm = templateConfig.guardrailMode === 'REQUIRE_CONFIRM'

  const previewRenderedPrompt = (basePrompt, values, extraNote = '') => {
    const base = (basePrompt || '').trim() || `请执行场景「${currentTitle}」`
    const referenced = new Set()
    const replaced = base.replace(
      /\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,31})\s*\}\}/g,
      (match, key) => {
        if (!templateParams.some((p) => p.key === key)) return match
        referenced.add(key)
        return (values?.[key] ?? '').trim() || match
      }
    )
    const extras = templateParams
      .filter((p) => !referenced.has(p.key) && (values?.[p.key] ?? '').trim())
      .map((p) => `- ${p.label}：${values[p.key].trim()}`)
    const parts = [replaced]
    if (extras.length) parts.push(`## 参数输入\n${extras.join('\n')}`)
    if (extraNote.trim()) parts.push(`## 补充要求\n${extraNote.trim()}`)
    return parts.join('\n\n')
  }

  const openParamDrawer = (basePrompt = '', actionLabel = null) => {
    const initialValues = {}
    for (const param of templateParams) {
      initialValues[param.key] = param.defaultValue || ''
    }
    setParamValues(initialValues)
    setParamBasePrompt(basePrompt)
    setParamActionLabel(actionLabel)
    setParamExtraNote('')
    setParamDrawerOpen(true)
  }

  const dispatchMessage = async ({
    text,
    actionLabel = null,
    parameterValues = null,
    confirmed = false,
    clearDraft = false,
    hasFiles = false,
    toolOverride = null,
  }) => {
    const readOnly = isReadOnlyLocked ? true : selectedMode === 'readonly'
    const mode = selectedMode === 'plan' ? 'plan' : 'auto'
    setErrorBanner('')
    if (clearDraft) {
      setDraftInput('')
      clearComposerDraft(activeThreadKey)
    }
    try {
      await sendMessageMutation({
        variables: {
          input: {
            threadKey: activeThreadKey,
            content: text,
            tool: toolOverride || selectedTool,
            agentSlug: overrideAgentSlug || null,
            projectId: selectedProjectId || null,
            readOnly,
            mode,
            requiresConfirmation: Boolean(requiresConfirmation),
            continueTaskId: continueTask?.id || null,
            workflowTemplateKey: overrideWorkflowKey || null,
            actionLabel,
            parameterValues: parameterValues || undefined,
            confirmed: confirmed || undefined,
          },
        },
      })
      setContinueTask(null)
      if (hasFiles) setAttachedFiles([])
      if (clearDraft) setSelectedSkills([])
      setOverrideAgentSlug(null)
      setOverrideWorkflowKey(null)
      setRequiresConfirmation(false)
      setParamDrawerOpen(false)
      await Promise.all([refetchThread(), refetchWorkspace()])
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : '发送执行失败')
      if (clearDraft) setDraftInput(text)
    }
  }

  const handleSend = async (
    overrideContent,
    actionLabel = null,
    parameterValues = null
  ) => {
    const rawText = (overrideContent ?? draftInput).trim()
    const hasFiles = overrideContent === undefined && attachedFiles.length > 0
    const hasSkills = overrideContent === undefined && selectedSkills.length > 0
    if ((!rawText && !hasFiles && !hasSkills) || sending) return
    const text =
      overrideContent === undefined
        ? composePromptWithContext({
            text: rawText,
            attachedFiles,
            selectedSkills,
          })
        : rawText

    if (overrideContent === undefined && hasActiveTask && !actionLabel) {
      setQueuedMessage(text)
      setDraftInput('')
      clearComposerDraft(activeThreadKey)
      if (hasFiles) setAttachedFiles([])
      if (hasSkills) setSelectedSkills([])
      return
    }

    if (requiresConfirm) {
      setConfirmPayload({
        text,
        previewText: parameterValues
          ? previewRenderedPrompt(text, parameterValues)
          : text,
        actionLabel,
        parameterValues,
        clearDraft: overrideContent === undefined,
        hasFiles,
      })
      return
    }

    await dispatchMessage({
      text,
      actionLabel,
      parameterValues,
      confirmed: false,
      clearDraft: overrideContent === undefined,
      hasFiles,
    })
  }

  const dispatchMessageRef = useRef(dispatchMessage)
  dispatchMessageRef.current = dispatchMessage

  useEffect(() => {
    const wasActive = prevHasActiveTaskRef.current
    prevHasActiveTaskRef.current = hasActiveTask
    if (wasActive && !hasActiveTask && queuedMessage && !sending) {
      const next = queuedMessage
      setQueuedMessage('')
      void dispatchMessageRef.current({
        text: next,
        actionLabel: null,
        parameterValues: null,
        confirmed: false,
        clearDraft: false,
        hasFiles: false,
      })
    }
  }, [hasActiveTask, queuedMessage, sending])

  const handleSubmitParamDrawer = async () => {
    const missing = templateParams.filter(
      (p) => p.required && !(paramValues[p.key] || '').trim()
    )
    if (missing.length > 0) {
      setErrorBanner(
        `请先填写必填参数：${missing.map((p) => p.label).join('、')}`
      )
      return
    }
    const baseText = paramBasePrompt.trim() || `请执行场景「${currentTitle}」`
    const finalText = paramExtraNote.trim()
      ? `${baseText}\n\n## 补充要求\n${paramExtraNote.trim()}`
      : baseText
    await handleSend(finalText, paramActionLabel, paramValues)
  }

  const handleQuickAction = (action) => {
    if (
      action.kind === 'k8s-deploy' ||
      action.kind === 'k8s-logs' ||
      action.kind === 'k8s-health'
    ) {
      setK8sPanelOpen(true)
      return
    }
    if (action.prompt?.trim()) {
      if (
        templateParams.length > 0 &&
        /\{\{\s*[a-zA-Z][a-zA-Z0-9_-]{0,31}\s*\}\}/.test(action.prompt)
      ) {
        openParamDrawer(action.prompt, action.label)
        return
      }
      void handleSend(action.prompt, action.label)
    }
  }

  const handleClearThread = async () => {
    setErrorBanner('')
    try {
      await clearThreadMutation({ variables: { threadKey: activeThreadKey } })
      setContinueTask(null)
      clearPinnedMessages(activeThreadKey)
      setPinnedMessages([])
      setPinnedOpen(false)
      await Promise.all([refetchThread(), refetchWorkspace()])
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : '清空对话失败')
    }
  }

  const pinnedIdSet = useMemo(
    () => new Set(pinnedMessages.map((item) => item.id)),
    [pinnedMessages]
  )
  const jumpToMessage = (messageId) => {
    setMsgSearchOpen(false)
    setMsgSearchQuery('')
    window.setTimeout(() => {
      const el = messagesContainerRef.current?.querySelector(
        `[data-message-id="${messageId}"]`
      )
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setFlashMessageId(messageId)
      window.setTimeout(() => {
        setFlashMessageId((curr) => (curr === messageId ? '' : curr))
      }, 1600)
    }, 30)
  }
  const handleTogglePin = (msg, previewText) => {
    const next = togglePinnedMessage(activeThreadKey, {
      id: msg.id,
      preview: previewText || msg.content || msg.task?.title || '关键回复',
      createdAt: msg.createdAt,
    })
    setPinnedMessages(next)
  }
  const handleRetryWithEngine = (targetTool, sourcePrompt) => {
    setRetryPopoverMsgId(null)
    setSelectedTool(targetTool)
    void dispatchMessage({
      text: sourcePrompt,
      toolOverride: targetTool,
      actionLabel: `换引擎重试 · ${formatToolLabel(targetTool)}`,
    })
  }

  const toggleOutputExpanded = (taskId) => {
    setExpandedTaskOutputs((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }))
  }

  const isCurrentActivityRunning = isLocalRunThread
    ? ACTIVE_STATUS_SET.has(activeLocalRun?.status)
    : hasActiveTask

  useEffect(() => {
    const wasRunning = prevActivityRunningRef.current
    prevActivityRunningRef.current = isCurrentActivityRunning
    if (wasRunning && !isCurrentActivityRunning) {
      setWorkbenchRefreshNonce((prev) => prev + 1)
    }
  }, [isCurrentActivityRunning])

  const customActiveTitle = threadPrefs[activeThreadKey]?.title
  const currentTitle =
    customActiveTitle ||
    (isLocalRunThread
      ? activeLocalRun?.title || '本机会话'
      : thread?.title || activeScenario?.name || '场景工作台')
  const currentSubtitle = isLocalRunThread
    ? `本机 ${formatToolLabel(activeLocalRun?.platform, true)} 会话${
        activeLocalRun?.projectId
          ? ` · ${selectableProjects.find((p) => p.id === activeLocalRun.projectId)?.name || ''}`
          : ''
      }`
    : thread?.subtitle || activeScenario?.description || '持续对话与受控执行'
  const activeProject = selectableProjects.find(
    (p) => p.id === (selectedProjectId || activeLocalRun?.projectId)
  )
  const messages = thread?.messages || []
  const matchedMessageIds = filterThreadMessageIds(messages, msgSearchQuery)
  const tasks = thread?.tasks || []

  return (
    <section
      ref={workspaceRef}
      className={`scenario-workspace ${inspectorOpen ? '' : 'is-inspector-collapsed'}${sidebarDragging ? ' is-sidebar-dragging' : ''}`}
      style={{
        '--workbench-width': `${workbenchWidth}px`,
        '--scenario-sidebar-width': `${sidebarWidth}px`,
      }}
      aria-label="场景工作台"
    >
      {/* 左栏：Codex 风格线程列表 + 项目线程树 + 场景模板 */}
      <ScenarioThreadSidebar
        sidebarRef={scenarioSidebarRef}
        onStartResize={handleStartSidebarResize}
        onResetResize={handleResetSidebarWidth}
        sidebarDragging={sidebarDragging}
        activeThreadKey={activeThreadKey}
        onSelectThread={setActiveThreadKey}
        onCreateThread={handleCreateThread}
        onAdoptProject={handleAdoptProject}
        adoptingProjectId={adoptingProjectId}
        onDeleteThread={(key) => void handleDeleteThread(key)}
        onTogglePinThread={handleTogglePinThread}
        onRenameThread={handleRenameThread}
        onOpenCreateScenario={handleOpenCreate}
        onOpenEditScenario={handleOpenEdit}
        onOpenMobileSidebar={onOpenSidebar}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        scenarios={scenarios}
        projectThreads={projectThreads}
        standaloneThreads={standaloneThreads}
        draftThreads={draftThreads}
        threadPrefs={threadPrefs}
        loading={workspaceLoading}
        unreadThreadKeys={unreadThreadKeys}
        renderScenarioIcon={renderScenarioIcon}
      />

      {/* 中栏：对话式持续执行区 */}
      <div className="scenario-chat-stage">
        <header className="scenario-stage-header">
          <div className="scenario-stage-heading">
            <Flex align="center" gap={8} wrap="wrap">
              <strong>{currentTitle}</strong>
              {isReadOnlyLocked && (
                <Tag className="scenario-guardrail-tag">
                  <ShieldCheck size={11} aria-hidden="true" /> 只读护栏
                </Tag>
              )}
              {requiresConfirm && (
                <Tag className="scenario-guardrail-tag">
                  <ShieldAlert size={11} aria-hidden="true" /> 需二次确认
                </Tag>
              )}
              {templateChain.length >= 2 && (
                <Tag className="scenario-guardrail-tag">
                  {templateChain.length} 步串联
                </Tag>
              )}
              {templateConfig.schedule?.enabled && (
                <Tag className="scenario-guardrail-tag">
                  <CalendarDays size={11} aria-hidden="true" /> 定时巡检
                </Tag>
              )}
            </Flex>
            <span className="scenario-stage-subtitle">{currentSubtitle}</span>
          </div>
          <Flex gap={6} align="center" wrap="wrap">
            {templateParams.length > 0 && (
              <Button
                size="small"
                type="primary"
                icon={<SlidersHorizontal size={13} />}
                onClick={() => openParamDrawer('', null)}
              >
                填参运行
              </Button>
            )}
            {isOpsScenario && (
              <Button
                size="small"
                type="primary"
                icon={<Rocket size={13} />}
                onClick={() => setK8sPanelOpen(true)}
              >
                打开 K8s 运维快启面板
              </Button>
            )}
            {activeScenario && (
              <Button
                size="small"
                icon={<Settings size={13} />}
                onClick={(e) => handleOpenEdit(activeScenario, e)}
              >
                场景配置
              </Button>
            )}
            {!isLocalRunThread && pinnedMessages.length > 0 && (
              <Button
                size="small"
                type={pinnedOpen ? 'primary' : 'default'}
                icon={<Pin size={13} />}
                onClick={() => setPinnedOpen((prev) => !prev)}
              >
                已收藏 {pinnedMessages.length}
              </Button>
            )}
            {!isLocalRunThread && messages.length > 0 && (
              <Button
                size="small"
                type={msgSearchOpen ? 'primary' : 'default'}
                icon={<Search size={13} />}
                onClick={() => {
                  setMsgSearchOpen((prev) => {
                    if (prev) setMsgSearchQuery('')
                    return !prev
                  })
                }}
              >
                搜对话
              </Button>
            )}
            {messages.length > 0 && (
              <Popconfirm
                title="清空当前对话记录？"
                description="仅清空此会话消息，已派发的任务不会删除。"
                okText="清空"
                cancelText="取消"
                onConfirm={() => void handleClearThread()}
              >
                <Button size="small" icon={<Trash2 size={13} />}>
                  清空对话
                </Button>
              </Popconfirm>
            )}
            <Tooltip title={inspectorOpen ? '收起右侧栏' : '展开右侧栏'}>
              <Button
                size="small"
                type={inspectorOpen ? 'default' : 'text'}
                aria-label="切换右侧事项栏"
                icon={<PanelRight size={14} />}
                onClick={() => setInspectorOpen((prev) => !prev)}
              />
            </Tooltip>
          </Flex>
        </header>

        {!isLocalRunThread && msgSearchOpen && (
          <div className="scenario-msg-searchbar">
            <Search size={13} aria-hidden="true" />
            <input
              ref={msgSearchInputRef}
              type="text"
              aria-label="搜索当前对话消息"
              placeholder="输入关键词筛选对话消息，Esc 收起…"
              value={msgSearchQuery}
              onChange={(e) => setMsgSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setMsgSearchQuery('')
                  setMsgSearchOpen(false)
                }
              }}
            />
            {matchedMessageIds && (
              <span className="scenario-msg-search-count">
                命中 {matchedMessageIds.size} / {messages.length} 条
              </span>
            )}
            <button
              type="button"
              className="scenario-msg-search-close"
              aria-label="关闭对话搜索"
              onClick={() => {
                setMsgSearchQuery('')
                setMsgSearchOpen(false)
              }}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        {!isLocalRunThread && pinnedOpen && pinnedMessages.length > 0 && (
          <div className="scenario-pinned-bar" aria-label="已收藏回复">
            {pinnedMessages.map((item) => (
              <div key={item.id} className="scenario-pinned-chip">
                <button
                  type="button"
                  className="scenario-pinned-jump"
                  onClick={() => jumpToMessage(item.id)}
                >
                  <Pin size={11} aria-hidden="true" />
                  <span>{item.preview || '关键回复'}</span>
                </button>
                <button
                  type="button"
                  className="scenario-pinned-remove"
                  aria-label="取消收藏"
                  onClick={() =>
                    setPinnedMessages(
                      togglePinnedMessage(activeThreadKey, { id: item.id })
                    )
                  }
                >
                  <X size={11} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {errorBanner && (
          <Alert
            type="error"
            showIcon
            closable
            title={errorBanner}
            onClose={() => setErrorBanner('')}
            style={{ margin: '10px 20px 0' }}
          />
        )}

        {isLocalRunThread && activeLocalRun ? (
          <div className="scenario-local-run-stage">
            <ThreadConversationView
              runId={activeLocalRun.runId}
              platform={activeLocalRun.platform}
              isRunning={ACTIVE_STATUS_SET.has(activeLocalRun.status)}
              runStatus={activeLocalRun.status || ''}
              runSummary={activeLocalRun.lastMessagePreview || ''}
              fullThread
              skills={installedSkills}
              projectName={activeProject?.name || ''}
              externalDraft={localRunDraft}
              onExternalDraftConsumed={() => setLocalRunDraft('')}
              externalAttachedFile={localRunAttachedFile}
              onExternalAttachedFileConsumed={() =>
                setLocalRunAttachedFile(null)
              }
              onCancelRun={
                ACTIVE_STATUS_SET.has(activeLocalRun.status) &&
                activeLocalRun.taskId
                  ? async () => {
                      await cancelTaskMutation({
                        variables: { id: activeLocalRun.taskId },
                      })
                      await refetchWorkspace()
                    }
                  : undefined
              }
              onPreviewArtifact={(art) => {
                setSelectedWorkbenchArtifact({
                  kind: 'evidence',
                  runId: activeLocalRun.runId,
                  path: art.path.replace(/^file:\/\//i, ''),
                  label: art.label,
                })
                setWorkbenchTab('artifacts')
                setInspectorOpen(true)
              }}
              onOpenFileLink={(href) => {
                const cleaned = href.replace(/^file:\/\//i, '')
                setSelectedWorkbenchArtifact({
                  kind: 'evidence',
                  runId: activeLocalRun.runId,
                  path: cleaned,
                  label: cleaned.split('/').pop() || cleaned,
                })
                setWorkbenchTab('artifacts')
                setInspectorOpen(true)
              }}
              onSaveKnowledge={({ content }) => {
                setKbDraft({
                  title: `${currentTitle} · 对话沉淀`,
                  content,
                  sourceRef: activeLocalRun.threadKey,
                })
              }}
              onSendFollowUp={async (prompt, options) => {
                const baseRun = activeLocalRun
                const res = await continueRunSessionMutation({
                  variables: {
                    runId: baseRun.runId,
                    prompt,
                    readOnly: Boolean(options?.readOnly),
                  },
                })
                const task = res?.data?.continueRunSession
                const latestRun = pickLatestRun(task?.runs)
                if (
                  !latestRun?.id &&
                  (task?.status === 'ENVIRONMENT_BLOCKED' ||
                    task?.status === 'QUEUED')
                ) {
                  throw new Error(
                    `当前任务处于${task.status === 'ENVIRONMENT_BLOCKED' ? '环境阻塞' : '排队'}状态，请在任务看板查看详情。`
                  )
                }
                if (latestRun?.id) {
                  const nextThreadKey = `run:${latestRun.id}`
                  setLocalRunFallback({
                    ...baseRun,
                    runId: latestRun.id,
                    taskId: task?.id || baseRun.taskId,
                    threadKey: nextThreadKey,
                    status: latestRun.status || 'RUNNING',
                  })
                  if (nextThreadKey !== activeThreadKey) {
                    setActiveThreadKey(nextThreadKey)
                  }
                }
                await refetchWorkspace()
              }}
            />
          </div>
        ) : (
          <>
            <div
              className="scenario-messages"
              ref={messagesContainerRef}
              onScroll={handleMessagesScroll}
            >
              <div className="scenario-messages-inner">
                <div className="scenario-time-divider">
                  {formatClockTime(messages[0]?.createdAt)}
                </div>

                {threadLoading && messages.length === 0 ? (
                  <p className="scenario-empty-hint">正在加载对话…</p>
                ) : messages.length === 0 ? (
                  <div className="scenario-greeting-block">
                    <p className="scenario-greeting-text">
                      {thread?.greeting || '你好，告诉我你想推进的任务。'}
                    </p>
                    {!activeThreadKey.startsWith('project:') &&
                      selectableProjects.length > 0 && (
                        <div className="scenario-greeting-workspace">
                          <span className="scenario-greeting-workspace-label">
                            <FolderGit2 size={14} aria-hidden="true" />
                            <span>目标工作区</span>
                          </span>
                          <Select
                            size="small"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            aria-label="选择目标工作区"
                            placeholder="默认工作区（团队仓）"
                            value={selectedProjectId || undefined}
                            onChange={(val) =>
                              setSelectedProjectId(val || null)
                            }
                            style={{ minWidth: 220 }}
                            options={selectableProjects.map((p) => ({
                              value: p.id,
                              label: p.defaultBranch
                                ? `${p.name} (${p.defaultBranch})`
                                : p.isManaged
                                  ? p.name
                                  : `${p.name} · 本地`,
                            }))}
                          />
                          {selectedProjectId && (
                            <span className="scenario-greeting-workspace-hint">
                              快捷命令与下方对话将直接作用于该项目
                            </span>
                          )}
                        </div>
                      )}
                    {currentQuickActions.length > 0 && (
                      <div className="scenario-starter-chips">
                        {currentQuickActions.map((action) => (
                          <button
                            key={action.id}
                            type="button"
                            className="scenario-starter-chip"
                            onClick={() => handleQuickAction(action)}
                          >
                            <span>{action.label}</span>
                            <ChevronRight size={13} aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  messages.map((msg, msgIndex) => {
                    if (matchedMessageIds && !matchedMessageIds.has(msg.id)) {
                      return null
                    }
                    const isUser = msg.role === 'user'
                    const syncLabel = formatSyncSourceLabel(msg.source)
                    if (isUser) {
                      return (
                        <div
                          key={msg.id}
                          data-message-id={msg.id}
                          className={`scenario-message is-user${flashMessageId === msg.id ? ' is-flash-highlight' : ''}`}
                        >
                          <div className="scenario-user-wrap">
                            {syncLabel && (
                              <span className="scenario-sync-badge">
                                {syncLabel}
                              </span>
                            )}
                            <div className="scenario-message-bubble">
                              {msg.actionLabel && (
                                <span className="scenario-action-kicker">
                                  {msg.actionLabel}
                                </span>
                              )}
                              <div className="scenario-message-text">
                                {msg.content}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    }

                    const task = msg.task
                    const statusMeta = task
                      ? TASK_STATUS_META[task.status] || {
                          label: task.status,
                          color: 'default',
                        }
                      : null
                    const isRunningTask = Boolean(
                      task &&
                      ['DRAFT', 'QUEUED', 'DISPATCHED', 'RUNNING'].includes(
                        task.status
                      )
                    )
                    const dotTone =
                      task?.status === 'DONE'
                        ? 'is-success'
                        : task?.status === 'FAILED'
                          ? 'is-error'
                          : task?.status === 'AWAITING_REVIEW' ||
                              task?.status === 'WAITING_CONFIRMATION'
                            ? 'is-warning'
                            : isRunningTask
                              ? 'is-running'
                              : 'is-muted'
                    const parsed = parseAssistantReply({ msg, task })
                    const isClamped =
                      shouldClampMarkdown(parsed.primaryMarkdown) &&
                      !expandedTaskOutputs[msg.id]
                    const reportExpanded = Boolean(expandedReports[msg.id])
                    const activeTool =
                      msg.tool || task?.latestRunPlatform || selectedTool
                    const activeAgentName =
                      agentNameBySlug[msg.agentSlug || task?.agentSlug] ||
                      msg.agentSlug ||
                      task?.agentSlug ||
                      ''
                    const copied = copiedMsgId === msg.id
                    const isPinned = pinnedIdSet.has(msg.id)
                    const retryPrompt = findPrecedingUserPrompt(
                      messages,
                      msgIndex
                    )
                    const retryEngines = [
                      'codex',
                      'deepseek-harness',
                      'antigravity',
                    ].filter((eng) => eng !== activeTool)

                    return (
                      <article
                        key={msg.id}
                        data-message-id={msg.id}
                        className={`scenario-turn${flashMessageId === msg.id ? ' is-flash-highlight' : ''}`}
                      >
                        <div className="scenario-turn-header">
                          {isPinned && (
                            <span className="scenario-turn-pin-badge">
                              <Pin size={10} aria-hidden="true" />
                              已收藏
                            </span>
                          )}
                          {statusMeta && (
                            <span className="scenario-turn-status">
                              <span
                                className={`scenario-status-dot ${dotTone}`}
                                aria-hidden="true"
                              />
                              <span>{statusMeta.label}</span>
                            </span>
                          )}
                          {activeAgentName && (
                            <span className="scenario-turn-meta">
                              {activeAgentName}
                            </span>
                          )}
                          {activeTool && (
                            <span className="scenario-turn-meta scenario-turn-tool">
                              <AgentToolIcon tool={activeTool} size={12} />
                              <span>{formatToolLabel(activeTool, true)}</span>
                            </span>
                          )}
                          {syncLabel && (
                            <span className="scenario-sync-badge">
                              {syncLabel}
                            </span>
                          )}
                          {task && (
                            <button
                              type="button"
                              className="scenario-turn-title"
                              onClick={() => onOpenTask?.(task.id)}
                              title={task.title}
                            >
                              {task.title}
                            </button>
                          )}
                        </div>

                        {parsed.isRunningPlaceholder ? (
                          <div className="scenario-turn-running">
                            <span
                              className="scenario-status-dot is-running"
                              aria-hidden="true"
                            />
                            <span>
                              {task?.latestActivity
                                ? `${parsed.runningLabel.replace(/…$/, '')} · ${task.latestActivity}`
                                : parsed.runningLabel}
                            </span>
                          </div>
                        ) : parsed.primaryMarkdown ? (
                          <div
                            className={`scenario-turn-body ${isClamped ? 'is-clamped' : ''}`}
                          >
                            <MarkdownDocument
                              content={parsed.primaryMarkdown}
                              toggle={false}
                            />
                          </div>
                        ) : parsed.routingMeta ? (
                          <div className="thread-conv-routing-only">
                            <span>{parsed.routingMeta}</span>
                          </div>
                        ) : null}

                        {task?.latestRunId && (
                          <InlineRunTrace
                            runId={task.latestRunId}
                            isRunning={ACTIVE_STATUS_SET.has(task.status)}
                            onOpenDetail={
                              onOpenTask ? () => onOpenTask(task.id) : undefined
                            }
                          />
                        )}

                        {shouldClampMarkdown(parsed.primaryMarkdown) &&
                          !parsed.isRunningPlaceholder && (
                            <button
                              type="button"
                              className="scenario-turn-expand"
                              onClick={() => toggleOutputExpanded(msg.id)}
                            >
                              {expandedTaskOutputs[msg.id]
                                ? '收起'
                                : '展开全部'}
                            </button>
                          )}

                        {parsed.reportMarkdown && (
                          <div className="scenario-turn-report">
                            <button
                              type="button"
                              className="scenario-turn-report-toggle"
                              onClick={() => toggleReportExpanded(msg.id)}
                            >
                              <FileText size={13} aria-hidden="true" />
                              <span>
                                {reportExpanded
                                  ? '收起完整报告'
                                  : '完整报告 · 展开查看'}
                              </span>
                              <ChevronDown
                                size={13}
                                aria-hidden="true"
                                style={{
                                  transform: reportExpanded
                                    ? 'rotate(180deg)'
                                    : 'none',
                                  transition: 'transform 0.14s ease',
                                }}
                              />
                            </button>
                            {reportExpanded && (
                              <div className="scenario-turn-report-body">
                                <MarkdownDocument
                                  content={parsed.reportMarkdown}
                                  toggle={false}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {parsed.artifacts.length > 0 && (
                          <div className="scenario-turn-artifacts">
                            {parsed.artifacts.map((art) => (
                              <button
                                key={art.path}
                                type="button"
                                className="scenario-artifact-chip"
                                title={art.path}
                                onClick={() => {
                                  const cleanedPath = art.path.replace(
                                    /^file:\/\//i,
                                    ''
                                  )
                                  setSelectedWorkbenchArtifact({
                                    kind: task?.latestRunId
                                      ? 'evidence'
                                      : 'file',
                                    runId: task?.latestRunId || undefined,
                                    path: cleanedPath,
                                    label: art.label,
                                  })
                                  setWorkbenchTab('artifacts')
                                  setInspectorOpen(true)
                                }}
                              >
                                <FileText size={12} aria-hidden="true" />
                                <span>{art.label}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {parsed.routingMeta && parsed.primaryMarkdown && (
                          <div className="scenario-turn-routing">
                            {parsed.routingMeta}
                          </div>
                        )}

                        {!parsed.isRunningPlaceholder && (
                          <div className="scenario-turn-actions is-quiet">
                            {parsed.copyText && (
                              <>
                                <button
                                  type="button"
                                  className="scenario-turn-action-btn"
                                  onClick={() =>
                                    handleCopyReply(msg.id, parsed.copyText)
                                  }
                                >
                                  {copied ? (
                                    <Check size={13} aria-hidden="true" />
                                  ) : (
                                    <Copy size={13} aria-hidden="true" />
                                  )}
                                  <span>{copied ? '已复制' : '复制'}</span>
                                </button>
                                <button
                                  type="button"
                                  className="scenario-turn-action-btn"
                                  onClick={() => {
                                    const snippet = parsed.copyText
                                      .replace(/```[\s\S]*?```/g, '[代码块]')
                                      .replace(/\s+/g, ' ')
                                      .trim()
                                      .slice(0, 120)
                                    setDraftInput(`> ${snippet}\n\n`)
                                  }}
                                >
                                  <Quote size={13} aria-hidden="true" />
                                  <span>引用</span>
                                </button>
                                <button
                                  type="button"
                                  className="scenario-turn-action-btn"
                                  onClick={() =>
                                    setKbDraft({
                                      title: `${currentTitle} · 结论沉淀`,
                                      content: parsed.copyText,
                                      sourceRef: `${activeThreadKey}:${msg.id}`,
                                    })
                                  }
                                >
                                  <BookmarkPlus size={13} aria-hidden="true" />
                                  <span>沉淀知识</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              className={`scenario-turn-action-btn${isPinned ? ' is-pinned' : ''}`}
                              onClick={() =>
                                handleTogglePin(
                                  msg,
                                  parsed.copyText || msg.content
                                )
                              }
                            >
                              <Pin size={13} aria-hidden="true" />
                              <span>{isPinned ? '已收藏' : '收藏'}</span>
                            </button>
                            {retryPrompt && !sending && !hasActiveTask && (
                              <Popover
                                trigger="click"
                                placement="top"
                                open={retryPopoverMsgId === msg.id}
                                onOpenChange={(next) =>
                                  setRetryPopoverMsgId(next ? msg.id : null)
                                }
                                content={
                                  <div className="scenario-retry-menu">
                                    {retryEngines.map((eng) => {
                                      const isAlert =
                                        engineHealthMap?.get?.(eng)?.state ===
                                        'alert'
                                      return (
                                        <button
                                          key={eng}
                                          type="button"
                                          className="scenario-retry-item"
                                          onClick={() =>
                                            handleRetryWithEngine(
                                              eng,
                                              retryPrompt
                                            )
                                          }
                                        >
                                          <AgentToolIcon tool={eng} size={13} />
                                          <span>
                                            用 {formatToolLabel(eng)} 重试
                                          </span>
                                          {isAlert && (
                                            <span
                                              className="scenario-retry-alert-dot"
                                              title="该引擎近期有异常记录"
                                            />
                                          )}
                                        </button>
                                      )
                                    })}
                                  </div>
                                }
                              >
                                <button
                                  type="button"
                                  className="scenario-turn-action-btn"
                                >
                                  <RefreshCw size={13} aria-hidden="true" />
                                  <span>换引擎重试</span>
                                </button>
                              </Popover>
                            )}
                            {task && !task.workflowTemplateKey && (
                              <button
                                type="button"
                                className="scenario-turn-action-btn"
                                onClick={() =>
                                  setContinueTask({
                                    id: task.id,
                                    title: task.title,
                                  })
                                }
                              >
                                <CornerDownLeft size={13} aria-hidden="true" />
                                <span>基于此继续</span>
                              </button>
                            )}
                            {task && onOpenTask && (
                              <button
                                type="button"
                                className="scenario-turn-action-btn"
                                onClick={() => onOpenTask(task.id)}
                              >
                                <ExternalLink size={13} aria-hidden="true" />
                                <span>
                                  任务详情
                                  {task.artifactCount > 0
                                    ? ` · ${task.artifactCount}`
                                    : ''}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
              {(!isNearTop || !isNearBottom) && messages.length >= 3 && (
                <div
                  className="scenario-scroll-dock"
                  role="group"
                  aria-label="对话滚动导航"
                >
                  {!isNearTop && (
                    <button
                      type="button"
                      className="scroll-dock-btn"
                      aria-label="回到顶部"
                      title="回到顶部"
                      onClick={handleJumpToTop}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                    </button>
                  )}
                  {!isNearBottom && (
                    <button
                      type="button"
                      className="scroll-dock-btn"
                      aria-label={
                        hasActiveTask ? '有新进展 · 回到底部' : '回到底部'
                      }
                      title={hasActiveTask ? '有新进展 · 回到底部' : '回到底部'}
                      onClick={handleJumpToBottom}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                      {hasActiveTask && (
                        <span
                          className="scroll-dock-btn-dot"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 底部持续输入框 */}
            <ScenarioComposer
              value={draftInput}
              onChange={setDraftInput}
              onSend={handleSend}
              sending={sending}
              placeholder={thread?.placeholder || ''}
              selectedTool={selectedTool}
              onToolChange={setSelectedTool}
              engineHealthMap={engineHealthMap}
              selectedMode={isReadOnlyLocked ? 'readonly' : selectedMode}
              onModeChange={(next) => {
                if (!isReadOnlyLocked) setSelectedMode(next)
              }}
              requiresConfirmation={requiresConfirmation}
              onRequiresConfirmationChange={setRequiresConfirmation}
              selectedProjectId={selectedProjectId}
              onProjectChange={setSelectedProjectId}
              isProjectThread={activeThreadKey.startsWith('project:')}
              currentTitle={currentTitle}
              activeProjectName={
                selectableProjects.find((p) => p.id === selectedProjectId)
                  ?.name ||
                thread?.projectName ||
                ''
              }
              agents={agents}
              projects={selectableProjects}
              workflowTemplates={workflowTemplates}
              quickActions={currentQuickActions}
              tasks={tasks}
              continueTask={continueTask}
              onContinueTaskChange={setContinueTask}
              attachedFiles={attachedFiles}
              onAttachedFilesChange={setAttachedFiles}
              skills={installedSkills}
              selectedSkills={selectedSkills}
              onSelectedSkillsChange={setSelectedSkills}
              overrideAgentSlug={overrideAgentSlug}
              onOverrideAgentChange={setOverrideAgentSlug}
              overrideWorkflowKey={overrideWorkflowKey}
              onOverrideWorkflowChange={setOverrideWorkflowKey}
              isOpsScenario={isOpsScenario}
              onOpenK8sPanel={() => setK8sPanelOpen(true)}
              onQuickAction={handleQuickAction}
              contextTurns={Math.min(messages.length, 6)}
              maxContextTurns={6}
              isRunning={hasActiveTask}
              onCancelActive={activeRunningTask ? handleCancelActiveTask : null}
              cancelling={cancellingTask}
              queuedMessage={queuedMessage}
              onCancelQueued={() => setQueuedMessage('')}
              onEditQueued={() => {
                setDraftInput(queuedMessage)
                setQueuedMessage('')
              }}
              lastUserPrompt={lastUserPrompt}
            />
          </>
        )}
      </div>

      {/* 右栏：可拖拽分栏工作台（概览 / 文件 / Git / 交付物 / 终端 / 浏览器） */}
      <ConversationWorkbench
        open={inspectorOpen}
        onToggleOpen={() => setInspectorOpen((prev) => !prev)}
        width={workbenchWidth}
        onWidthChange={setWorkbenchWidth}
        activeTab={workbenchTab}
        onTabChange={setWorkbenchTab}
        projectId={selectedProjectId || activeLocalRun?.projectId || undefined}
        projectKey={activeProject?.key || undefined}
        projectName={activeProject?.name || thread?.projectName || ''}
        runId={
          isLocalRunThread
            ? activeLocalRun?.runId
            : activeRunningTask?.latestRunId ||
              tasks[0]?.latestRunId ||
              undefined
        }
        taskId={
          isLocalRunThread
            ? activeLocalRun?.taskId || undefined
            : activeRunningTask?.id || tasks[0]?.id || undefined
        }
        gitChangedCount={activeProject?.changedCount || 0}
        refreshNonce={workbenchRefreshNonce}
        selectedArtifact={selectedWorkbenchArtifact}
        onSelectArtifact={setSelectedWorkbenchArtifact}
        onInsertFile={(file) => {
          if (isLocalRunThread) {
            setLocalRunAttachedFile(file)
            return
          }
          setAttachedFiles((prev) =>
            prev.some((item) => item.path === file.path)
              ? prev
              : [...prev, file]
          )
        }}
        onSendPromptToChat={(prompt) => {
          if (isLocalRunThread) {
            setLocalRunDraft(prompt)
          } else {
            setDraftInput(prompt)
          }
        }}
        onSaveKnowledge={(draft) => {
          setKbDraft(draft)
        }}
        overviewLabel="概览"
        overviewSlot={
          <div className="scenario-inspector-inner">
            <div className="scenario-inspector-head">
              <Flex align="flex-start" justify="space-between" gap={8}>
                <Flex align="center" gap={10} style={{ minWidth: 0 }}>
                  <span
                    className={`scenario-icon-badge is-lg ${
                      activeScenario
                        ? `icon-${activeScenario.icon || 'sparkles'}`
                        : 'is-project'
                    }`}
                  >
                    {activeScenario ? (
                      renderScenarioIcon(activeScenario.icon, 20)
                    ) : (
                      <FolderGit2 size={20} aria-hidden="true" />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <strong className="scenario-inspector-title">
                      {currentTitle}
                    </strong>
                    <p className="scenario-inspector-desc">{currentSubtitle}</p>
                  </div>
                </Flex>
                {activeScenario && (
                  <Tooltip title="编辑场景配置">
                    <Button
                      size="small"
                      type="text"
                      aria-label="编辑场景配置"
                      icon={<Settings size={15} />}
                      onClick={(e) => handleOpenEdit(activeScenario, e)}
                    />
                  </Tooltip>
                )}
              </Flex>
            </div>

            <div className="scenario-inspector-scroll">
              <div className="scenario-inspector-section">
                <div className="scenario-section-label">事项</div>
                {tasks.length === 0 ? (
                  <div className="scenario-empty-tasks">
                    <strong>还没有事项</strong>
                    <p>
                      当「{currentTitle}
                      」为你接手任务时，会在这里显示它正在做什么，以及需要你做什么。
                    </p>
                  </div>
                ) : (
                  <div className="scenario-inspector-task-list">
                    {tasks.map((task) => {
                      const meta = TASK_STATUS_META[task.status] || {
                        label: task.status,
                        color: 'default',
                      }
                      return (
                        <div key={task.id} className="scenario-inspector-task">
                          <Flex justify="space-between" align="center" gap={6}>
                            <strong className="scenario-inspector-task-title">
                              {task.title}
                            </strong>
                            <Tag color={meta.color} style={{ margin: 0 }}>
                              {meta.label}
                            </Tag>
                          </Flex>
                          {task.latestSummary && (
                            <span className="scenario-inspector-task-sub">
                              {task.latestSummary}
                            </span>
                          )}
                          <Flex gap={6} style={{ marginTop: 6 }}>
                            {!task.workflowTemplateKey && (
                              <Button
                                size="small"
                                onClick={() =>
                                  setContinueTask({
                                    id: task.id,
                                    title: task.title,
                                  })
                                }
                              >
                                续跑
                              </Button>
                            )}
                            {onOpenTask && (
                              <Button
                                size="small"
                                type="link"
                                style={{ padding: 0 }}
                                onClick={() => onOpenTask(task.id)}
                              >
                                查看详情
                              </Button>
                            )}
                          </Flex>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="scenario-inspector-section">
                <div className="scenario-section-label">快捷执行</div>
                {currentQuickActions.length === 0 ? (
                  <p
                    className="scenario-empty-hint"
                    style={{ padding: '4px 0' }}
                  >
                    点击上方齿轮图标可为该场景添加快捷动作。
                  </p>
                ) : (
                  <div className="scenario-quick-list">
                    {currentQuickActions.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        className="scenario-quick-item"
                        onClick={() => handleQuickAction(action)}
                      >
                        <span>{action.label}</span>
                        <ChevronRight size={13} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}

                {isOpsScenario && onOpenOpsPresets && (
                  <Button
                    size="small"
                    block
                    style={{ marginTop: 10 }}
                    onClick={onOpenOpsPresets}
                  >
                    管理集群预设
                  </Button>
                )}
              </div>
            </div>
          </div>
        }
      />

      {/* 抽屉：查看 / 编辑 / 新建场景 */}
      <ScenarioEditorDrawer
        open={editorOpen}
        scenario={editingScenario}
        agents={agents}
        projects={workspaceProjects}
        workflowTemplates={workflowTemplates}
        saving={savingScenario}
        deleting={deletingScenario}
        onClose={() => {
          setEditorOpen(false)
          setEditingScenario(null)
        }}
        onSave={handleSaveScenario}
        onDelete={handleDeleteScenario}
      />

      {/* 抽屉：完整的 K8s 运维快启工作台 */}
      <Drawer
        open={k8sPanelOpen}
        title="K8s 运维快启面板"
        size={k8sDrawerWidth}
        onClose={() => setK8sPanelOpen(false)}
        destroyOnHidden
      >
        <RunbookCenter
          onOpenSidebar={onOpenSidebar}
          onOpenOpsPresets={() => {
            setK8sPanelOpen(false)
            onOpenOpsPresets?.()
          }}
          openRunbookId={openRunbookId}
          onOpenRunbookHandled={onOpenRunbookHandled}
          onOpenTask={(taskId) => {
            setK8sPanelOpen(false)
            onOpenTask?.(taskId)
          }}
        />
      </Drawer>

      {/* 抽屉：按模板参数表单执行 */}
      <Drawer
        open={paramDrawerOpen}
        title={`填参运行 · ${currentTitle}`}
        size={480}
        onClose={() => setParamDrawerOpen(false)}
        footer={
          <Flex justify="flex-end" gap={8}>
            <Button onClick={() => setParamDrawerOpen(false)}>取消</Button>
            <Button
              type="primary"
              loading={sending}
              onClick={() => void handleSubmitParamDrawer()}
            >
              {requiresConfirm ? '下一步：确认执行' : '立即派发'}
            </Button>
          </Flex>
        }
      >
        <div className="scenario-param-drawer">
          {templateParams.map((param) => (
            <div key={param.key} className="scenario-param-field">
              <label htmlFor={`sc-param-${param.key}`}>
                {param.label}
                {param.required && (
                  <span className="scenario-param-req">*</span>
                )}
              </label>
              {param.type === 'textarea' ? (
                <Input.TextArea
                  id={`sc-param-${param.key}`}
                  rows={3}
                  placeholder={param.placeholder}
                  value={paramValues[param.key] || ''}
                  onChange={(e) =>
                    setParamValues((prev) => ({
                      ...prev,
                      [param.key]: e.target.value,
                    }))
                  }
                />
              ) : param.type === 'select' ? (
                <Select
                  id={`sc-param-${param.key}`}
                  style={{ width: '100%' }}
                  placeholder={param.placeholder || '请选择'}
                  value={paramValues[param.key] || undefined}
                  options={(param.options || []).map((opt) => ({
                    value: opt,
                    label: opt,
                  }))}
                  onChange={(val) =>
                    setParamValues((prev) => ({ ...prev, [param.key]: val }))
                  }
                />
              ) : (
                <Input
                  id={`sc-param-${param.key}`}
                  placeholder={param.placeholder}
                  value={paramValues[param.key] || ''}
                  onChange={(e) =>
                    setParamValues((prev) => ({
                      ...prev,
                      [param.key]: e.target.value,
                    }))
                  }
                />
              )}
            </div>
          ))}
          <div className="scenario-param-field">
            <label htmlFor="sc-param-extra">补充要求（可选）</label>
            <Input.TextArea
              id="sc-param-extra"
              rows={2}
              placeholder="可在模板指令基础上补充限制或重点"
              value={paramExtraNote}
              onChange={(e) => setParamExtraNote(e.target.value)}
            />
          </div>
          <div className="scenario-confirm-preview">
            <div className="scenario-confirm-preview-label">指令预览</div>
            <pre>
              {previewRenderedPrompt(
                paramBasePrompt,
                paramValues,
                paramExtraNote
              )}
            </pre>
          </div>
        </div>
      </Drawer>

      {/* 弹窗：二次确认护栏 */}
      <Modal
        open={Boolean(confirmPayload)}
        title="执行前二次确认"
        okText="确认派发"
        cancelText="取消"
        confirmLoading={sending}
        onCancel={() => setConfirmPayload(null)}
        onOk={async () => {
          const payload = confirmPayload
          setConfirmPayload(null)
          if (!payload) return
          await dispatchMessage({
            text: payload.text,
            actionLabel: payload.actionLabel,
            parameterValues: payload.parameterValues,
            confirmed: true,
            clearDraft: payload.clearDraft,
            hasFiles: payload.hasFiles,
          })
        }}
      >
        {confirmPayload && (
          <div className="scenario-confirm-body">
            <Alert
              type="warning"
              showIcon
              title={
                templateConfig.confirmNotice ||
                '该场景启用了二次确认护栏，请核对目标与指令内容后再派发。'
              }
            />
            <div className="scenario-confirm-meta">
              <span>场景：{currentTitle}</span>
              <span>引擎：{formatToolLabel(selectedTool)}</span>
              <span>
                项目：
                {selectableProjects.find((p) => p.id === selectedProjectId)
                  ?.name ||
                  thread?.projectName ||
                  '未指定'}
              </span>
            </div>
            <div className="scenario-confirm-preview">
              <div className="scenario-confirm-preview-label">即将执行</div>
              <pre>{confirmPayload.previewText}</pre>
            </div>
          </div>
        )}
      </Modal>

      <SaveKnowledgeModal
        open={Boolean(kbDraft)}
        initialTitle={kbDraft?.title || ''}
        initialContent={kbDraft?.content || ''}
        initialProjectKey={
          selectableProjects.find((p) => p.id === selectedProjectId)?.key || ''
        }
        projects={selectableProjects}
        sourceType="scenario-reply"
        sourceRef={kbDraft?.sourceRef || activeThreadKey}
        onClose={() => setKbDraft(null)}
      />
    </section>
  )
}

export default ScenarioWorkspace
