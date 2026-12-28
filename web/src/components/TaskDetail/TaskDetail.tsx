import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import {
  Alert,
  Button,
  Card,
  Drawer,
  Flex,
  Segmented,
  Skeleton,
  Tag,
  Typography,
} from 'antd'
import {
  ArrowLeft,
  BookmarkPlus,
  Bot,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Copy,
  FileCheck2,
  FileText,
  GitBranch,
  PanelRightOpen,
  RefreshCw,
  Terminal,
  Users,
  Wrench,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import { buildResumeCommand } from 'src/components/AgentToolIcon/AgentToolIcon'
import {
  isMarkdownPath,
  languageForPath,
} from 'src/components/CodePreview/artifactTree'
import CodePreview from 'src/components/CodePreview/CodePreview'
import ConversationWorkbench, {
  loadWorkbenchWidth,
} from 'src/components/ConversationWorkbench/ConversationWorkbench'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import SaveKnowledgeModal from 'src/components/SaveKnowledgeModal/SaveKnowledgeModal'
import { COMPOSER_SKILLS_QUERY } from 'src/components/ScenarioWorkspace/promptContext'
import TaskDiffViewer from 'src/components/TaskDiffViewer/TaskDiffViewer'
import {
  describeWorkflowStage,
  WORKFLOW_STAGES,
  type WorkflowStageName,
  type WorkflowStatus,
} from 'src/components/TaskRuntimeDashboard/workflowFlow'
import { evidenceEntries } from 'src/components/TaskStageDetail/stageDetailData'
import StageDetailDrawer from 'src/components/TaskStageDetail/StageDetailDrawer'
import ThreadConversationView from 'src/components/ThreadConversation/ThreadConversationView'

import {
  formatTokenValue,
  summarizeTaskTokens,
  taskParticipants,
  taskSkills,
  type TokenCoverage,
} from './taskDetailData'

const THREAD_ASIDE_EXPAND_THRESHOLD = 1480

const PREVIEWABLE_EXTENSIONS =
  /\.(md|txt|json|ya?ml|log|tsx?|jsx?|mjs|cjs|css|html|py|sh|sql|csv)$/i

const isPreviewableFilePath = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return false
  if (trimmed.startsWith('vault://')) return true
  return PREVIEWABLE_EXTENSIONS.test(trimmed)
}

const fileBasename = (value: string) => {
  const normalized = value.replace(/\\/g, '/')
  const parts = normalized.split('/').filter(Boolean)
  return parts[parts.length - 1] || value
}

const WORKTREE_STATUS_LABEL: Record<string, string> = {
  ACTIVE: '隔离运行中/待收口',
  MERGE_CONFLICT: '合并冲突',
  MERGED_CLEANED: '已合并并清理',
  KEPT_BRANCH: '已保留分支',
  CLEANED: '已清理',
  ORPHANED: '待清理',
}

type PreviewItem = {
  kind: 'artifact' | 'plan' | 'evidence'
  id?: string
  path: string
  label: string
}

type LinkedTaskContext = {
  id: string
  planPath?: string | null
  isolationMode?: string | null
  branchName?: string | null
  worktreeStatus?: string | null
  mergedCommit?: string | null
  artifacts: Array<{
    id: string
    kind: string
    path: string
    label: string
  }>
}

const THREAD_CONTEXT_QUERY = gql`
  query TaskDetailContext($id: ID!) {
    taskRun(id: $id) {
      id
      taskId
      task {
        id
        planPath
        isolationMode
        branchName
        worktreeStatus
        mergedCommit
        artifacts {
          id
          kind
          path
          label
        }
      }
    }
  }
`

const ARTIFACT_CONTENT_QUERY = gql`
  query TaskDetailArtifactContent($id: ID!) {
    taskArtifactContent(id: $id)
  }
`

const PLAN_CONTENT_QUERY = gql`
  query TaskDetailPlanContent($taskId: ID!) {
    taskPlanContent(taskId: $taskId)
  }
`

const EVIDENCE_CONTENT_QUERY = gql`
  query TaskDetailEvidenceContent($runId: ID!, $path: String!) {
    taskRunEvidenceContent(runId: $runId, path: $path)
  }
`

const formatCompactMetric = (value: number, coverage: TokenCoverage) => {
  if (coverage === 'NONE') return '未采集'
  return new Intl.NumberFormat('zh-CN').format(value)
}

