import { useEffect, useMemo, useRef, useState } from 'react'

import {
  Alert,
  Button,
  Drawer,
  Flex,
  Input,
  Popconfirm,
  Tag,
  Tooltip,
} from 'antd'
import {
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
  Menu,
  PanelRight,
  Plus,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import RunbookCenter from 'src/components/RunbookCenter/RunbookCenter'

import ScenarioComposer from './ScenarioComposer'
import ScenarioEditorDrawer from './ScenarioEditorDrawer'
import {
  formatSyncSourceLabel,
  parseAssistantReply,
  shouldClampMarkdown,
} from './scenarioMessageFormat'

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
        readOnly
        builtin
        sortOrder
        lastMessagePreview
        lastActivityAt
        activeTaskCount
        createdAt
        updatedAt
      }
      projectThreads {
        projectId
        projectKey
        projectName
        defaultBranch
        gitValid
        threadKey
        lastMessagePreview
        lastActivityAt
        activeTaskCount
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

const formatRelativeTime = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin < 1) return '刚刚'
  if (diffMin < 60) return `${diffMin}分钟`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}小时`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return `${diffDay}天`
  return `${date.getMonth() + 1}/${date.getDate()}`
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
  onOpenSidebar,
  onOpenOpsPresets,
  openRunbookId = null,
  onOpenRunbookHandled,
  onOpenTask,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeThreadKey, setActiveThreadKey] = useState('scenario:main-chat')
  const [draftInput, setDraftInput] = useState('')
  const [selectedTool, setSelectedTool] = useState('codex')
  const [selectedMode, setSelectedMode] = useState('auto')
  const [selectedProjectId, setSelectedProjectId] = useState(undefined)
  const [continueTask, setContinueTask] = useState(null)
  const [attachedFiles, setAttachedFiles] = useState([])
  const [overrideAgentSlug, setOverrideAgentSlug] = useState(null)
  const [overrideWorkflowKey, setOverrideWorkflowKey] = useState(null)
  const [errorBanner, setErrorBanner] = useState('')
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingScenario, setEditingScenario] = useState(null)
  const [k8sPanelOpen, setK8sPanelOpen] = useState(false)
  const [k8sDrawerWidth, setK8sDrawerWidth] = useState('min(1080px, 92vw)')
  const [expandedTaskOutputs, setExpandedTaskOutputs] = useState({})
  const [expandedReports, setExpandedReports] = useState({})
  const [copiedMsgId, setCopiedMsgId] = useState(null)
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

  const scenarios = useMemo(
    () => workspaceData?.scenarioWorkspace?.scenarios || [],
    [workspaceData]
  )
  const projectThreads = useMemo(
    () => workspaceData?.scenarioWorkspace?.projectThreads || [],
    [workspaceData]
  )
  const workspaceProjects = useMemo(
    () => workspaceData?.workspaceProjects || [],
    [workspaceData]
  )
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

  const activeScenario = useMemo(() => {
    if (!activeThreadKey.startsWith('scenario:')) return null
    const targetKey = activeThreadKey.slice('scenario:'.length)
    return scenarios.find((item) => item.key === targetKey) || null
  }, [scenarios, activeThreadKey])

  useEffect(() => {
    if (activeScenario) {
      setSelectedTool(activeScenario.defaultTool || 'codex')
      setSelectedMode(activeScenario.readOnly ? 'readonly' : 'auto')
      setSelectedProjectId(activeScenario.defaultProjectId || undefined)
    } else if (activeThreadKey.startsWith('project:')) {
      setSelectedProjectId(activeThreadKey.slice('project:'.length))
      setSelectedMode('readonly')
    }
    setContinueTask(null)
    setAttachedFiles([])
    setOverrideAgentSlug(null)
    setOverrideWorkflowKey(null)
    setErrorBanner('')
  }, [activeThreadKey, activeScenario?.id])

  const {
    data: threadData,
    loading: threadLoading,
    refetch: refetchThread,
  } = useQuery(SCENARIO_THREAD_QUERY, {
    variables: { threadKey: activeThreadKey, limit: 80 },
    skip: !activeThreadKey,
    fetchPolicy: 'cache-and-network',
  })

  const thread = threadData?.scenarioThread || null
  const hasActiveTask = Boolean(
    thread?.tasks?.some((item) => ACTIVE_STATUS_SET.has(item.status))
  )

  useEffect(() => {
    if (!hasActiveTask || !activeThreadKey) return undefined
    const timer = setInterval(() => {
      void refetchThread()
      void refetchWorkspace()
    }, 3000)
    return () => clearInterval(timer)
  }, [hasActiveTask, activeThreadKey, refetchThread, refetchWorkspace])

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [thread?.messages?.length, activeThreadKey])

  const [saveScenarioMutation, { loading: savingScenario }] =
    useMutation(SAVE_SCENARIO)
  const [deleteScenarioMutation, { loading: deletingScenario }] =
    useMutation(DELETE_SCENARIO)
  const [sendMessageMutation, { loading: sending }] = useMutation(
    SEND_SCENARIO_MESSAGE
  )
  const [clearThreadMutation] = useMutation(CLEAR_SCENARIO_THREAD)

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return scenarios
    return scenarios.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.lastMessagePreview || '').toLowerCase().includes(q)
    )
  }, [scenarios, searchQuery])

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return projectThreads
    return projectThreads.filter(
      (item) =>
        item.projectName.toLowerCase().includes(q) ||
        item.defaultBranch.toLowerCase().includes(q)
    )
  }, [projectThreads, searchQuery])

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

  const handleSend = async (overrideContent, actionLabel = null) => {
    const rawText = (overrideContent ?? draftInput).trim()
    const hasFiles = overrideContent === undefined && attachedFiles.length > 0
    if ((!rawText && !hasFiles) || sending) return
    const fileAppendix = hasFiles
      ? `\n\n附件文件：\n${attachedFiles.map((f) => `- ${f.path}`).join('\n')}`
      : ''
    const text = hasFiles
      ? `${rawText || '请结合以下本地文件进行分析处理：'}${fileAppendix}`
      : rawText
    setErrorBanner('')
    if (overrideContent === undefined) {
      setDraftInput('')
    }
    const readOnly = selectedMode === 'readonly'
    const mode = selectedMode === 'plan' ? 'plan' : 'auto'
    try {
      await sendMessageMutation({
        variables: {
          input: {
            threadKey: activeThreadKey,
            content: text,
            tool: selectedTool,
            agentSlug: overrideAgentSlug || null,
            projectId: selectedProjectId || null,
            readOnly,
            mode,
            continueTaskId: continueTask?.id || null,
            workflowTemplateKey: overrideWorkflowKey || null,
            actionLabel,
          },
        },
      })
      setContinueTask(null)
      if (hasFiles) setAttachedFiles([])
      setOverrideAgentSlug(null)
      setOverrideWorkflowKey(null)
      await Promise.all([refetchThread(), refetchWorkspace()])
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : '发送执行失败')
      if (overrideContent === undefined) setDraftInput(rawText)
    }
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
      void handleSend(action.prompt, action.label)
    }
  }

  const handleClearThread = async () => {
    setErrorBanner('')
    try {
      await clearThreadMutation({ variables: { threadKey: activeThreadKey } })
      setContinueTask(null)
      await Promise.all([refetchThread(), refetchWorkspace()])
    } catch (error) {
      setErrorBanner(error instanceof Error ? error.message : '清空对话失败')
    }
  }

  const toggleOutputExpanded = (taskId) => {
    setExpandedTaskOutputs((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }))
  }

  const currentTitle = thread?.title || activeScenario?.name || '场景工作台'
  const currentSubtitle =
    thread?.subtitle || activeScenario?.description || '持续对话与受控执行'
  const messages = thread?.messages || []
  const tasks = thread?.tasks || []

  return (
    <section
      ref={workspaceRef}
      className={`scenario-workspace ${inspectorOpen ? '' : 'is-inspector-collapsed'}`}
      aria-label="场景工作台"
    >
      {/* 左栏：场景列表 + 项目列表 */}
      <aside
        ref={scenarioSidebarRef}
        className="scenario-sidebar"
        aria-label="场景与项目列表"
      >
        <div className="scenario-sidebar-head">
          <button
            type="button"
            className="mobile-menu"
            onClick={onOpenSidebar}
            aria-label="打开导航"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <Input
            size="small"
            allowClear
            prefix={<Search size={13} aria-hidden="true" />}
            placeholder="搜索场景或项目"
            aria-label="搜索场景或项目"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Tooltip title="新建场景">
            <Button
              size="small"
              type="text"
              aria-label="新建场景"
              icon={<Plus size={16} />}
              onClick={handleOpenCreate}
            />
          </Tooltip>
        </div>

        <div className="scenario-sidebar-scroll">
          <div className="scenario-group-header">
            <span>场景</span>
            <button
              type="button"
              className="scenario-group-add"
              onClick={handleOpenCreate}
              aria-label="添加自定义场景"
            >
              <Plus size={13} aria-hidden="true" />
            </button>
          </div>

          {workspaceLoading && scenarios.length === 0 ? (
            <p className="scenario-empty-hint">正在加载场景…</p>
          ) : filteredScenarios.length === 0 ? (
            <p className="scenario-empty-hint">没有匹配的场景。</p>
          ) : (
            <div className="scenario-list">
              {filteredScenarios.map((scenario) => {
                const threadKey = `scenario:${scenario.key}`
                const active = activeThreadKey === threadKey
                return (
                  <div
                    key={scenario.id}
                    className={`scenario-list-item ${active ? 'is-active' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveThreadKey(threadKey)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setActiveThreadKey(threadKey)
                      }
                    }}
                  >
                    <span
                      className={`scenario-icon-badge icon-${scenario.icon || 'sparkles'}`}
                    >
                      {renderScenarioIcon(scenario.icon, 16)}
                    </span>
                    <div className="scenario-list-meta">
                      <div className="scenario-list-title-row">
                        <strong className="scenario-list-title">
                          {scenario.name}
                        </strong>
                        <span className="scenario-list-time">
                          {formatRelativeTime(scenario.lastActivityAt)}
                        </span>
                      </div>
                      <span className="scenario-list-preview">
                        {scenario.lastMessagePreview ||
                          scenario.description ||
                          '点击开始对话'}
                      </span>
                    </div>
                    {scenario.activeTaskCount > 0 && (
                      <span
                        className="scenario-active-dot"
                        title={`${scenario.activeTaskCount} 个进行中事项`}
                      />
                    )}
                    <button
                      type="button"
                      className="scenario-item-edit"
                      aria-label={`查看或编辑场景 ${scenario.name}`}
                      onClick={(e) => handleOpenEdit(scenario, e)}
                    >
                      <Settings size={13} aria-hidden="true" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          <div className="scenario-group-header" style={{ marginTop: 18 }}>
            <span>项目</span>
          </div>
          {filteredProjects.length === 0 ? (
            <p className="scenario-empty-hint">暂无工作区项目。</p>
          ) : (
            <div className="scenario-list">
              {filteredProjects.map((project) => {
                const active = activeThreadKey === project.threadKey
                return (
                  <button
                    key={project.projectId}
                    type="button"
                    className={`scenario-list-item ${active ? 'is-active' : ''}`}
                    onClick={() => setActiveThreadKey(project.threadKey)}
                  >
                    <span className="scenario-icon-badge is-project">
                      <FolderGit2 size={15} aria-hidden="true" />
                    </span>
                    <div className="scenario-list-meta">
                      <div className="scenario-list-title-row">
                        <strong className="scenario-list-title">
                          {project.projectName}
                        </strong>
                        <span className="scenario-list-time">
                          {formatRelativeTime(project.lastActivityAt)}
                        </span>
                      </div>
                      <span className="scenario-list-preview">
                        {project.lastMessagePreview || project.defaultBranch}
                      </span>
                    </div>
                    {project.activeTaskCount > 0 && (
                      <span
                        className="scenario-active-dot"
                        title={`${project.activeTaskCount} 个进行中事项`}
                      />
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </aside>

      {/* 中栏：对话式持续执行区 */}
      <div className="scenario-chat-stage">
        <header className="scenario-stage-header">
          <div className="scenario-stage-heading">
            <strong>{currentTitle}</strong>
            <span className="scenario-stage-subtitle">{currentSubtitle}</span>
          </div>
          <Flex gap={6} align="center" wrap="wrap">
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

        <div className="scenario-messages">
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
              messages.map((msg) => {
                const isUser = msg.role === 'user'
                const syncLabel = formatSyncSourceLabel(msg.source)
                if (isUser) {
                  return (
                    <div key={msg.id} className="scenario-message is-user">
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

                return (
                  <article key={msg.id} className="scenario-turn">
                    <div className="scenario-turn-header">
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
                        <span className="scenario-sync-badge">{syncLabel}</span>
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
                    ) : (
                      <div
                        className={`scenario-turn-body ${isClamped ? 'is-clamped' : ''}`}
                      >
                        <MarkdownDocument
                          content={parsed.primaryMarkdown}
                          toggle={false}
                        />
                      </div>
                    )}

                    {shouldClampMarkdown(parsed.primaryMarkdown) &&
                      !parsed.isRunningPlaceholder && (
                        <button
                          type="button"
                          className="scenario-turn-expand"
                          onClick={() => toggleOutputExpanded(msg.id)}
                        >
                          {expandedTaskOutputs[msg.id] ? '收起' : '展开全部'}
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
                            onClick={() => task && onOpenTask?.(task.id)}
                          >
                            <FileText size={12} aria-hidden="true" />
                            <span>{art.label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {parsed.routingMeta && (
                      <div className="scenario-turn-routing">
                        {parsed.routingMeta}
                      </div>
                    )}

                    {!parsed.isRunningPlaceholder && (
                      <div className="scenario-turn-actions">
                        {parsed.copyText && (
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
          selectedMode={selectedMode}
          onModeChange={setSelectedMode}
          selectedProjectId={selectedProjectId}
          onProjectChange={setSelectedProjectId}
          isProjectThread={activeThreadKey.startsWith('project:')}
          currentTitle={currentTitle}
          activeProjectName={
            workspaceProjects.find((p) => p.id === selectedProjectId)?.name ||
            thread?.projectName ||
            ''
          }
          agents={agents}
          projects={workspaceProjects}
          workflowTemplates={workflowTemplates}
          quickActions={currentQuickActions}
          tasks={tasks}
          continueTask={continueTask}
          onContinueTaskChange={setContinueTask}
          attachedFiles={attachedFiles}
          onAttachedFilesChange={setAttachedFiles}
          overrideAgentSlug={overrideAgentSlug}
          onOverrideAgentChange={setOverrideAgentSlug}
          overrideWorkflowKey={overrideWorkflowKey}
          onOverrideWorkflowChange={setOverrideWorkflowKey}
          isOpsScenario={isOpsScenario}
          onOpenK8sPanel={() => setK8sPanelOpen(true)}
          onQuickAction={handleQuickAction}
          contextTurns={Math.min(messages.length, 6)}
          maxContextTurns={6}
        />
      </div>

      {/* 右栏：场景详情、实时事项与快捷执行 */}
      {inspectorOpen && (
        <aside className="scenario-inspector" aria-label="场景事项与快捷执行">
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
                <p className="scenario-empty-hint" style={{ padding: '4px 0' }}>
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
        </aside>
      )}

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
    </section>
  )
}

export default ScenarioWorkspace
