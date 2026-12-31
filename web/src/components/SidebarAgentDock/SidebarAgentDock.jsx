import { useMemo } from 'react'

import { Tooltip } from 'antd'

import { diagnoseFailure } from 'src/components/ActionCenter/failureDiagnosis'
import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

export const LOCAL_AGENTS = [
  { id: 'codex', label: 'Codex' },
  { id: 'deepseek-harness', label: 'DSH' },
  { id: 'antigravity', label: 'AGY' },
]

const ALERT_WINDOW_MS = 24 * 60 * 60 * 1000

export const summarizeRunsByPlatform = (runs = [], now = Date.now()) => {
  const byPlatform = new Map()
  for (const agent of LOCAL_AGENTS) {
    byPlatform.set(agent.id, {
      state: 'idle',
      workingCount: 0,
      waitingCount: 0,
      failedCount: 0,
      alertLabel: null,
      alertHint: null,
      primaryRun: null,
      titles: [],
    })
  }

  for (const run of runs) {
    if (!run?.platform) continue
    const bucket = byPlatform.get(run.platform)
    if (!bucket) continue

    if (run.status === 'RUNNING' || run.status === 'QUEUED') {
      bucket.workingCount += 1
      if (!bucket.primaryRun || bucket.primaryRun.status !== 'RUNNING') {
        bucket.primaryRun = run
      }
      if (run.title) bucket.titles.push(run.title)
    } else if (run.status === 'WAITING_CONFIRMATION') {
      bucket.waitingCount += 1
      if (
        !bucket.primaryRun ||
        (bucket.primaryRun.status !== 'RUNNING' &&
          bucket.primaryRun.status !== 'QUEUED')
      ) {
        bucket.primaryRun = run
      }
      if (run.title) bucket.titles.push(run.title)
    } else if (run.status === 'FAILED') {
      const updatedMs = run.updatedAt ? Date.parse(run.updatedAt) : NaN
      const isRecent =
        !Number.isFinite(updatedMs) || now - updatedMs <= ALERT_WINDOW_MS
      if (!isRecent) continue
      const diagnosis = diagnoseFailure(run.summary || '')
      bucket.failedCount += 1
      if (!bucket.alertLabel && diagnosis) {
        bucket.alertLabel = diagnosis.label
        bucket.alertHint = diagnosis.hint
      }
      if (!bucket.primaryRun) {
        bucket.primaryRun = run
      }
      if (run.title && bucket.titles.length === 0) bucket.titles.push(run.title)
    }
  }

  for (const bucket of byPlatform.values()) {
    if (bucket.workingCount > 0) bucket.state = 'working'
    else if (bucket.waitingCount > 0) bucket.state = 'waiting'
    else if (bucket.failedCount > 0 && bucket.alertLabel) bucket.state = 'alert'
    else bucket.state = 'idle'
  }

  return byPlatform
}

const buildTooltipContent = (agentLabel, info) => {
  if (info.state === 'working') {
    const first = info.titles[0]
    const extra = info.workingCount > 1 ? ` 等 ${info.workingCount} 项任务` : ''
    return first
      ? `${agentLabel} 工作中：${first}${extra}`
      : `${agentLabel} 工作中（${info.workingCount} 项）`
  }
  if (info.state === 'waiting') {
    const first = info.titles[0]
    return first
      ? `${agentLabel} 待确认：${first}`
      : `${agentLabel} 有 ${info.waitingCount} 项待确认`
  }
  if (info.state === 'alert') {
    return `${agentLabel} 最近异常：${info.alertLabel}${info.alertHint ? ` · ${info.alertHint}` : ''}`
  }
  return `${agentLabel} 空闲 · 点击查看运行记录`
}

const SidebarAgentDock = ({
  runs = [],
  collapsed = false,
  onOpenRun,
  onOpenRuns,
}) => {
  const summaryMap = useMemo(() => summarizeRunsByPlatform(runs), [runs])

  const totals = useMemo(() => {
    let working = 0
    let waiting = 0
    let alerts = 0
    for (const info of summaryMap.values()) {
      working += info.workingCount
      waiting += info.waitingCount
      if (info.state === 'alert') alerts += 1
    }
    return { working, waiting, alerts }
  }, [summaryMap])

  const summaryText =
    totals.working > 0
      ? `${totals.working} 运行中`
      : totals.waiting > 0
        ? `${totals.waiting} 待确认`
        : totals.alerts > 0
          ? `${totals.alerts} 异常`
          : '空闲'

  return (
    <section
      className={`sidebar-agent-dock ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="本地 Agent 状态"
    >
      {!collapsed && (
        <div className="sidebar-agent-dock-head">
          <span>本地 Agent</span>
          <span
            className={`sidebar-agent-dock-summary ${
              totals.working > 0
                ? 'is-working'
                : totals.waiting > 0
                  ? 'is-waiting'
                  : totals.alerts > 0
                    ? 'is-alert'
                    : ''
            }`.trim()}
          >
            {summaryText}
          </span>
        </div>
      )}

      <div className="sidebar-agent-dock-grid">
        {LOCAL_AGENTS.map((agent) => {
          const info = summaryMap.get(agent.id)
          const statusLabel =
            info.state === 'working'
              ? '工作中'
              : info.state === 'waiting'
                ? '待确认'
                : info.state === 'alert'
                  ? info.alertLabel || '异常'
                  : '空闲'
          const tooltipTitle = buildTooltipContent(agent.label, info)
          const showBadge =
            info.workingCount > 1 || (collapsed && info.workingCount > 0)

          return (
            <Tooltip
              key={agent.id}
              placement={collapsed ? 'right' : 'top'}
              title={tooltipTitle}
            >
              <button
                type="button"
                className={`sidebar-agent-tile is-${info.state}`}
                aria-label={`${agent.label} ${statusLabel}`}
                onClick={() => {
                  if (info.primaryRun?.id && onOpenRun) {
                    onOpenRun(info.primaryRun.id)
                  } else {
                    onOpenRuns?.()
                  }
                }}
              >
                <span className="sidebar-agent-stage">
                  <span className="sidebar-agent-pulse" aria-hidden="true" />
                  <span className="sidebar-agent-ring" aria-hidden="true" />
                  <AgentToolIcon
                    tool={agent.id}
                    size={collapsed ? 26 : 36}
                    className="sidebar-agent-icon"
                  />
                  {showBadge && (
                    <span className="sidebar-agent-badge">
                      {info.workingCount}
                    </span>
                  )}
                  {info.state === 'waiting' && (
                    <span
                      className="sidebar-agent-wait-dot"
                      aria-hidden="true"
                    />
                  )}
                  {info.state === 'alert' && (
                    <span
                      className="sidebar-agent-alert-dot"
                      aria-hidden="true"
                    />
                  )}
                </span>

                {!collapsed && (
                  <>
                    <span className="sidebar-agent-name">{agent.label}</span>
                    <span className="sidebar-agent-status">
                      {info.state === 'working' && (
                        <span className="sidebar-agent-bars" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                      )}
                      <span>{statusLabel}</span>
                    </span>
                  </>
                )}
              </button>
            </Tooltip>
          )
        })}
      </div>
    </section>
  )
}

export default SidebarAgentDock
