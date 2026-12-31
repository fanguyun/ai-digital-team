import { useMemo, useState } from 'react'

import { Alert, Button, Card, Segmented, Tag } from 'antd'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Copy,
  FileCode2,
  Menu,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import AgentRoleIcon, {
  roleBadgeStyle,
} from 'src/components/AgentRoleIcon/AgentRoleIcon'
import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import SaveKnowledgeModal from 'src/components/SaveKnowledgeModal/SaveKnowledgeModal'
import { TaskDetail } from 'src/components/TaskDetail/TaskDetail'
import { formatTokenValue } from 'src/components/TaskDetail/taskDetailData'
import { copyText } from 'src/lib/clipboard'

import agentManifest from '../../../../agents/manifest.json'

import { buildWeeklyReportMarkdown } from './reportMarkdown'
import { formatReportRange, reportRangeForOffset } from './weekRange'

const WEEKLY_REPORT_QUERY = gql`
  query TeamWeeklyReport($range: RuntimeTimeRange!) {
    teamWeeklyReport(range: $range) {
      from
      to
      generatedAt
      totalTasks
      completedTasks
      failedTasks
      cancelledTasks
      pendingTasks
      inputTokens
      outputTokens
      cachedTokens
      totalTokens
      totalTokenCoverage
      headline
      delivery {
        files
        added
        removed
        coveredRuns
        totalRuns
        byProject {
          projectKey
          projectName
          files
          added
          removed
          coveredRuns
          totalRuns
          byDirectory {
            directory
            files
            added
            removed
          }
          uncategorized {
            files
            added
            removed
          }
        }
        byDirectory {
          directory
          files
          added
          removed
        }
        uncategorized {
          files
          added
          removed
        }
      }
      contributions {
        agent
        workCount
        trackedWorkCount
        totalTokens
        tokenCoverage
      }
      byPlatform {
        key
        label
        threadCount
        turnCount
        completedCount
        failedCount
        totalTokens
        avgTurnsPerThread
      }
      byProject {
        key
        label
        threadCount
        turnCount
        completedCount
        failedCount
        totalTokens
        avgTurnsPerThread
      }
      dailyTrend {
        date
        threadCount
        turnCount
        totalTokens
      }
      completed {
        id
        title
        primaryAgent
        status
        currentStage
        summary
        updatedAt
      }
      failures {
        id
        title
        primaryAgent
        status
        currentStage
        summary
        updatedAt
      }
      pending {
        id
        title
        primaryAgent
        status
        currentStage
        summary
        updatedAt
      }
    }
  }
`