export type TaskDetailEvent = {
  id: string
  sequence: number
  eventType: string
  status?: WorkflowStatus | null
  stage: WorkflowStageName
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
export type TaskDetailTask = {
  id: string
  taskId?: string | null
  title: string
  platform: string
  externalReference?: string | null
  primaryAgent: string
  projectKey?: string | null
  status: WorkflowStatus
  currentStage: WorkflowStageName
  summary?: string | null
  version: number
  threadTurnCount?: number | null
  threadTotalTokens?: number | null
  startedAt: string
  updatedAt: string
  completedAt?: string | null
  events: TaskDetailEvent[]
}
const STATUS_LABEL: Record<WorkflowStatus, string> = {
  QUEUED: '排队中',
  RUNNING: '进行中',
  WAITING_CONFIRMATION: '待确认',
  COMPLETED: '已完成',
  FAILED: '失败',
  CANCELLED: '已取消',
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value))

const stageLabel = (stage: WorkflowStageName) =>
  WORKFLOW_STAGES.find((item) => item.value === stage)?.label || stage

const statusTone = (status: WorkflowStatus) =>
  status === 'COMPLETED'
    ? 'completed'
    : status === 'RUNNING'
      ? 'running'
      : status === 'WAITING_CONFIRMATION'
        ? 'waiting'
        : status === 'FAILED'
          ? 'failed'
          : status === 'CANCELLED'
            ? 'cancelled'
            : 'queued'

const DetailEmpty = ({ children }: { children: ReactNode }) => (
  <span className="task-detail-empty">{children}</span>
)

const REFRESH_RUN = gql`
  mutation RefreshRun($runId: ID!) {
    refreshRun(runId: $runId) {
      id
      status
    }
  }
`

const CONTINUE_RUN_SESSION = gql`
  mutation ContinueRunSession(
    $runId: ID!
    $prompt: String!
    $readOnly: Boolean
  ) {
    continueRunSession(runId: $runId, prompt: $prompt, readOnly: $readOnly) {
      id
      status
    }
  }
`

const CANCEL_TASK_FROM_DETAIL = gql`
  mutation CancelTaskFromDetail($id: ID!) {
    cancelTask(id: $id) {
      id
      status
    }
  }
`

