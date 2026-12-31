import { useMemo, useState } from 'react'

import { Button, Card, Checkbox, Empty, Skeleton, Tag } from 'antd'
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Inbox,
  Menu,
  RefreshCw,
  Rocket,
  Sparkles,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'
import AutomationHistoryDrawer from 'src/components/CalendarWorkspace/AutomationHistoryDrawer'

import {
  getTimeGreeting,
  getTodayRange,
  selectAttentionItems,
  selectRecentAutomations,
  selectTodayTodos,
} from './todayBriefingModel'

const TODAY_CALENDAR_QUERY = gql`
  query TodayBriefingCalendar($from: DateTime!, $to: DateTime!) {
    calendarWorkspace(from: $from, to: $to) {
      status {
        available
        permission
        error
      }
      events {
        id
        title
        startAt
        endAt
        allDay
        location
        calendarTitle
      }
      todos {
        id
        title
        status
        priority
        dueAt
        scheduledStartAt
        projectName
        linkedTaskId
        updatedAt
      }
    }
  }
`

const TOGGLE_TODAY_TODO = gql`
  mutation ToggleTodayTodo($input: UpdateCalendarTodoInput!) {
    updateCalendarTodo(input: $input) {
      id
      status
    }
  }
`

const formatEventTime = (event) => {
  if (event.allDay) return '全天'
  const start = event.startAt ? new Date(event.startAt) : null
  const end = event.endAt ? new Date(event.endAt) : null
  if (!start || Number.isNaN(start.getTime())) return ''
  const hhmm = (date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return end && !Number.isNaN(end.getTime())
    ? `${hhmm(start)}–${hhmm(end)}`
    : hhmm(start)
}

const formatShortTimestamp = (value) => {
  if (!value) return '未运行'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${min}`
}

const AUTO_STATUS_LABEL = {
  COMPLETED: { label: '成功', color: 'success' },
  FAILED: { label: '失败', color: 'error' },
  RUNNING: { label: '运行中', color: 'processing' },
  QUEUED: { label: '排队中', color: 'default' },
  WAITING_CONFIRMATION: { label: '待确认', color: 'warning' },
}

export default function TodayBriefing({
  displayName = 'Fan',
  actionCenterModel,
  automations = [],
  onOpenSidebar,
  onNavigate,
  onOpenRun,
  onOpenThread,
  onOpenTask,
  onRefreshGlobal,
}) {
  const [now] = useState(() => new Date())
  const todayRange = useMemo(() => getTodayRange(now), [now])
  const greeting = getTimeGreeting(now)
  const [selectedAutomation, setSelectedAutomation] = useState(null)

  const { data, loading, refetch } = useQuery(TODAY_CALENDAR_QUERY, {
    variables: { from: todayRange.from, to: todayRange.to },
    fetchPolicy: 'cache-and-network',
  })
  const [toggleTodo] = useMutation(TOGGLE_TODAY_TODO)

  const calendar = data?.calendarWorkspace
  const events = calendar?.events || []
  const todoSummary = useMemo(
    () => selectTodayTodos(calendar?.todos || [], now),
    [calendar?.todos, now]
  )
  const attentionItems = useMemo(
    () => selectAttentionItems(actionCenterModel, 6),
    [actionCenterModel]
  )
  const recentAutomations = useMemo(
    () => selectRecentAutomations(automations, 6),
    [automations]
  )

  const handleToggleTodo = async (todo) => {
    const nextStatus = todo.status === 'DONE' ? 'TODO' : 'DONE'
    await toggleTodo({
      variables: {
        input: { id: todo.id, status: nextStatus },
      },
    })
    await refetch()
  }

  const handleRefreshAll = () => {
    void refetch()
    onRefreshGlobal?.()
  }

  const handleOpenAttention = (item) => {
    if (item.taskId && onOpenTask) {
      onOpenTask(item.taskId, item.section || 'runs')
      return
    }
    if (item.runId && onOpenRun) {
      onOpenRun(item.runId)
      return
    }
    onNavigate?.('actions')
  }

  return (
    <section className="workspace-view today-briefing">
      <div className="page-intro">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <div>
          <div className="section-kicker">{todayRange.dateLabel}</div>
          <h1>
            {greeting}，{displayName}
          </h1>
          <p>一屏看清今日日程待办、需要关注的异常以及昨晚今晨的巡检产出。</p>
        </div>
        <div className="weekly-header-actions">
          <Button
            icon={<RefreshCw size={14} />}
            loading={loading}
            onClick={handleRefreshAll}
          >
            刷新
          </Button>
          <Button
            type="primary"
            icon={<Rocket size={14} />}
            onClick={() => onNavigate?.('runbooks')}
          >
            进入工作台
          </Button>
        </div>
      </div>

      <div className="today-metrics">
        <button
          type="button"
          className="today-metric-card"
          onClick={() => onNavigate?.('calendar')}
        >
          <span className="today-metric-label">
            <CalendarDays size={13} aria-hidden="true" /> 今日日程
          </span>
          <strong>{events.length}</strong>
          <small>
            {calendar?.status?.available === false
              ? '未连接本地日历'
              : '项日程安排'}
          </small>
        </button>
        <button
          type="button"
          className="today-metric-card"
          onClick={() => onNavigate?.('calendar')}
        >
          <span className="today-metric-label">
            <CheckCircle2 size={13} aria-hidden="true" /> 待办事项
          </span>
          <strong>{todoSummary.openCount}</strong>
          <small>今日已完成 {todoSummary.doneTodayCount} 项</small>
        </button>
        <button
          type="button"
          className="today-metric-card"
          onClick={() => onNavigate?.('actions')}
        >
          <span className="today-metric-label">
            <Inbox size={13} aria-hidden="true" /> 需关注
          </span>
          <strong>{actionCenterModel?.counts?.total || 0}</strong>
          <small>待审批 / 待验收 / 异常</small>
        </button>
        <button
          type="button"
          className="today-metric-card"
          onClick={() => onNavigate?.('calendar')}
        >
          <span className="today-metric-label">
            <Sparkles size={13} aria-hidden="true" /> 近期巡检
          </span>
          <strong>{recentAutomations.length}</strong>
          <small>可点击查看最新产出</small>
        </button>
      </div>

      <div className="today-grid">
        <Card
          className="settings-section-card today-card"
          title="今日日程与待办"
          extra={
            <Button
              type="link"
              size="small"
              onClick={() => onNavigate?.('calendar')}
            >
              管理全部 <ArrowRight size={13} aria-hidden="true" />
            </Button>
          }
        >
          {loading && !calendar ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : (
            <div className="today-list-stack">
              <div className="today-sub-section">
                <span className="today-sub-label">日程</span>
                {calendar?.status?.available === false ? (
                  <p className="today-empty-hint">
                    当前环境未授权或未接入 macOS
                    日历，可在「日程与待办」中查看。
                  </p>
                ) : events.length === 0 ? (
                  <p className="today-empty-hint">今天暂无日历日程。</p>
                ) : (
                  <div className="today-list">
                    {events.slice(0, 6).map((event) => (
                      <div key={event.id} className="today-event-row">
                        <span className="today-event-time">
                          <Clock size={12} aria-hidden="true" />
                          {formatEventTime(event)}
                        </span>
                        <div className="today-event-copy">
                          <strong>{event.title}</strong>
                          {(event.location || event.calendarTitle) && (
                            <small>
                              {[event.calendarTitle, event.location]
                                .filter(Boolean)
                                .join(' · ')}
                            </small>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="today-sub-section">
                <span className="today-sub-label">待办</span>
                {todoSummary.items.length === 0 ? (
                  <p className="today-empty-hint">今天没有待处理待办。</p>
                ) : (
                  <div className="today-list">
                    {todoSummary.items.map((todo) => (
                      <div key={todo.id} className="today-todo-row">
                        <Checkbox
                          checked={todo.status === 'DONE'}
                          onChange={() => void handleToggleTodo(todo)}
                        >
                          <span className="today-todo-title">{todo.title}</span>
                        </Checkbox>
                        <div className="today-todo-meta">
                          {todo.isOverdue && (
                            <Tag color="error" className="task-priority-pill">
                              已逾期
                            </Tag>
                          )}
                          {todo.priority && (
                            <Tag className="task-priority-pill">
                              {todo.priority}
                            </Tag>
                          )}
                          {todo.projectName && (
                            <small>{todo.projectName}</small>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>

        <Card
          className="settings-section-card today-card"
          title="需要你关注"
          extra={
            <Button
              type="link"
              size="small"
              onClick={() => onNavigate?.('actions')}
            >
              前往待处理 <ArrowRight size={13} aria-hidden="true" />
            </Button>
          }
        >
          {attentionItems.length === 0 ? (
            <div className="today-all-clear">
              <CheckCircle2 size={22} aria-hidden="true" />
              <strong>今天一切顺畅</strong>
              <span>没有待审批、待验收或积压的异常任务。</span>
            </div>
          ) : (
            <div className="today-list">
              {attentionItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="today-attention-item"
                  onClick={() => handleOpenAttention(item)}
                >
                  <AlertTriangle
                    size={14}
                    className={`today-attention-icon is-${item.type === 'failed' || item.type === 'blocked' ? 'error' : 'warning'}`}
                    aria-hidden="true"
                  />
                  <span className="today-attention-copy">
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card
        className="settings-section-card today-card"
        style={{ marginTop: 14 }}
        title="近期定时巡检产出"
        extra={
          <Button
            type="link"
            size="small"
            onClick={() => onNavigate?.('calendar')}
          >
            管理自动化 <ArrowRight size={13} aria-hidden="true" />
          </Button>
        }
      >
        {recentAutomations.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="暂无近期定时巡检记录"
          />
        ) : (
          <div className="today-automation-grid">
            {recentAutomations.map((item) => {
              const statusMeta = AUTO_STATUS_LABEL[item.lastRunStatus] || null
              return (
                <div key={item.id} className="today-automation-row">
                  <AgentToolIcon tool={item.tool} size={18} />
                  <div className="today-automation-copy">
                    <div className="today-automation-head">
                      <strong>{item.name}</strong>
                      {statusMeta && (
                        <Tag
                          color={statusMeta.color}
                          className="task-priority-pill"
                        >
                          {statusMeta.label}
                        </Tag>
                      )}
                    </div>
                    <small>
                      {[
                        item.schedule?.summary,
                        formatShortTimestamp(item.lastRunAt),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <Button
                    size="small"
                    onClick={() => setSelectedAutomation(item)}
                  >
                    查看产出
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <AutomationHistoryDrawer
        item={selectedAutomation}
        onClose={() => setSelectedAutomation(null)}
        onOpenThread={(threadKey) => {
          setSelectedAutomation(null)
          onOpenThread?.(threadKey)
        }}
        onOpenRun={(runId) => {
          setSelectedAutomation(null)
          onOpenRun?.(runId)
        }}
        onOpenTask={(taskId) => {
          setSelectedAutomation(null)
          onOpenTask?.(taskId, 'runs')
        }}
      />
    </section>
  )
}