const TASK_DETAIL_QUERY = gql`
  query SummaryTaskDetail($id: ID!) {
    taskRun(id: $id) {
      id
      title
      platform
      externalReference
      primaryAgent
      status
      currentStage
      summary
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

const agentNames = Object.fromEntries(
  agentManifest.agents.map((agent) => [agent.slug, agent.name])
)
const agentColors = Object.fromEntries(
  agentManifest.agents.map((agent) => [agent.slug, agent.color])
)

const statusLabel = {
  QUEUED: '排队中',
  RUNNING: '进行中',
  WAITING_CONFIRMATION: '待确认',
  FAILED: '失败',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
}
const dimensionMeta = {
  day: {
    label: '按天',
    current: '今天',
    unit: '天',
    previous: '上一天',
    next: '下一天',
    scope: '当日',
    summary: '日度',
  },
  week: {
    label: '按周',
    current: '本周',
    unit: '周',
    previous: '上一周',
    next: '下一周',
    scope: '本周',
    summary: '周度',
  },
  month: {
    label: '按月',
    current: '本月',
    unit: '个月',
    previous: '上个月',
    next: '下个月',
    scope: '当月',
    summary: '月度',
  },
}

const ReportTaskList = ({ items, empty, onSelectTask, tone = 'default' }) =>
  items.length ? (
    <div className="weekly-task-list">
      {items.map((task) => (
        <article key={task.id}>
          <button
            type="button"
            className="weekly-task-button"
            onClick={() => onSelectTask(task.id)}
            aria-label={`查看任务详情：${task.title}`}
          >
            <span className={`weekly-task-dot ${tone}`} />
            <span className="weekly-task-copy">
              <strong>{task.title}</strong>
              <span>{task.summary || '暂无摘要'}</span>
              <small>
                {agentNames[task.primaryAgent] || task.primaryAgent}
              </small>
            </span>
            <Tag>{statusLabel[task.status] || task.status}</Tag>
          </button>
        </article>
      ))}
    </div>
  ) : (
    <div className="weekly-list-empty">{empty}</div>
  )

const WeeklyReport = ({ onOpenSidebar }) => {
  const [dimension, setDimension] = useState('week')
  const [reportOffset, setReportOffset] = useState(0)
  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const range = useMemo(
    () => reportRangeForOffset(dimension, reportOffset),
    [dimension, reportOffset]
  )
  const { data, loading, error, refetch } = useQuery(WEEKLY_REPORT_QUERY, {
    variables: { range },
    fetchPolicy: 'cache-and-network',
  })
  const {
    data: taskDetailData,
    loading: taskDetailLoading,
    error: taskDetailError,
  } = useQuery(TASK_DETAIL_QUERY, {
    variables: { id: selectedTaskId || '' },
    skip: !selectedTaskId,
    fetchPolicy: 'cache-and-network',
  })
  const [trendMetric, setTrendMetric] = useState('tokens')
  const [copiedReport, setCopiedReport] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const report = data?.teamWeeklyReport
  const meta = dimensionMeta[dimension]
  const periodLabel =
    reportOffset === 0
      ? meta.current
      : `${Math.abs(reportOffset)} ${meta.unit}前`
  const rangeLabel = formatReportRange(range, dimension)
  const reportMarkdown = useMemo(
    () =>
      buildWeeklyReportMarkdown({
        report,
        periodLabel,
        rangeLabel,
        scopeLabel: meta.scope,
        summaryLabel: meta.summary,
        agentNames,
        formatToolLabel,
      }),
    [report, periodLabel, rangeLabel, meta.scope, meta.summary]
  )
  const handleCopyMarkdown = async () => {
    if (!reportMarkdown) return
    const ok = await copyText(reportMarkdown)
    if (!ok) return
    setCopiedReport(true)
    window.setTimeout(() => setCopiedReport(false), 2000)
  }
  const maximumWork = Math.max(
    1,
    ...(report?.contributions || []).map((item) => item.workCount)
  )
  const platformRows = report?.byPlatform || []
  const projectRows = report?.byProject || []
  const trendRows = report?.dailyTrend || []
  const maxTrendValue = Math.max(
    1,
    ...trendRows.map((item) =>
      trendMetric === 'tokens' ? item.totalTokens : item.threadCount
    )
  )
  const totalPlatformTokens = Math.max(
    1,
    platformRows.reduce((sum, item) => sum + item.totalTokens, 0)
  )
  const totalProjectTokens = Math.max(
    1,
    projectRows.reduce((sum, item) => sum + item.totalTokens, 0)
  )

  if (selectedTaskId) {
    return (
      <section className="workspace-view task-runtime-view summary-task-detail">
        {taskDetailData?.taskRun ? (
          <TaskDetail
            task={taskDetailData.taskRun}
            backLabel="返回工作总结"
            onBack={() => setSelectedTaskId(null)}
          />
        ) : taskDetailError ? (
          <div className="runtime-state-panel failure">
            <CircleAlert size={24} />
            <h1>任务详情加载失败</h1>
            <p>{taskDetailError.message}</p>
            <Button onClick={() => setSelectedTaskId(null)}>
              返回工作总结
            </Button>
          </div>
        ) : (
          <div className="runtime-state-panel" aria-busy={taskDetailLoading}>
            <RefreshCw className="spin" size={22} />
            <h1>正在加载任务详情</h1>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="workspace-view weekly-report">
      <div className="page-intro">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="section-kicker">周期复盘</div>
          <h1>团队与价值总结</h1>
          <p>基于个人数字团队的真实单次任务与 Token 记录自动生成。</p>
        </div>
        <div className="weekly-header-actions">
          {report && (
            <>
              <Button
                icon={copiedReport ? <Check size={14} /> : <Copy size={14} />}
                onClick={() => void handleCopyMarkdown()}
              >
                {copiedReport ? '已复制' : '复制 Markdown'}
              </Button>
              <Button
                icon={<BookmarkPlus size={14} />}
                onClick={() => setSaveOpen(true)}
              >
                沉淀到知识库
              </Button>
            </>
          )}
          <Button
            icon={<RefreshCw size={15} />}
            loading={loading}
            onClick={() => refetch()}
          >
            刷新总结
          </Button>
        </div>
      </div>

      <div className="weekly-range-controls">
        <Segmented
          className="summary-dimension-switch"
          value={dimension}
          options={Object.entries(dimensionMeta).map(([value, item]) => ({
            value,
            label: item.label,
          }))}
          onChange={(value) => {
            setDimension(value)
            setReportOffset(0)
          }}
        />
        <div className="weekly-range-bar">
          <Button
            type="text"
            icon={<ArrowLeft size={15} />}
            onClick={() => setReportOffset((value) => value - 1)}
          >
            {meta.previous}
          </Button>
          <div>
            <strong>{periodLabel}</strong>
            <span>{formatReportRange(range, dimension)}</span>
          </div>
          <Button
            type="text"
            icon={<ArrowRight size={15} />}
            iconPosition="end"
            disabled={reportOffset === 0}
            onClick={() => setReportOffset((value) => Math.min(0, value + 1))}
          >
            {meta.next}
          </Button>
        </div>
      </div>

      {error && (
        <Alert
          type="error"
          showIcon
          title="总结生成失败"
          description={error.message}
        />
      )}

      {report && (
        <>
          <Card className="weekly-headline">
            <Sparkles size={20} />
            <div>
              <span>{meta.summary}价值摘要</span>
              <strong>{report.headline}</strong>
            </div>
          </Card>

          <div className="weekly-metrics">
            <Card>
              <span>任务总数</span>
              <strong>{report.totalTasks}</strong>
              <small>{meta.scope}进入或完成</small>
            </Card>
            <Card>
              <span>已完成</span>
              <strong>{report.completedTasks}</strong>
              <small>形成可交付结果</small>
            </Card>
            <Card>
              <span>失败</span>
              <strong>{report.failedTasks}</strong>
              <small>需要复盘原因</small>
            </Card>
            <Card>
              <span>待处理</span>
              <strong>{report.pendingTasks}</strong>
              <small>当前仍未闭环</small>
            </Card>
            <Card>
              <span>交付文件</span>
              <strong>
                {report.delivery?.coveredRuns
                  ? report.delivery.files
                  : '未采集'}
              </strong>
              <small>本期运行改动</small>
            </Card>
            <Card>
              <span>Token 消耗</span>
              <strong>
                {formatTokenValue(
                  report.totalTokens,
                  report.totalTokenCoverage
                )}
              </strong>
              <small>输入与输出合计</small>
            </Card>
          </div>

          <Card
            className="weekly-section weekly-analytics-card"
            title="成本与效能复盘"
            extra={
              <Segmented
                size="small"
                aria-label="趋势指标切换"
                value={trendMetric}
                onChange={setTrendMetric}
                options={[
                  { label: 'Token 消耗', value: 'tokens' },
                  { label: '线程数', value: 'threads' },
                ]}
              />
            }
          >
            {trendRows.length > 0 && (
              <div
                className="weekly-trend-chart"
                role="img"
                aria-label="每日趋势图"
              >
                {trendRows.map((day) => {
                  const val =
                    trendMetric === 'tokens' ? day.totalTokens : day.threadCount
                  const heightPct =
                    val > 0 ? Math.max(6, (val / maxTrendValue) * 100) : 2
                  const label = day.date.slice(5)
                  return (
                    <div
                      key={day.date}
                      className="weekly-trend-col"
                      title={`${day.date}：${day.threadCount} 线程 · ${day.turnCount} 轮 · ${Math.round(day.totalTokens).toLocaleString('zh-CN')} tokens`}
                    >
                      <div className="weekly-trend-track">
                        <div
                          className={`weekly-trend-bar${val > 0 ? ' has-value' : ''}`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span>{label}</span>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="weekly-analytics-grid">
              <div className="weekly-analytics-panel">
                <h4>本地 Agent 工具效能</h4>
                {platformRows.length === 0 ? (
                  <p className="weekly-empty">暂无工具记录。</p>
                ) : (
                  <div className="weekly-breakdown-list">
                    {platformRows.map((item) => {
                      const share = Math.round(
                        (item.totalTokens / totalPlatformTokens) * 100
                      )
                      return (
                        <div key={item.key} className="weekly-breakdown-row">
                          <div className="weekly-breakdown-head">
                            <span className="weekly-breakdown-name">
                              <AgentToolIcon tool={item.key} size={13} />
                              <strong>{formatToolLabel(item.key)}</strong>
                            </span>
                            <span className="weekly-breakdown-stat">
                              {item.threadCount} 线程 · 均{' '}
                              {item.avgTurnsPerThread} 轮 ·{' '}
                              {Math.round(item.totalTokens).toLocaleString(
                                'zh-CN'
                              )}{' '}
                              tokens
                            </span>
                          </div>
                          <div className="weekly-share-track">
                            <i style={{ width: `${share}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="weekly-analytics-panel">
                <h4>工作区效能对比</h4>
                {projectRows.length === 0 ? (
                  <p className="weekly-empty">暂无工作区记录。</p>
                ) : (
                  <div className="weekly-breakdown-list">
                    {projectRows.map((item) => {
                      const share = Math.round(
                        (item.totalTokens / totalProjectTokens) * 100
                      )
                      return (
                        <div key={item.key} className="weekly-breakdown-row">
                          <div className="weekly-breakdown-head">
                            <strong>{item.label}</strong>
                            <span className="weekly-breakdown-stat">
                              {item.threadCount} 线程 · 完成{' '}
                              {item.completedCount} / 失败 {item.failedCount} ·{' '}
                              {Math.round(item.totalTokens).toLocaleString(
                                'zh-CN'
                              )}{' '}
                              tokens
                            </span>
                          </div>
                          <div className="weekly-share-track">
                            <i style={{ width: `${share}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card
            className="weekly-section weekly-delivery"
            title={
              <>
                <FileCode2 size={16} /> 交付物统计（按所属项目）
              </>
            }
          >
            {!report.delivery || report.delivery.coveredRuns === 0 ? (
              <div>
                <p className="weekly-empty">
                  {meta.scope}尚未采集交付统计。
                  {report.delivery &&
                    report.delivery.totalRuns > 0 &&
                    `（${report.delivery.totalRuns} 个运行尚未产生交付统计）`}
                </p>
                {(report.delivery?.byProject || []).map((project) => (
                  <p
                    className="weekly-note"
                    key={project.projectKey || 'unknown'}
                  >
                    {project.projectName} · 未采集（{project.totalRuns} 个运行）
                  </p>
                ))}
              </div>
            ) : (
              <>
                <div className="weekly-delivery-total">
                  <div>
                    <span>变更文件</span>
                    <strong>{report.delivery.files}</strong>
                  </div>
                  <div>
                    <span>新增行</span>
                    <strong className="added">+{report.delivery.added}</strong>
                  </div>
                  <div>
                    <span>删除行</span>
                    <strong className="removed">
                      −{report.delivery.removed}
                    </strong>
                  </div>
                  <div>
                    <span>净变化</span>
                    <strong>
                      {report.delivery.added - report.delivery.removed >= 0
                        ? '+'
                        : ''}
                      {report.delivery.added - report.delivery.removed}
                    </strong>
                  </div>
                </div>

                {(report.delivery.byProject || []).map((project) => (
                  <div key={project.projectKey || 'unknown'}>
                    <h4>
                      {project.projectName} ·{' '}
                      {project.coveredRuns
                        ? `${project.files} 个文件，+${project.added} / −${project.removed} 行`
                        : '未采集'}
                    </h4>
                    <p className="weekly-note">
                      已采集 {project.coveredRuns} / {project.totalRuns} 个运行
                      {project.coveredRuns > 0 && project.files === 0
                        ? '；已采集且没有变化'
                        : ''}
                    </p>
                    <table className="weekly-delivery-table">
                      <thead>
                        <tr>
                          <th>项目内目录</th>
                          <th>文件</th>
                          <th>新增</th>
                          <th>删除</th>
                        </tr>
                      </thead>
                      <tbody>
                        {project.byDirectory.map((row) => (
                          <tr key={row.directory}>
                            <td>
                              <code>{row.directory}/</code>
                            </td>
                            <td>{row.files}</td>
                            <td className="added">+{row.added}</td>
                            <td className="removed">−{row.removed}</td>
                          </tr>
                        ))}
                        {project.uncategorized.files > 0 && (
                          <tr>
                            <td>根目录文件</td>
                            <td>{project.uncategorized.files}</td>
                            <td className="added">
                              +{project.uncategorized.added}
                            </td>
                            <td className="removed">
                              −{project.uncategorized.removed}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ))}

                {report.delivery.coveredRuns < report.delivery.totalRuns && (
                  <p className="weekly-note">
                    本期 {report.delivery.totalRuns} 个运行中{' '}
                    {report.delivery.coveredRuns}{' '}
                    个有交付统计（会话同步与历史运行不记录）。
                  </p>
                )}

                <p className="weekly-note">
                  口径：按运行累计，同文件多轮修改分别计入各轮；统计工作区相对
                  HEAD
                  的改动，并扣掉派发前已存在的未提交改动；日志、构建产物、软链接与二进制文件不计入。
                </p>
              </>
            )}
          </Card>

          <div className="weekly-layout">
            <Card
              className="weekly-section"
              title={
                <>
                  <CheckCircle2 size={16} /> {meta.scope}完成
                </>
              }
            >
              <ReportTaskList
                items={report.completed}
                empty={`${meta.scope}暂无已完成任务。`}
                tone="success"
                onSelectTask={setSelectedTaskId}
              />
            </Card>
            <Card
              className="weekly-section"
              title={
                <>
                  <Users size={16} /> 岗位贡献
                </>
              }
            >
              {report.contributions.length ? (
                <div className="weekly-contributions">
                  {report.contributions.map((item) => (
                    <div key={item.agent}>
                      <div>
                        <strong className="weekly-contrib-agent">
                          <span
                            className="task-card-role-badge"
                            style={roleBadgeStyle(agentColors[item.agent])}
                          >
                            <AgentRoleIcon
                              slug={item.agent}
                              size={12}
                              strokeWidth={1.9}
                            />
                          </span>
                          <span>{agentNames[item.agent] || item.agent}</span>
                        </strong>
                        <span>
                          {item.workCount} 个任务 ·{' '}
                          {formatTokenValue(
                            item.totalTokens,
                            item.tokenCoverage
                          )}{' '}
                          Token
                        </span>
                      </div>
                      <i>
                        <b
                          style={{
                            width: `${Math.max(8, (item.workCount / maximumWork) * 100)}%`,
                          }}
                        />
                      </i>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="weekly-list-empty">
                  {meta.scope}暂无岗位贡献记录。
                </div>
              )}
            </Card>
            <Card
              className="weekly-section"
              title={
                <>
                  <CircleAlert size={16} /> 失败与原因
                </>
              }
            >
              <ReportTaskList
                items={report.failures}
                empty={`${meta.scope}没有失败任务。`}
                tone="danger"
                onSelectTask={setSelectedTaskId}
              />
            </Card>
            <Card
              className="weekly-section"
              title={
                <>
                  <Clock3 size={16} /> 待处理事项
                </>
              }
            >
              <ReportTaskList
                items={report.pending}
                empty="当前没有待处理任务。"
                tone="warning"
                onSelectTask={setSelectedTaskId}
              />
            </Card>
          </div>
        </>
      )}
      <SaveKnowledgeModal
        open={saveOpen}
        initialTitle={`${periodLabel}团队与价值总结（${rangeLabel}）`}
        initialContent={reportMarkdown}
        sourceType="weekly_report"
        sourceRef={`${dimension}:${range.from}`}
        onClose={() => setSaveOpen(false)}
      />
    </section>
  )
}

export default WeeklyReport
