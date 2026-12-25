import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button, Card, Segmented, Tag, Typography } from 'antd'
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Copy,
  FileCheck2,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Terminal,
  Users,
  Wrench,
} from 'lucide-react'

import { useMutation } from '@cedarjs/web'

import { buildResumeCommand } from 'src/components/AgentToolIcon/AgentToolIcon'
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
  const canRefresh = ['RUNNING', 'QUEUED'].includes(task.status)
  const isRunning = canRefresh
  const [detailMode, setDetailMode] = useState<'thread' | 'stages'>('thread')
  const [openStage, setOpenStage] = useState<WorkflowStageName | null>(null)
  const [copiedCmd, setCopiedCmd] = useState(false)
  const threadLayoutRef = useRef<HTMLDivElement | null>(null)
  const prevNarrowRef = useRef<boolean | null>(null)
  const [isNarrowThreadLayout, setIsNarrowThreadLayout] = useState(false)
  const [asideUserOverride, setAsideUserOverride] = useState<boolean | null>(
    null
  )
  const asideOpen = asideUserOverride ?? !isNarrowThreadLayout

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
    task.platform === 'antigravity'
  const dshTerminalResumeCmd =
    task.platform === 'deepseek-harness' && resumeInfo?.sessionId
      ? `dsh tui --resume ${resumeInfo.sessionId}`
      : ''
  const copyableResumeCmd = dshTerminalResumeCmd || resumeInfo?.command || ''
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
  const evidence = orderedEvents.flatMap((event) =>
    evidenceEntries(event.evidence).map((item) => ({
      eventId: event.id,
      sequence: event.sequence,
      value: item,
    }))
  )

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
        <div className="task-detail-thread-layout" ref={threadLayoutRef}>
          <div className="task-detail-thread-main">
            <ThreadConversationView
              runId={task.id}
              platform={task.platform}
              agentName={task.primaryAgent}
              isRunning={isRunning}
              fullThread
              onSendFollowUp={
                canContinueInApp
                  ? async (prompt: string) => {
                      await continueRunSession({
                        variables: { runId: task.id, prompt, readOnly: false },
                      })
                      onRefresh?.()
                    }
                  : undefined
              }
              followUpDisabledReason={
                !canContinueInApp && task.platform === 'deepseek-harness'
                  ? 'DSH 外部会话暂不支持网页端直接续跑，在终端续接后会自动同步回此处。'
                  : ''
              }
              resumeCommand={dshTerminalResumeCmd}
            />
          </div>

          <div
            className={`task-detail-thread-float-rail${asideOpen ? '' : ' is-collapsed'}`}
          >
            {!asideOpen ? (
              <button
                type="button"
                className="task-detail-aside-toggle"
                aria-expanded={false}
                onClick={() => setAsideUserOverride(true)}
              >
                <PanelRightOpen size={14} aria-hidden="true" />
                <span>线程概览</span>
              </button>
            ) : (
              <aside
                className={`task-detail-thread-aside${isNarrowThreadLayout ? ' is-overlay' : ''}`}
                aria-label="线程概览"
              >
                <div className="task-detail-aside-header">
                  <span>线程概览</span>
                  <button
                    type="button"
                    className="task-detail-aside-collapse"
                    aria-label="收起线程概览"
                    onClick={() => setAsideUserOverride(false)}
                  >
                    <PanelRightClose size={13} aria-hidden="true" />
                    <span>收起</span>
                  </button>
                </div>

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
                        failed: task.status === 'CANCELLED' ? '已取消' : '异常',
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
                              <Copy size={12} aria-hidden="true" /> 复制续接命令
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </section>
                )}
              </aside>
            )}
          </div>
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
    </div>
  )
}
