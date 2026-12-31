import { useMemo, useState } from 'react'

import { Dropdown, Input, Modal, Segmented, Select } from 'antd'
import {
  Activity,
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock3,
  DatabaseZap,
  EyeOff,
  Menu,
  MessageSquare,
  PackageOpen,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'

import { useMutation } from '@cedarjs/web'

import {
  actionDismissKey,
  applyDismissedActions,
  filterActionCenterModel,
  loadDismissedActionKeys,
  saveDismissedActionKeys,
} from './actionItems'
import { diagnoseFailure, fallbackToolsFor } from './failureDiagnosis'

const APPROVE_PLAN = gql`
  mutation ActionCenterApprovePlan(
    $id: ID!
    $tool: String
    $planPath: String!
  ) {
    executeTaskPlan(id: $id, tool: $tool, planPath: $planPath) {
      id
      status
    }
  }
`

const REVIEW_TASK = gql`
  mutation ActionCenterReviewTask($id: ID!, $decision: String!, $note: String) {
    reviewTask(id: $id, decision: $decision, note: $note) {
      id
      status
    }
  }
`

const REFRESH_RUN = gql`
  mutation ActionCenterRefreshRun($runId: ID!) {
    refreshRun(runId: $runId) {
      id
      status
    }
  }
`

const ARCHIVE_TASK = gql`
  mutation ActionCenterArchiveTask($id: ID!) {
    archiveTask(id: $id) {
      id
      archivedAt
    }
  }
`

const ARCHIVE_TASKS = gql`
  mutation ActionCenterArchiveTasks($ids: [ID!]!) {
    archiveTasks(ids: $ids) {
      id
      archivedAt
    }
  }
`

const RUN_AUTOMATION_NOW = gql`
  mutation ActionCenterRunAutomation($id: ID!, $tool: String) {
    runAutomationNow(id: $id, tool: $tool) {
      taskId
      runId
      threadKey
      title
      tool
    }
  }
`

const DISPATCH_TASK = gql`
  mutation ActionCenterDispatchTask($id: ID!, $tool: String) {
    dispatchTask(id: $id, tool: $tool) {
      id
      status
    }
  }
`

const DIGEST_STATUS_LABEL = {
  DRAFT: '草稿',
  QUEUED: '排队中',
  DISPATCHED: '已派发',
  RUNNING: '运行中',
  AWAITING_REVIEW: '待验收',
  AWAITING_APPROVAL: '待批准',
  DONE: '已完成',
  FAILED: '失败',
}

const TYPE_META = {
  blocked: { label: '环境阻塞', icon: AlertTriangle },
  waiting: { label: '待确认', icon: ShieldAlert },
  approval: { label: '待批准方案', icon: ShieldAlert },
  review: { label: '待验收', icon: CheckCircle2 },
  failed: { label: '执行失败', icon: AlertTriangle },
  stale: { label: '长时间未更新', icon: Clock3 },
  health: { label: '系统异常', icon: DatabaseZap },
  tokens: { label: '数据提醒', icon: DatabaseZap },
  skills: { label: 'Skill 更新', icon: PackageOpen },
}

const TOOL_OPTIONS = [
  { value: 'codex', label: 'Codex' },
  { value: 'deepseek-harness', label: 'DeepSeek Harness (dsh)' },
  { value: 'antigravity', label: 'Antigravity (agy)' },
  { value: 'runbook', label: '场景快启 (runbook)' },
]

const TOOL_LABELS = {
  codex: 'Codex',
  'deepseek-harness': 'DSH',
  antigravity: 'AGY',
  runbook: '场景快启',
}

function ActionCenter({
  model,
  loading,
  projects = [],
  digests = [],
  onOpenThread,
  onOpenRun,
  onNavigate,
  onRefresh,
  onOpenSidebar,
  onDismissItems,
  onRestoreItems,
  onClearDismissed,
}) {
  const [activeTab, setActiveTab] = useState('actions')
  const [projectFilter, setProjectFilter] = useState(null)
  const [toolFilter, setToolFilter] = useState(null)
  const [localDismissedKeys, setLocalDismissedKeys] = useState(() =>
    loadDismissedActionKeys()
  )
  const isControlledDismiss = typeof onDismissItems === 'function'
  const effectiveModel = useMemo(
    () =>
      isControlledDismiss
        ? model
        : applyDismissedActions(model, localDismissedKeys),
    [isControlledDismiss, model, localDismissedKeys]
  )
  const selectedProject = useMemo(
    () => projects.find((project) => project.id === projectFilter) || null,
    [projectFilter, projects]
  )
  const filteredModel = useMemo(
    () => filterActionCenterModel(effectiveModel, selectedProject, toolFilter),
    [effectiveModel, selectedProject, toolFilter]
  )
  const filteredDigests = useMemo(
    () =>
      digests.filter((digest) => {
        if (selectedProject && digest.projectName !== selectedProject.name) {
          return false
        }
        if (toolFilter && digest.tool !== toolFilter) return false
        return true
      }),
    [digests, selectedProject, toolFilter]
  )
  const { items, counts } = filteredModel
  const dismissedItems = filteredModel.dismissedItems || []
  const failedItems = useMemo(
    () => items.filter((item) => item.type === 'failed'),
    [items]
  )
  const [approvePlan] = useMutation(APPROVE_PLAN)
  const [reviewTask] = useMutation(REVIEW_TASK)
  const [refreshRun] = useMutation(REFRESH_RUN)
  const [archiveTask] = useMutation(ARCHIVE_TASK)
  const [archiveTasks] = useMutation(ARCHIVE_TASKS)
  const [runAutomationNow] = useMutation(RUN_AUTOMATION_NOW)
  const [dispatchTask] = useMutation(DISPATCH_TASK)
  const [pending, setPending] = useState(null)
  const [notice, setNotice] = useState(null)
  const [reviewDialog, setReviewDialog] = useState({
    open: false,
    item: null,
    decision: 'REJECT',
    note: '',
  })

  const runAction = async (item, action, successText) => {
    setNotice(null)
    setPending(item.id)
    try {
      const result = await action()
      const blocked = Object.values(result?.data || {}).some(
        (value) => value?.status === 'ENVIRONMENT_BLOCKED'
      )
      setNotice({
        tone: blocked ? 'info' : 'success',
        text: blocked
          ? '请求已保存，环境预检未通过，请在任务详情查看阻塞原因。'
          : successText,
      })
      onRefresh?.()
    } catch (error) {
      setNotice({ tone: 'error', text: error.message || '操作失败' })
    } finally {
      setPending(null)
    }
  }

  // 方案批准：直接按最近一次执行的平台重启执行
  const handleApprovePlan = (item) => {
    if (!item.planPath) {
      setNotice({
        tone: 'error',
        text: '这张卡片没有可执行的方案文件，请进任务详情查看。',
      })
      return
    }
    runAction(
      item,
      () =>
        approvePlan({
          variables: {
            id: item.taskId,
            tool: item.tool || 'codex',
            planPath: item.planPath,
          },
        }),
      '已批准方案并开始执行'
    )
  }

  // 验收通过：没有产物时服务端要求写清交付物位置，因此先收集说明
  const handleApproveReview = (item) => {
    if (!item.hasArtifacts) {
      setReviewDialog({
        open: true,
        item,
        decision: 'APPROVE',
        note: '',
      })
      return
    }
    runAction(
      item,
      () =>
        reviewTask({
          variables: { id: item.taskId, decision: 'APPROVE', note: '' },
        }),
      '已通过验收'
    )
  }

  const handleReject = (item) => {
    setReviewDialog({ open: true, item, decision: 'REJECT', note: '' })
  }

  const submitReviewDialog = async () => {
    const { item, decision, note } = reviewDialog
    if (!item) return
    await runAction(
      item,
      () => reviewTask({ variables: { id: item.taskId, decision, note } }),
      decision === 'APPROVE' ? '已通过验收' : '已打回任务'
    )
    setReviewDialog({ open: false, item: null, decision: 'REJECT', note: '' })
  }

  const handleRefreshRun = (item) => {
    if (!item.runId) return
    runAction(
      item,
      () => refreshRun({ variables: { runId: item.runId } }),
      '已按最近一次执行刷新状态'
    )
  }

  const handleRunAutomation = (item, overrideTool = null) => {
    if (!item.automationId) return
    const nextLabel = overrideTool
      ? TOOL_LABELS[overrideTool] || overrideTool
      : null
    runAction(
      item,
      () =>
        runAutomationNow({
          variables: {
            id: item.automationId,
            ...(overrideTool ? { tool: overrideTool } : {}),
          },
        }),
      nextLabel
        ? `已改用 ${nextLabel} 发起重试`
        : item.automationEditable
          ? '已触发立即运行'
          : '已在 Flock 中发起试跑'
    )
  }

  const handleRetryTaskWithTool = (target, overrideTool) => {
    if (!target?.taskId || !overrideTool) return
    const nextLabel = TOOL_LABELS[overrideTool] || overrideTool
    runAction(
      target,
      () =>
        dispatchTask({
          variables: { id: target.taskId, tool: overrideTool },
        }),
      `已改用 ${nextLabel} 重新派发任务`
    )
  }

  const renderSwitchEngineRetry = (target, { onSelectTool, busy }) => {
    const fallbacks = fallbackToolsFor(target?.tool)
    if (!fallbacks.length) return null
    const primary = fallbacks[0]
    return (
      <span key="switch-retry" className="action-retry-group">
        <button
          type="button"
          disabled={busy}
          onClick={() => onSelectTool(primary.value)}
        >
          {busy ? '派发中…' : `改用 ${primary.label} 重试`}
        </button>
        {fallbacks.length > 1 && (
          <Dropdown
            trigger={['click']}
            disabled={busy}
            menu={{
              items: fallbacks.map((opt) => ({
                key: opt.value,
                label: `改用 ${opt.label} 重试`,
              })),
              onClick: ({ key }) => onSelectTool(key),
            }}
          >
            <button
              type="button"
              className="action-retry-more"
              aria-label="选择其他备用引擎重试"
              disabled={busy}
            >
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          </Dropdown>
        )}
      </span>
    )
  }

  const handleMarkDigestRead = (digest) => {
    if (!digest.taskId) return
    runAction(
      digest,
      () => archiveTask({ variables: { id: digest.taskId } }),
      '已将该巡检简报标记为已读'
    )
  }

  const handleMarkAllDigestsRead = async () => {
    const ids = filteredDigests.map((d) => d.taskId).filter(Boolean)
    if (!ids.length) return
    setNotice(null)
    setPending('digests-all')
    try {
      await archiveTasks({ variables: { ids } })
      setNotice({
        tone: 'success',
        text: `已将 ${ids.length} 条巡检简报标记为已读`,
      })
      onRefresh?.()
    } catch (error) {
      setNotice({ tone: 'error', text: error.message || '批量标记已读失败' })
    } finally {
      setPending(null)
    }
  }

  const handleDismiss = (targets) => {
    const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean)
    if (!list.length) return
    if (isControlledDismiss) {
      onDismissItems(list)
    } else {
      setLocalDismissedKeys((prev) => {
        const next = [...new Set([...prev, ...list.map(actionDismissKey)])]
        saveDismissedActionKeys(next)
        return next
      })
    }
    setNotice({
      tone: 'success',
      text:
        list.length === 1
          ? '已忽略该待处理事项（原线程与记录已保留），可在「已忽略」中随时恢复。'
          : `已忽略 ${list.length} 条失败事项（原线程与记录已保留），可在「已忽略」中随时恢复。`,
    })
  }

  const handleRestore = (targets) => {
    const list = (Array.isArray(targets) ? targets : [targets]).filter(Boolean)
    if (!list.length) return
    if (typeof onRestoreItems === 'function') {
      onRestoreItems(list)
    } else {
      const removeSet = new Set(list.map(actionDismissKey))
      setLocalDismissedKeys((prev) => {
        const next = prev.filter((k) => !removeSet.has(k))
        saveDismissedActionKeys(next)
        return next
      })
    }
    setNotice({
      tone: 'success',
      text:
        list.length === 1
          ? '已恢复该待处理事项。'
          : `已恢复 ${list.length} 条待处理事项。`,
    })
  }

  const handleClearDismissed = () => {
    if (typeof onClearDismissed === 'function') {
      onClearDismissed()
    } else {
      setLocalDismissedKeys([])
      saveDismissedActionKeys([])
    }
    setActiveTab('actions')
    setNotice({ tone: 'success', text: '已恢复全部已忽略事项。' })
  }

  const renderInlineActions = (item) => {
    const busy = pending === item.id
    const buttons = []
    if (item.workflow) return buttons

    if (item.type === 'approval') {
      buttons.push(
        <button
          key="approve-plan"
          type="button"
          className="is-primary"
          disabled={busy}
          onClick={() => handleApprovePlan(item)}
        >
          {busy ? '执行中…' : '批准并执行'}
        </button>
      )
    }

    if (item.type === 'review') {
      buttons.push(
        <button
          key="approve"
          type="button"
          className="is-primary"
          disabled={busy}
          onClick={() => handleApproveReview(item)}
        >
          {busy ? '处理中…' : '通过'}
        </button>,
        <button
          key="reject"
          type="button"
          disabled={busy}
          onClick={() => handleReject(item)}
        >
          打回
        </button>
      )
    }

    if (item.type === 'stale' && item.runId) {
      buttons.push(
        <button
          key="refresh"
          type="button"
          disabled={busy}
          onClick={() => handleRefreshRun(item)}
        >
          {busy ? '刷新中…' : '刷新状态'}
        </button>
      )
    }

    if (item.automationId) {
      buttons.push(
        <button
          key="run-automation"
          type="button"
          disabled={busy}
          onClick={() => handleRunAutomation(item)}
        >
          {busy ? '派发中…' : item.automationEditable ? '立即运行' : '试跑重试'}
        </button>
      )
      if (item.type === 'failed') {
        const retryControl = renderSwitchEngineRetry(item, {
          onSelectTool: (tool) => handleRunAutomation(item, tool),
          busy,
        })
        if (retryControl) buttons.push(retryControl)
      }
    } else if (item.type === 'failed' && item.taskId) {
      const retryControl = renderSwitchEngineRetry(item, {
        onSelectTool: (tool) => handleRetryTaskWithTool(item, tool),
        busy,
      })
      if (retryControl) buttons.push(retryControl)
    }

    return buttons
  }

  return (
    <div className="action-center-page">
      <header className="runtime-header action-center-header">
        <button
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} />
        </button>
        <div className="page-intro">
          <span className="section-kicker">事项收件箱</span>
          <h1>待处理中心</h1>
          <p>集中查看需要确认、排障或补充维护的事项。</p>
        </div>
        <div className="action-center-controls">
          {projects.length > 0 && (
            <Select
              allowClear
              aria-label="筛选工作区项目"
              placeholder="全部项目"
              style={{ minWidth: 160 }}
              value={projectFilter}
              onChange={(value) => setProjectFilter(value || null)}
              options={projects.map((project) => ({
                value: project.id,
                label: project.name,
              }))}
            />
          )}
          <Select
            allowClear
            aria-label="筛选本地 Agent 工具"
            placeholder="全部工具"
            style={{ minWidth: 168 }}
            value={toolFilter}
            onChange={(value) => setToolFilter(value || null)}
            options={TOOL_OPTIONS}
          />
          <button
            type="button"
            className="runtime-refresh"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'is-spinning' : ''} />
            刷新
          </button>
        </div>
      </header>

      <section className="action-summary" aria-label="待处理统计">
        <div>
          <span>已显示事项</span>
          <strong>{counts.total}</strong>
        </div>
        <div className="danger">
          <span>待验收</span>
          <strong>{counts.review}</strong>
        </div>
        <div className="danger">
          <span>待确认</span>
          <strong>{counts.waiting}</strong>
        </div>
        <div className="danger">
          <span>失败任务</span>
          <strong>{counts.failed}</strong>
        </div>
        <div className="warning">
          <span>长时间未更新</span>
          <strong>{counts.stale}</strong>
        </div>
        <div>
          <span>系统与维护</span>
          <strong>{counts.system}</strong>
        </div>
      </section>

      {notice && (
        <p
          className={`action-notice ${notice.tone === 'error' ? 'error' : ''}`}
          role="status"
        >
          {notice.text}
        </p>
      )}

      <Modal
        open={reviewDialog.open}
        title={
          reviewDialog.decision === 'APPROVE'
            ? `通过验收 · ${reviewDialog.item?.title || ''}`
            : `打回任务 · ${reviewDialog.item?.title || ''}`
        }
        okText={reviewDialog.decision === 'APPROVE' ? '确认通过' : '确认打回'}
        cancelText="取消"
        okButtonProps={{
          disabled:
            Boolean(pending) ||
            // 打回必须写原因；通过但在没有产物时也要写明交付物位置
            ((reviewDialog.decision === 'REJECT' ||
              !reviewDialog.item?.hasArtifacts) &&
              !reviewDialog.note.trim()),
        }}
        onOk={submitReviewDialog}
        onCancel={() =>
          setReviewDialog({
            open: false,
            item: null,
            decision: 'REJECT',
            note: '',
          })
        }
        destroyOnHidden
      >
        <p className="action-dialog-hint">
          {reviewDialog.decision === 'APPROVE'
            ? '这次执行没有登记任何产物，请写明交付物在哪里（例如 git 改动或具体文件）。'
            : '打回需要说明原因，任务会回到待派发。'}
        </p>
        <Input.TextArea
          value={reviewDialog.note}
          onChange={(event) =>
            setReviewDialog((state) => ({ ...state, note: event.target.value }))
          }
          rows={3}
          placeholder={
            reviewDialog.decision === 'APPROVE' ? '交付物位置说明' : '打回原因'
          }
        />
      </Modal>

      {model.taskLimitReached && (
        <p role="status">
          仅显示最近 100 条待处理任务，其余任务请到任务看板查看。
        </p>
      )}

      <div className="action-center-tabs">
        <Segmented
          aria-label="待处理视图切换"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { label: `待处理事项 (${counts.total})`, value: 'actions' },
            { label: `巡检简报 (${filteredDigests.length})`, value: 'digests' },
            ...(dismissedItems.length > 0 || activeTab === 'dismissed'
              ? [
                  {
                    label: `已忽略 (${dismissedItems.length})`,
                    value: 'dismissed',
                  },
                ]
              : []),
          ]}
        />
        {activeTab === 'actions' && failedItems.length > 0 && (
          <button
            type="button"
            className="runtime-refresh"
            onClick={() => handleDismiss(failedItems)}
          >
            <EyeOff size={14} aria-hidden="true" />
            忽略当前失败项
          </button>
        )}
        {activeTab === 'dismissed' && dismissedItems.length > 0 && (
          <button
            type="button"
            className="runtime-refresh"
            onClick={handleClearDismissed}
          >
            <RotateCcw size={14} aria-hidden="true" />
            全部恢复
          </button>
        )}
        {activeTab === 'digests' &&
          filteredDigests.some((d) => Boolean(d.taskId)) && (
            <button
              type="button"
              className="runtime-refresh"
              disabled={pending === 'digests-all'}
              onClick={() => void handleMarkAllDigestsRead()}
            >
              <Archive size={14} aria-hidden="true" />
              {pending === 'digests-all' ? '处理中…' : '全部标记已读'}
            </button>
          )}
      </div>

      {activeTab === 'actions' && filteredDigests.length > 0 && (
        <div className="action-digest-banner" role="status">
          <span className="action-digest-banner-text">
            <CalendarClock size={14} aria-hidden="true" />
            <span>
              有 <strong>{filteredDigests.length}</strong> 条未读定时巡检 /
              待办自动简报
            </span>
          </span>
          <button type="button" onClick={() => setActiveTab('digests')}>
            查看巡检简报
          </button>
        </div>
      )}

      {activeTab === 'dismissed' ? (
        dismissedItems.length === 0 ? (
          <div className="action-center-state success">
            <CheckCircle2 size={24} />
            <strong>暂无已忽略事项</strong>
            <span>
              被忽略的待处理事项不会删除原线程或归档任务，可随时恢复。
            </span>
          </div>
        ) : (
          <section className="action-list" aria-label="已忽略事项">
            {dismissedItems.map((item) => {
              const meta = TYPE_META[item.type]
              const Icon = meta.icon
              return (
                <article
                  className={`action-card priority-${item.priority}`}
                  key={item.id}
                >
                  <div className={`action-icon type-${item.type}`}>
                    <Icon size={18} />
                  </div>
                  <div className="action-card-body">
                    <div className="action-card-heading">
                      <span className={`action-type type-${item.type}`}>
                        {meta.label}
                      </span>
                      <span className="action-agent">{item.agent}</span>
                      {item.tool && (
                        <span className="action-project">
                          {TOOL_LABELS[item.tool] || item.tool}
                        </span>
                      )}
                      {item.projectName && (
                        <span className="action-project">
                          {item.projectName}
                        </span>
                      )}
                    </div>
                    <h2>{item.title}</h2>
                    <p>{item.description}</p>
                  </div>
                  <div className="action-card-side">
                    <span>{item.meta}</span>
                    <div className="action-card-buttons">
                      <button
                        type="button"
                        className="is-subtle"
                        onClick={() => handleRestore(item)}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        恢复
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          item.action === 'refresh'
                            ? onRefresh()
                            : onNavigate(
                                item.action,
                                item.taskId
                                  ? {
                                      taskId: item.taskId,
                                      section: item.section,
                                    }
                                  : item.runbookId
                                    ? { runbookId: item.runbookId }
                                    : item.marketTab
                                      ? { marketTab: item.marketTab }
                                      : null
                              )
                        }
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </section>
        )
      ) : activeTab === 'digests' ? (
        filteredDigests.length === 0 ? (
          <div className="action-center-state success">
            <CheckCircle2 size={24} />
            <strong>暂无未读巡检简报</strong>
            <span>定时巡检或待办到点自动触发的只读报告会集中显示在这里。</span>
          </div>
        ) : (
          <section className="action-digest-list" aria-label="巡检简报">
            {filteredDigests.map((digest) => {
              const busy = pending === digest.id || pending === 'digests-all'
              const diagnosis =
                digest.status === 'FAILED'
                  ? diagnoseFailure(digest.summary)
                  : null
              const createdText = digest.createdAt
                ? new Intl.DateTimeFormat('zh-CN', {
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  }).format(new Date(digest.createdAt))
                : ''
              return (
                <article className="action-digest-card" key={digest.id}>
                  <div className="action-digest-meta">
                    <span className="action-digest-source">
                      <CalendarClock size={12} aria-hidden="true" />
                      {digest.actionLabel}
                    </span>
                    <span className="action-agent">{digest.scenarioName}</span>
                    {digest.tool && (
                      <span className="action-project">
                        {TOOL_LABELS[digest.tool] || digest.tool}
                      </span>
                    )}
                    {digest.projectName && (
                      <span className="action-project">
                        {digest.projectName}
                      </span>
                    )}
                    <span className="action-project">
                      {DIGEST_STATUS_LABEL[digest.status] || digest.status}
                    </span>
                    {diagnosis && (
                      <span
                        className={`action-diagnosis-tag is-${diagnosis.tone}`}
                      >
                        {diagnosis.label}
                      </span>
                    )}
                    {createdText && (
                      <time className="action-digest-time">{createdText}</time>
                    )}
                  </div>
                  <h2>{digest.title}</h2>
                  <p>{digest.summary}</p>
                  {diagnosis && (
                    <p className="action-diagnosis-hint">{diagnosis.hint}</p>
                  )}
                  <div className="action-digest-actions">
                    <button
                      type="button"
                      onClick={() => onOpenThread?.(digest.threadKey)}
                    >
                      <MessageSquare size={13} aria-hidden="true" />
                      进入场景追问
                    </button>
                    {digest.status === 'FAILED' &&
                      digest.taskId &&
                      renderSwitchEngineRetry(digest, {
                        onSelectTool: (tool) =>
                          handleRetryTaskWithTool(digest, tool),
                        busy,
                      })}
                    {digest.latestRunId && (
                      <button
                        type="button"
                        onClick={() => onOpenRun?.(digest.latestRunId)}
                      >
                        <Activity size={13} aria-hidden="true" />
                        查看线程
                      </button>
                    )}
                    {digest.taskId && (
                      <button
                        type="button"
                        className="is-subtle"
                        disabled={busy}
                        onClick={() => handleMarkDigestRead(digest)}
                      >
                        <Archive size={13} aria-hidden="true" />
                        {busy ? '标记中…' : '标记已读'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        )
      ) : loading && items.length === 0 ? (
        <div className="action-center-state">
          <RefreshCw size={20} className="is-spinning" />
          <strong>正在汇总待处理事项</strong>
          <span>正在检查任务、运行时、数据覆盖和 Skill 更新。</span>
        </div>
      ) : items.length === 0 ? (
        <div className="action-center-state success">
          <CheckCircle2 size={24} />
          <strong>
            {selectedProject || toolFilter
              ? '当前筛选条件下没有待处理事项'
              : '目前没有待处理事项'}
          </strong>
          <span>
            {selectedProject || toolFilter
              ? '可切换其他项目或工具，或清除筛选查看全部事项。'
              : '团队运行正常，新的异常或确认请求会集中显示在这里。'}
          </span>
        </div>
      ) : (
        <section className="action-list" aria-label="待处理事项">
          {items.map((item) => {
            const meta = TYPE_META[item.type]
            const Icon = meta.icon
            const diagnosis =
              item.type === 'failed' ? diagnoseFailure(item.description) : null
            return (
              <article
                className={`action-card priority-${item.priority}`}
                key={item.id}
              >
                <div className={`action-icon type-${item.type}`}>
                  <Icon size={18} />
                </div>
                <div className="action-card-body">
                  <div className="action-card-heading">
                    <span className={`action-type type-${item.type}`}>
                      {meta.label}
                    </span>
                    {diagnosis && (
                      <span
                        className={`action-diagnosis-tag is-${diagnosis.tone}`}
                      >
                        {diagnosis.label}
                      </span>
                    )}
                    <span className="action-agent">{item.agent}</span>
                    {item.tool && (
                      <span className="action-project">
                        {TOOL_LABELS[item.tool] || item.tool}
                      </span>
                    )}
                    {item.projectName && (
                      <span className="action-project">{item.projectName}</span>
                    )}
                  </div>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  {diagnosis && (
                    <p className="action-diagnosis-hint">{diagnosis.hint}</p>
                  )}
                </div>
                <div className="action-card-side">
                  <span>{item.meta}</span>
                  <div className="action-card-buttons">
                    {renderInlineActions(item)}
                    <button
                      type="button"
                      className="is-subtle"
                      onClick={() => handleDismiss(item)}
                    >
                      忽略
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        item.action === 'refresh'
                          ? onRefresh()
                          : onNavigate(
                              item.action,
                              item.automationId
                                ? { automationId: item.automationId }
                                : item.taskId
                                  ? {
                                      taskId: item.taskId,
                                      section: item.section,
                                    }
                                  : item.runbookId
                                    ? { runbookId: item.runbookId }
                                    : item.marketTab
                                      ? { marketTab: item.marketTab }
                                      : null
                            )
                      }
                    >
                      {item.actionLabel}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}

export default ActionCenter