export const TaskDetail = ({
  task,
  onBack,
  onRefresh,
  backLabel = '返回运行记录',
}: {
  task: TaskDetailTask
  onBack?: () => void
  onRefresh?: () => void
  backLabel?: string
}) => {
  const [refreshRun, { loading: refreshing }] = useMutation(REFRESH_RUN)
  const [continueRunSession] = useMutation(CONTINUE_RUN_SESSION)
  const [cancelTask] = useMutation(CANCEL_TASK_FROM_DETAIL)
  const canRefresh = ['RUNNING', 'QUEUED'].includes(task.status)
  const isRunning = canRefresh
  const [detailMode, setDetailMode] = useState<'thread' | 'stages'>('thread')
  const [openStage, setOpenStage] = useState<WorkflowStageName | null>(null)
  const [copiedCmd, setCopiedCmd] = useState(false)
  const [activePreview, setActivePreview] = useState<PreviewItem | null>(null)
  const [previewMode, setPreviewMode] = useState<'preview' | 'source'>(
    'preview'
  )
  const [diffDrawerOpen, setDiffDrawerOpen] = useState(false)
  const [kbModalDraft, setKbModalDraft] = useState<{
    title: string
    content: string
    sourceType: string
    sourceRef: string
  } | null>(null)
  const threadLayoutRef = useRef<HTMLDivElement | null>(null)
  const prevNarrowRef = useRef<boolean | null>(null)
  const [isNarrowThreadLayout, setIsNarrowThreadLayout] = useState(false)
  const [asideUserOverride, setAsideUserOverride] = useState<boolean | null>(
    null
  )
  const [workbenchTab, setWorkbenchTab] = useState('overview')
  const [workbenchWidth, setWorkbenchWidth] = useState(() =>
    loadWorkbenchWidth(420)
  )
  const [selectedWorkbenchArtifact, setSelectedWorkbenchArtifact] =
    useState<PreviewItem | null>(null)
  const [externalDraft, setExternalDraft] = useState('')
  const [workbenchRefreshNonce, setWorkbenchRefreshNonce] = useState(0)
  const prevRunningRef = useRef(isRunning)
  const asideOpen = asideUserOverride ?? !isNarrowThreadLayout

  useEffect(() => {
    const wasRunning = prevRunningRef.current
    prevRunningRef.current = isRunning
    if (wasRunning && !isRunning) {
      setWorkbenchRefreshNonce((prev) => prev + 1)
    }
  }, [isRunning])

  const { data: contextData } = useQuery<{
    taskRun?: { task?: LinkedTaskContext | null } | null
  }>(THREAD_CONTEXT_QUERY, {
    variables: { id: task.id },
    skip: !task.id,
    fetchPolicy: 'cache-and-network',
  })
  const linkedTask = contextData?.taskRun?.task ?? null

  const { data: skillsData } = useQuery<{ installedSkills?: unknown[] }>(
    COMPOSER_SKILLS_QUERY,
    { fetchPolicy: 'cache-first' }
  )
  const installedSkills = skillsData?.installedSkills || []

  const {
    data: artifactData,
    loading: artifactLoading,
    error: artifactError,
  } = useQuery<{ taskArtifactContent: string }>(ARTIFACT_CONTENT_QUERY, {
    variables: { id: activePreview?.id },
    skip: activePreview?.kind !== 'artifact' || !activePreview?.id,
    fetchPolicy: 'cache-first',
  })

  const {
    data: planData,
    loading: planLoading,
    error: planError,
  } = useQuery<{ taskPlanContent: string }>(PLAN_CONTENT_QUERY, {
    variables: { taskId: linkedTask?.id },
    skip: activePreview?.kind !== 'plan' || !linkedTask?.id,
    fetchPolicy: 'cache-first',
  })

  const {
    data: evidenceData,
    loading: evidenceLoading,
    error: evidenceError,
  } = useQuery<{ taskRunEvidenceContent: string }>(EVIDENCE_CONTENT_QUERY, {
    variables: { runId: task.id, path: activePreview?.path },
    skip: activePreview?.kind !== 'evidence' || !activePreview?.path,
    fetchPolicy: 'cache-first',
  })

  const previewLoading =
    activePreview?.kind === 'artifact'
      ? artifactLoading
      : activePreview?.kind === 'plan'
        ? planLoading
        : activePreview?.kind === 'evidence'
          ? evidenceLoading
          : false
  const previewError =
    activePreview?.kind === 'artifact'
      ? artifactError
      : activePreview?.kind === 'plan'
        ? planError
        : activePreview?.kind === 'evidence'
          ? evidenceError
          : undefined
  const previewContent =
    activePreview?.kind === 'artifact'
      ? (artifactData?.taskArtifactContent ?? '')
      : activePreview?.kind === 'plan'
        ? (planData?.taskPlanContent ?? '')
        : activePreview?.kind === 'evidence'
          ? (evidenceData?.taskRunEvidenceContent ?? '')
          : ''

  useEffect(() => {
    if (detailMode !== 'thread') return
    const el = threadLayoutRef.current
    if (!el) return

    const updateLayout = () => {
      const nextNarrow = el.clientWidth < THREAD_ASIDE_EXPAND_THRESHOLD
      if (nextNarrow !== prevNarrowRef.current) {
        setIsNarrowThreadLayout(nextNarrow)
        if (prevNarrowRef.current !== null) {
          setAsideUserOverride(null)
        }
        prevNarrowRef.current = nextNarrow
      }
    }

    updateLayout()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateLayout)
    observer.observe(el)
    return () => observer.disconnect()
  }, [detailMode])
  const resumeInfo = buildResumeCommand(task.platform, task.externalReference)
  const canContinueInApp =
    Boolean(task.taskId) ||
    task.platform === 'codex' ||
    task.platform === 'antigravity' ||
    task.platform === 'deepseek-harness'
  const copyableResumeCmd = resumeInfo?.command || ''
  const handleCopyResumeCmd = async () => {
    if (!copyableResumeCmd) return
    try {
      await navigator.clipboard.writeText(copyableResumeCmd)
      setCopiedCmd(true)
      window.setTimeout(() => setCopiedCmd(false), 1800)
    } catch {
      // 剪贴板不可用时静默忽略
    }
  }
  const orderedEvents = [...task.events].sort(
    (left, right) => left.sequence - right.sequence
  )
  const participants = taskParticipants(task.primaryAgent, orderedEvents)
  const skills = taskSkills(orderedEvents)
  const tokens = summarizeTaskTokens(orderedEvents)
  const hasPartialTokens = [
    tokens.input.coverage,
    tokens.output.coverage,
    tokens.cached.coverage,
  ].includes('PARTIAL')
  const evidence = useMemo(
    () =>
      orderedEvents.flatMap((event) =>
        evidenceEntries(event.evidence).map((item) => ({
          eventId: event.id,
          sequence: event.sequence,
          value: item,
        }))
      ),
    [orderedEvents]
  )
  const previewItems = useMemo<PreviewItem[]>(() => {
    const items: PreviewItem[] = []
    const seenPaths = new Set<string>()
    const addItem = (item: PreviewItem) => {
      const normalized = item.path.trim()
      if (!normalized || seenPaths.has(normalized)) return
      seenPaths.add(normalized)
      items.push({ ...item, path: normalized })
    }

    if (linkedTask?.planPath) {
      addItem({
        kind: 'plan',
        path: linkedTask.planPath,
        label: '执行方案',
      })
    }
    for (const artifact of linkedTask?.artifacts ?? []) {
      if (artifact.kind === 'url') continue
      addItem({
        kind: 'artifact',
        id: artifact.id,
        path: artifact.path,
        label: artifact.label || fileBasename(artifact.path),
      })
    }
    for (const entry of evidence) {
      if (!isPreviewableFilePath(entry.value)) continue
      addItem({
        kind: 'evidence',
        path: entry.value,
        label: fileBasename(entry.value),
      })
    }
    return items
  }, [evidence, linkedTask])
  const hasGitDiff = Boolean(
    linkedTask &&
    (linkedTask.isolationMode === 'worktree' ||
      linkedTask.worktreeStatus ||
      linkedTask.branchName ||
      linkedTask.mergedCommit)
  )

  const openPathPreview = (rawPath: string, fallbackLabel?: string) => {
    const normalized = rawPath.trim().replace(/^file:\/\//i, '')
    if (!normalized) return
    const targetBase = fileBasename(normalized)
    const matched = previewItems.find(
      (item) =>
        item.path === normalized ||
        item.path === rawPath.trim() ||
        fileBasename(item.path) === targetBase
    )
    if (matched) {
      setSelectedWorkbenchArtifact(matched)
      setWorkbenchTab('artifacts')
      setAsideUserOverride(true)
      return
    }
    if (isPreviewableFilePath(normalized)) {
      setSelectedWorkbenchArtifact({
        kind: 'evidence',
        path: normalized,
        label: fallbackLabel || targetBase,
      })
      setWorkbenchTab('artifacts')
      setAsideUserOverride(true)
      return
    }
    if (previewItems[0]) {
      setSelectedWorkbenchArtifact(previewItems[0])
      setWorkbenchTab('artifacts')
      setAsideUserOverride(true)
    }
  }

  return (
    <div className="task-detail">
      {onBack && (
        <Button
          className="task-detail-back"
          type="text"
          icon={<ArrowLeft size={16} />}
          onClick={onBack}
        >
          {backLabel}
        </Button>
      )}

      <div className="task-detail-hero">
        <div>
          <span className="task-detail-kicker">TASK DETAIL</span>
          <Typography.Title level={2}>{task.title}</Typography.Title>
          <Typography.Paragraph type="secondary">
            {task.summary || '暂无任务摘要'}
          </Typography.Paragraph>
        </div>
        <div className="task-detail-tags">
          {canRefresh && (
            <Button
              size="small"
              icon={<RefreshCw size={14} />}
              loading={refreshing}
              onClick={async () => {
                try {
                  await refreshRun({ variables: { runId: task.id } })
                } catch {
                  // 失败时保持原状态，用户可以再点一次
                }
                onRefresh?.()
              }}
            >
              刷新状态
            </Button>
          )}
          <Tag className={`runtime-status ${statusTone(task.status)}`}>
            {STATUS_LABEL[task.status]}
          </Tag>
          <Tag>{task.platform}</Tag>
          <Tag>{stageLabel(task.currentStage)}</Tag>
          <Tag>v{task.version}</Tag>
        </div>
      </div>

      <div className="task-detail-mode-bar">
        <Segmented
          aria-label="运行详情视图"
          value={detailMode}
          onChange={(value) => setDetailMode(value as 'thread' | 'stages')}
          options={[
            { label: '对话线程', value: 'thread' },
            { label: '执行阶段与事件', value: 'stages' },
          ]}
        />
      </div>

      {detailMode === 'thread' && (
        <div
          className={`task-detail-thread-layout has-workbench${asideOpen ? ' is-wb-open' : ''}${isNarrowThreadLayout ? ' is-wb-narrow' : ''}`}
          ref={threadLayoutRef}
          style={
            {
              '--workbench-width': `${workbenchWidth}px`,
            } as React.CSSProperties
          }
        >
          <div className="task-detail-thread-main">
            <ThreadConversationView
              runId={task.id}
              platform={task.platform}
              agentName={task.primaryAgent}
              isRunning={isRunning}
              runStatus={task.status}
              runSummary={task.summary || ''}
              fullThread
              skills={installedSkills}
              projectName={task.projectKey || ''}
              externalDraft={externalDraft}
              onExternalDraftConsumed={() => setExternalDraft('')}
              onOpenLog={() => setDetailMode('stages')}
              onPreviewArtifact={(art: { path: string; label: string }) => {
                openPathPreview(art.path, art.label)
              }}
              onOpenFileLink={(href: string) => {
                openPathPreview(href)
              }}
              onCancelRun={
                isRunning && task.taskId
                  ? async () => {
                      await cancelTask({ variables: { id: task.taskId } })
                      onRefresh?.()
                    }
                  : undefined
              }
              onSaveKnowledge={({ content }: { content: string }) => {
                setKbModalDraft({
                  title: `${task.title} · 对话沉淀`,
                  content,
                  sourceType: 'thread',
                  sourceRef: task.id,
                })
              }}
              onSendFollowUp={
                canContinueInApp
                  ? async (
                      prompt: string,
                      options?: { readOnly?: boolean }
                    ) => {
                      await continueRunSession({
                        variables: {
                          runId: task.id,
                          prompt,
                          readOnly: Boolean(options?.readOnly),
                        },
                      })
                      onRefresh?.()
                    }
                  : undefined
              }
              followUpDisabledReason=""
              resumeCommand=""
            />
          </div>

          {!asideOpen ? (
            <button
              type="button"
              className="task-detail-aside-toggle is-floating"
              aria-expanded={false}
              onClick={() => setAsideUserOverride(true)}
            >
              <PanelRightOpen size={14} aria-hidden="true" />
              <span>工作台</span>
            </button>
          ) : (
            <ConversationWorkbench
              open={asideOpen}
              onToggleOpen={() => setAsideUserOverride(false)}
              width={workbenchWidth}
              onWidthChange={setWorkbenchWidth}
              activeTab={workbenchTab}
              onTabChange={setWorkbenchTab}
              projectKey={task.projectKey || undefined}
              projectName={task.projectKey || ''}
              runId={task.id}
              taskId={linkedTask?.id || task.taskId || undefined}
              overviewLabel="概览"
              refreshNonce={workbenchRefreshNonce}
              artifacts={previewItems}
              selectedArtifact={selectedWorkbenchArtifact}
              onSelectArtifact={(item: PreviewItem | null) =>
                setSelectedWorkbenchArtifact(item)
              }
              onInsertFile={
                canContinueInApp
                  ? (file: { name: string; path: string }) => {
                      setExternalDraft(`请结合文件 \`${file.path}\`：\n\n`)
                    }
                  : undefined
              }
              onSendPromptToChat={
                canContinueInApp
                  ? (prompt: string) => {
                      setExternalDraft(prompt)
                    }
                  : undefined
              }
              onSaveKnowledge={(draft: {
                title: string
                content: string
                sourceType: string
                sourceRef: string
              }) => {
                setKbModalDraft(draft)
              }}
              className={`task-detail-wb${isNarrowThreadLayout ? ' is-overlay' : ''}`}
              overviewSlot={
                <div className="task-detail-aside-sections">
                  <section className="task-detail-aside-card">
                    <div className="task-detail-aside-title">
                      <span>Token 概览</span>
                      {task.threadTurnCount && task.threadTurnCount > 1 && (
                        <small>共 {task.threadTurnCount} 轮</small>
                      )}
                    </div>
                    <div className="task-detail-aside-total">
                      {task.threadTotalTokens != null &&
                      task.threadTotalTokens > 0
                        ? task.threadTotalTokens.toLocaleString('zh-CN')
                        : formatTokenValue(
                            tokens.total.value,
                            tokens.total.coverage
                          )}
                    </div>
                    <div className="task-detail-aside-metrics">
                      <div>
                        <span>输入</span>
                        <strong
                          title={formatTokenValue(
                            tokens.input.value,
                            tokens.input.coverage
                          )}
                        >
                          {formatCompactMetric(
                            tokens.input.value,
                            tokens.input.coverage
                          )}
                        </strong>
                      </div>
                      <div>
                        <span>输出</span>
                        <strong
                          title={formatTokenValue(
                            tokens.output.value,
                            tokens.output.coverage
                          )}
                        >
                          {formatCompactMetric(
                            tokens.output.value,
                            tokens.output.coverage
                          )}
                        </strong>
                      </div>
                      <div>
                        <span>缓存</span>
                        <strong
                          title={formatTokenValue(
                            tokens.cached.value,
                            tokens.cached.coverage
                          )}
                        >
                          {formatCompactMetric(
                            tokens.cached.value,
                            tokens.cached.coverage
                          )}
                        </strong>
                      </div>
                    </div>
                    {hasPartialTokens && (
                      <div className="task-detail-aside-note">
                        部分事件未上报明细
                      </div>
                    )}
                  </section>

                  <section className="task-detail-aside-card">
                    <div className="task-detail-aside-title">
                      <span>阶段进度</span>
                      <small>点击查看详情</small>
                    </div>
                    <div className="task-detail-aside-stages">
                      {WORKFLOW_STAGES.map((stage, index) => {
                        const described = describeWorkflowStage(
                          task,
                          stage.value,
                          index
                        )
                        const StateIcon =
                          described.state === 'done'
                            ? CheckCircle2
                            : described.state === 'active'
                              ? CircleDashed
                              : Clock3
                        const stateText = {
                          done: '已完成',
                          active: '进行中',
                          waiting: '待确认',
                          failed:
                            task.status === 'CANCELLED' ? '已取消' : '异常',
                          next: '未开始',
                        }[described.state]
                        return (
                          <button
                            type="button"
                            key={stage.value}
                            className={`task-detail-aside-stage-btn ${described.state}`}
                            onClick={() => setOpenStage(stage.value)}
                          >
                            <StateIcon size={13} aria-hidden="true" />
                            <span className="task-detail-aside-stage-name">
                              {stage.label}
                            </span>
                            <span className="task-detail-aside-stage-state">
                              {stateText}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  <section className="task-detail-aside-card">
                    <div className="task-detail-aside-title">
                      <span>岗位与 Skill</span>
                    </div>
                    <div className="task-detail-aside-chips">
                      {participants.map((agent) => (
                        <Tag key={agent}>{agent}</Tag>
                      ))}
                    </div>
                    <div className="task-detail-aside-chips">
                      {skills.length ? (
                        skills.map((skill) => <Tag key={skill}>{skill}</Tag>)
                      ) : (
                        <DetailEmpty>未记录 Skill</DetailEmpty>
                      )}
                    </div>
                  </section>

                  {previewItems.length > 0 && (
                    <section className="task-detail-aside-card">
                      <div className="task-detail-aside-title">
                        <span>
                          <FileText size={12} aria-hidden="true" /> 产物与证据
                        </span>
                        <small>{previewItems.length} 项</small>
                      </div>
                      <div className="task-detail-aside-artifacts">
                        {previewItems.map((item) => (
                          <button
                            type="button"
                            key={`${item.kind}-${item.id || item.path}`}
                            className="task-detail-aside-artifact-btn"
                            title={item.path}
                            onClick={() => {
                              setSelectedWorkbenchArtifact(item)
                              setWorkbenchTab('artifacts')
                            }}
                          >
                            <FileText size={13} aria-hidden="true" />
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {hasGitDiff && linkedTask && (
                    <section className="task-detail-aside-card">
                      <div className="task-detail-aside-title">
                        <span>
                          <GitBranch size={12} aria-hidden="true" /> 代码变更
                        </span>
                      </div>
                      <div className="task-detail-aside-diff-meta">
                        {linkedTask.branchName && (
                          <code title={linkedTask.branchName}>
                            {linkedTask.branchName}
                          </code>
                        )}
                        {linkedTask.worktreeStatus && (
                          <small>
                            {WORKTREE_STATUS_LABEL[linkedTask.worktreeStatus] ||
                              linkedTask.worktreeStatus}
                          </small>
                        )}
                      </div>
                      <button
                        type="button"
                        className="task-detail-aside-copy-btn"
                        onClick={() => setDiffDrawerOpen(true)}
                      >
                        <GitBranch size={12} aria-hidden="true" /> 审阅代码变更
                      </button>
                    </section>
                  )}

                  {resumeInfo?.sessionId && (
                    <section className="task-detail-aside-card">
                      <div className="task-detail-aside-title">
                        <span>
                          <Terminal size={12} aria-hidden="true" /> 本地会话
                        </span>
                      </div>
                      <div className="task-detail-aside-session">
                        <code title={resumeInfo.sessionId}>
                          {resumeInfo.sessionId}
                        </code>
                        {copyableResumeCmd && (
                          <button
                            type="button"
                            className="task-detail-aside-copy-btn"
                            onClick={handleCopyResumeCmd}
                          >
                            {copiedCmd ? (
                              <>
                                <Check size={12} aria-hidden="true" />{' '}
                                已复制续接命令
                              </>
                            ) : (
                              <>
                                <Copy size={12} aria-hidden="true" />{' '}
                                复制续接命令
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </section>
                  )}
                </div>
              }
            />
          )}
        </div>
      )}

      {detailMode === 'stages' && (
        <>
          <div className="task-detail-metrics">
            <Card size="small">
              <span>总 Token</span>
              <strong>
                {formatTokenValue(tokens.total.value, tokens.total.coverage)}
              </strong>
              <small>输入与输出合计</small>
            </Card>
            <Card size="small">
              <span>输入 Token</span>
              <strong>
                {formatTokenValue(tokens.input.value, tokens.input.coverage)}
              </strong>
              <small>按真实事件聚合</small>
            </Card>
            <Card size="small">
              <span>输出 Token</span>
              <strong>
                {formatTokenValue(tokens.output.value, tokens.output.coverage)}
              </strong>
              <small>缺失事件不补零</small>
            </Card>
            <Card size="small">
              <span>缓存 Token</span>
              <strong>
                {formatTokenValue(tokens.cached.value, tokens.cached.coverage)}
              </strong>
              <small>单独统计，不计入总量</small>
            </Card>
          </div>

          <div className="task-detail-grid">
            <Card
              className="task-detail-card"
              title={
                <>
                  <Users size={16} /> 参与岗位
                </>
              }
            >
              <div className="task-detail-chips">
                {participants.map((agent) => (
                  <Tag key={agent}>{agent}</Tag>
                ))}
              </div>
            </Card>
            <Card
              className="task-detail-card"
              title={
                <>
                  <Wrench size={16} /> 使用 Skill
                </>
              }
            >
              <div className="task-detail-chips">
                {skills.length ? (
                  skills.map((skill) => <Tag key={skill}>{skill}</Tag>)
                ) : (
                  <DetailEmpty>未记录 Skill</DetailEmpty>
                )}
              </div>
            </Card>
            <Card
              className="task-detail-card"
              title={
                <>
                  <FileCheck2 size={16} /> 证据
                </>
              }
            >
              {evidence.length ? (
                <ul className="task-detail-evidence">
                  {evidence.map((item) => (
                    <li key={`${item.eventId}-${item.value}`}>
                      #{item.sequence} · {item.value}
                    </li>
                  ))}
                </ul>
              ) : (
                <DetailEmpty>暂未提交证据</DetailEmpty>
              )}
            </Card>
            <Card
              className="task-detail-card"
              title={
                <>
                  <Clock3 size={16} /> 时间
                </>
              }
            >
              <dl className="task-detail-dates">
                <div>
                  <dt>开始</dt>
                  <dd>{formatDate(task.startedAt)}</dd>
                </div>
                <div>
                  <dt>更新</dt>
                  <dd>{formatDate(task.updatedAt)}</dd>
                </div>
                <div>
                  <dt>完成</dt>
                  <dd>
                    {task.completedAt
                      ? formatDate(task.completedAt)
                      : '尚未完成'}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>

          <section className="task-detail-section">
            <div className="task-detail-section-heading">
              <div>
                <span>PROCESS</span>
                <h2>阶段进度</h2>
              </div>
              <p>从需求进入到结果交付的统一状态。</p>
            </div>
            <div className="workflow-stage-board task-detail-stage-board">
              {WORKFLOW_STAGES.map((stage, index) => {
                const described = describeWorkflowStage(
                  task,
                  stage.value,
                  index
                )
                const StateIcon =
                  described.state === 'done'
                    ? CheckCircle2
                    : described.state === 'active'
                      ? CircleDashed
                      : Clock3
                const stateText = {
                  done: '已完成',
                  active: '执行中',
                  waiting: '待确认',
                  failed: task.status === 'CANCELLED' ? '已取消' : '异常',
                  next: '未开始',
                }[described.state]
                return (
                  <div
                    className={`workflow-stage-slot ${described.state}`}
                    key={stage.value}
                  >
                    {index > 0 && (
                      <span
                        className={`workflow-stage-arrow${described.flowing ? ' flowing' : ''}`}
                        aria-hidden="true"
                      />
                    )}
                    <div
                      className="workflow-stage-hit"
                      role="button"
                      tabIndex={0}
                      aria-label={`查看${stage.label}阶段详情`}
                      onClick={() => setOpenStage(stage.value)}
                      onKeyDown={(event) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        setOpenStage(stage.value)
                      }}
                    >
                      <Card className="workflow-stage-card" size="small">
                        <div className="workflow-stage-heading">
                          <div>
                            <span className="workflow-stage-step">
                              STEP {String(index + 1).padStart(2, '0')}
                            </span>
                            <Typography.Title level={4}>
                              {stage.label}
                            </Typography.Title>
                          </div>
                          <span className="workflow-stage-state">
                            <StateIcon size={13} aria-hidden="true" />
                            {stateText}
                          </span>
                        </div>
                        <div className="workflow-stage-summary">
                          <span className="workflow-stage-agent">
                            {described.agent || '等待分配岗位'}
                          </span>
                          <Typography.Paragraph type="secondary">
                            {described.summary}
                          </Typography.Paragraph>
                        </div>
                        <span className="workflow-stage-more">查看详情 ›</span>
                      </Card>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="task-detail-section">
            <div className="task-detail-section-heading">
              <div>
                <span>ACTIVITY</span>
                <h2>执行日志</h2>
              </div>
              <p>{orderedEvents.length} 条真实任务事件。</p>
            </div>
            {orderedEvents.length ? (
              <div className="task-detail-log">
                {orderedEvents.map((event) => {
                  const eventEvidence = evidenceEntries(event.evidence)
                  return (
                    <article key={event.id}>
                      <span className="task-detail-log-sequence">
                        {event.sequence}
                      </span>
                      <div className="task-detail-log-body">
                        <div className="task-detail-log-heading">
                          <strong>{event.summary}</strong>
                          <time>{formatDate(event.createdAt)}</time>
                        </div>
                        <div className="task-detail-log-meta">
                          <Tag>{stageLabel(event.stage)}</Tag>
                          <Tag>{event.agent}</Tag>
                          {event.status && (
                            <Tag>{STATUS_LABEL[event.status]}</Tag>
                          )}
                        </div>
                        <div className="task-detail-log-data">
                          <span>
                            <Bot size={13} /> 模型：{event.modelId || '未采集'}
                          </span>
                          <span>
                            输入：
                            {event.inputTokens == null
                              ? '未采集'
                              : event.inputTokens.toLocaleString('zh-CN')}
                          </span>
                          <span>
                            输出：
                            {event.outputTokens == null
                              ? '未采集'
                              : event.outputTokens.toLocaleString('zh-CN')}
                          </span>
                          <span>
                            缓存：
                            {event.cachedTokens == null
                              ? '未采集'
                              : event.cachedTokens.toLocaleString('zh-CN')}
                          </span>
                        </div>
                        {event.skills.length > 0 && (
                          <div className="task-detail-chips">
                            {event.skills.map((skill) => (
                              <Tag key={skill}>{skill}</Tag>
                            ))}
                          </div>
                        )}
                        {eventEvidence.length > 0 && (
                          <div className="task-detail-log-evidence">
                            证据：{eventEvidence.join(' · ')}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="task-detail-log-empty">
                该任务还没有事件日志。
              </div>
            )}
          </section>
        </>
      )}

      <StageDetailDrawer
        run={task}
        stage={openStage}
        onClose={() => setOpenStage(null)}
      />

      <Drawer
        title={activePreview?.label || '产物预览'}
        open={Boolean(activePreview)}
        onClose={() => setActivePreview(null)}
        width={760}
        extra={
          activePreview ? (
            <Flex align="center" gap={8}>
              {isMarkdownPath(activePreview.path) && (
                <Segmented
                  size="small"
                  aria-label="预览模式"
                  value={previewMode}
                  onChange={(value) =>
                    setPreviewMode(value as 'preview' | 'source')
                  }
                  options={[
                    { label: '渲染', value: 'preview' },
                    { label: '原文', value: 'source' },
                  ]}
                />
              )}
              {!previewLoading && !previewError && previewContent && (
                <Button
                  size="small"
                  icon={<BookmarkPlus size={13} aria-hidden="true" />}
                  onClick={() =>
                    setKbModalDraft({
                      title: activePreview.label || task.title,
                      content: previewContent,
                      sourceType: activePreview.kind || 'artifact',
                      sourceRef: activePreview.path || task.id,
                    })
                  }
                >
                  沉淀知识
                </Button>
              )}
            </Flex>
          ) : null
        }
      >
        {activePreview && (
          <div className="task-detail-preview-body">
            <div className="task-detail-preview-path">
              <code>{activePreview.path}</code>
            </div>
            {previewLoading ? (
              <Skeleton active paragraph={{ rows: 8 }} />
            ) : previewError ? (
              <Alert
                type="error"
                showIcon
                message="读取内容失败"
                description={previewError.message}
              />
            ) : isMarkdownPath(activePreview.path) &&
              previewMode === 'preview' ? (
              <MarkdownDocument content={previewContent} />
            ) : (
              <CodePreview
                content={previewContent}
                language={languageForPath(activePreview.path)}
              />
            )}
          </div>
        )}
      </Drawer>

      <Drawer
        title="代码变更审阅"
        open={diffDrawerOpen && Boolean(linkedTask)}
        onClose={() => setDiffDrawerOpen(false)}
        width={920}
      >
        {linkedTask && (
          <TaskDiffViewer
            taskId={linkedTask.id}
            fallbackStatus={linkedTask.worktreeStatus}
            mergedCommit={linkedTask.mergedCommit}
          />
        )}
      </Drawer>

      <SaveKnowledgeModal
        open={Boolean(kbModalDraft)}
        initialTitle={kbModalDraft?.title || task.title}
        initialContent={kbModalDraft?.content || ''}
        initialProjectKey={task.projectKey || ''}
        sourceType={kbModalDraft?.sourceType || 'artifact'}
        sourceRef={kbModalDraft?.sourceRef || task.id}
        onClose={() => setKbModalDraft(null)}
      />
    </div>
  )
}
