import { useEffect, useMemo, useState } from 'react'

import {
  Alert,
  Button,
  Flex,
  Input,
  Modal,
  Segmented,
  Tag,
  Typography,
} from 'antd'
import {
  Activity,
  BookOpen,
  CheckCircle2,
  CircleAlert,
  Database,
  Download,
  FolderGit2,
  Link2Off,
  Lock,
  Menu,
  Palette,
  PlugZap,
  RefreshCw,
  Search,
  Server,
  TerminalSquare,
  Workflow,
  Wrench,
  Zap,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AccountSecuritySettings from 'src/components/AccountSecuritySettings/AccountSecuritySettings'
import ActionRegistrySettings from 'src/components/ActionRegistrySettings/ActionRegistrySettings'
import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'
import AppearanceSettings from 'src/components/AppearanceSettings/AppearanceSettings'
import AppUpdateSettings from 'src/components/AppUpdateSettings/AppUpdateSettings'
import KnowledgeSettings from 'src/components/KnowledgeSettings/KnowledgeSettings'
import LocalDataMaintenance from 'src/components/LocalDataMaintenance/LocalDataMaintenance'
import OpsPresetsSettings from 'src/components/OpsPresetsSettings/OpsPresetsSettings'
import WorkflowTemplateEditor from 'src/components/WorkflowTemplateEditor/WorkflowTemplateEditor'
import WorkspaceProjects from 'src/components/WorkspaceProjects/WorkspaceProjects'

const SETTINGS_TAB_KEYS = new Set([
  'health',
  'security',
  'maintenance',
  'appearance',
  'actions',
  'workflows',
  'ops-presets',
  'projects',
  'knowledge',
  'updates',
])

const NAV_GROUPS = [
  {
    title: '系统与健康',
    items: [
      { key: 'health', label: '能力健康', icon: Activity },
      { key: 'maintenance', label: '数据维护', icon: Database },
      { key: 'security', label: '账号与安全', icon: Lock },
      { key: 'updates', label: '版本与更新', icon: Download },
    ],
  },
  {
    title: '工作区与集成',
    items: [
      { key: 'projects', label: '工作区项目', icon: FolderGit2 },
      { key: 'knowledge', label: '知识库检索', icon: BookOpen },
      { key: 'ops-presets', label: '运维预设', icon: Server },
    ],
  },
  {
    title: '效率与外观',
    items: [
      { key: 'appearance', label: '外观与主题', icon: Palette },
      { key: 'actions', label: '快捷动作', icon: Zap },
      { key: 'workflows', label: '工作流模板', icon: Workflow },
    ],
  },
]

const normalizeSettingsTab = (tab) =>
  SETTINGS_TAB_KEYS.has(tab) ? tab : 'health'

const CAPABILITY_FIX_PLAN = gql`
  mutation CapabilityFixPlan($agentSlug: String!) {
    capabilityFixPlan(agentSlug: $agentSlug) {
      agentSlug
      agentName
      items {
        kind
        name
        severity
        title
        steps {
          title
          detail
        }
        canApply
        blockedReason
        source
        linkPath
      }
    }
  }
`

const CAPABILITY_APPLY_FIXES = gql`
  mutation CapabilityApplyFixes($agentSlug: String!) {
    capabilityApplyFixes(agentSlug: $agentSlug) {
      agentSlug
      applied {
        skill
        ok
        changed
        message
      }
    }
  }
`

const CAPABILITY_HEALTH_QUERY = gql`
  query CapabilityHealthCenter {
    capabilityHealth {
      generatedAt
      cli {
        id
        name
        status
        path
        message
      }
      reports {
        platform
        generatedAt
        summary {
          total
          complete
          partial
          notInstalled
          unbound
        }
        agents {
          slug
          name
          status
          platformSupported
          agentInstalled
          missingRequiredSkills
          missingOptionalSkills
          missingRequiredTools
          unboundRequiredSkills
          suggestions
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
      serverTime
    }
    installedSkills {
      id
      name
      updatable
    }
  }
`

const platformLabel = {
  codex: 'Codex',
  'deepseek-harness': 'DeepSeek Harness',
  antigravity: 'Antigravity',
}

const KNOWN_CLI_TOOLS = new Set(['codex', 'deepseek-harness', 'antigravity'])

const formatTime = (value) => {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

const SystemCheckCard = ({
  icon: Icon,
  cliTool,
  name,
  status,
  message,
  detail,
}) => {
  const healthy = status === 'UP'
  return (
    <div className={`health-check-card${healthy ? '' : ' is-issue'}`}>
      <div className="health-check-icon">
        {cliTool && KNOWN_CLI_TOOLS.has(cliTool) ? (
          <AgentToolIcon tool={cliTool} size={18} />
        ) : (
          <Icon size={16} aria-hidden="true" />
        )}
      </div>
      <div className="health-check-body">
        <div className="health-check-head">
          <strong>{name}</strong>
          <span
            className={`health-status-dot${healthy ? ' is-ok' : ' is-warn'}`}
          />
          <span
            className={`health-status-text${healthy ? ' is-ok' : ' is-warn'}`}
          >
            {healthy ? '正常' : '需关注'}
          </span>
        </div>
        <p>{message}</p>
        {detail && <code title={detail}>{detail}</code>}
      </div>
    </div>
  )
}

const CapabilityHealthCenter = ({
  onOpenSidebar,
  initialTab = 'health',
  onTabChange,
}) => {
  const [activeTab, setActiveTab] = useState(() =>
    normalizeSettingsTab(initialTab)
  )

  useEffect(() => {
    setActiveTab(normalizeSettingsTab(initialTab))
  }, [initialTab])

  const handleTabChange = (nextTab) => {
    const normalized = normalizeSettingsTab(nextTab)
    setActiveTab(normalized)
    onTabChange?.(normalized)
  }

  const { data, loading, error, refetch } = useQuery(CAPABILITY_HEALTH_QUERY, {
    fetchPolicy: 'cache-and-network',
  })
  const [platform, setPlatform] = useState('codex')
  const [agentFilter, setAgentFilter] = useState('issues')
  const [searchQuery, setSearchQuery] = useState('')
  const [fixPlan] = useMutation(CAPABILITY_FIX_PLAN)
  const [applyFixes, { loading: applying }] = useMutation(
    CAPABILITY_APPLY_FIXES
  )
  const [fixState, setFixState] = useState({
    open: false,
    loading: false,
    agentName: '',
    items: [],
    results: [],
  })

  const openFixPlan = async (agent) => {
    setFixState({
      open: true,
      loading: true,
      agentName: agent.name,
      agentSlug: agent.slug,
      items: [],
      results: [],
    })
    try {
      const { data: planData } = await fixPlan({
        variables: { agentSlug: agent.slug },
      })
      setFixState((state) => ({
        ...state,
        loading: false,
        items: planData?.capabilityFixPlan?.items || [],
      }))
    } catch (fixError) {
      setFixState((state) => ({
        ...state,
        loading: false,
        error: fixError.message,
      }))
    }
  }

  const runFixes = async () => {
    const agentSlug = fixState.agentSlug
    if (!agentSlug) return
    try {
      const { data: applied } = await applyFixes({
        variables: { agentSlug },
      })
      const results = applied?.capabilityApplyFixes?.applied || []
      setFixState((state) => ({ ...state, results }))
      await refetch()
    } catch (fixError) {
      setFixState((state) => ({ ...state, error: fixError.message }))
    }
  }

  const reports = useMemo(
    () => data?.capabilityHealth?.reports || [],
    [data?.capabilityHealth?.reports]
  )
  const report =
    reports.find((item) => item.platform === platform) || reports[0] || null

  const updateCount = (data?.installedSkills || []).filter(
    (skill) => skill.updatable
  ).length
  const runtime = data?.runtimeHealth
  const databaseStatus = runtime?.database.status || 'DOWN'
  const realtimeStatus = runtime?.realtime.status || 'DOWN'
  const cliChecks = data?.capabilityHealth?.cli || []

  const systemCheckResults = [
    databaseStatus === 'UP',
    realtimeStatus === 'UP',
    ...cliChecks.map((item) => item.status === 'UP'),
    updateCount === 0,
  ]
  const totalSystemChecks = systemCheckResults.length
  const passedSystemChecks = systemCheckResults.filter(Boolean).length
  const systemIssueCount = totalSystemChecks - passedSystemChecks

  const filteredAgents = useMemo(() => {
    const items = report?.agents || []
    const q = searchQuery.trim().toLowerCase()
    return items.filter((agent) => {
      const hasIssue =
        agent.status !== 'complete' ||
        (agent.unboundRequiredSkills || []).length > 0 ||
        (agent.missingOptionalSkills || []).length > 0

      if (agentFilter === 'issues' && !hasIssue) return false
      if (agentFilter === 'complete' && agent.status !== 'complete') {
        return false
      }
      if (agentFilter === 'partial' && agent.status !== 'partial') return false
      if (agentFilter === 'notInstalled' && agent.agentInstalled !== false) {
        return false
      }
      if (
        agentFilter === 'unbound' &&
        (agent.unboundRequiredSkills || []).length === 0
      ) {
        return false
      }

      if (!q) return true
      const haystack = [
        agent.name,
        agent.slug,
        ...(agent.missingRequiredSkills || []),
        ...(agent.unboundRequiredSkills || []),
        ...(agent.missingRequiredTools || []),
        ...(agent.missingOptionalSkills || []),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [report, agentFilter, searchQuery])

  const healthBadgeCount =
    systemIssueCount +
    (report
      ? report.agents.filter(
          (a) =>
            a.status !== 'complete' ||
            (a.unboundRequiredSkills || []).length > 0
        ).length
      : 0)

  const healthContent = (
    <div className="health-panel">
      {error && (
        <Alert
          type="error"
          showIcon
          title="能力检查暂时不可用"
          description={error.message}
        />
      )}

      <div
        className={`health-overview-banner${systemIssueCount > 0 ? ' is-issue' : ''}`}
      >
        <div className="health-overview-copy">
          <span className="health-overview-icon">
            {systemIssueCount > 0 ? (
              <CircleAlert size={18} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" />
            )}
          </span>
          <div>
            <strong>
              {systemIssueCount > 0
                ? `发现 ${systemIssueCount} 项系统检查需关注`
                : `系统运行正常 · ${passedSystemChecks}/${totalSystemChecks} 项检查通过`}
            </strong>
            <span>
              最近巡检：
              {formatTime(
                data?.capabilityHealth?.generatedAt || runtime?.serverTime
              )}
            </span>
          </div>
        </div>
        <Button
          icon={<RefreshCw size={14} aria-hidden="true" />}
          loading={loading}
          onClick={() => void refetch()}
        >
          重新检查
        </Button>
      </div>

      <div className="health-check-grid">
        <SystemCheckCard
          icon={Database}
          name="任务数据库"
          status={databaseStatus}
          message={
            runtime?.database.message ||
            (loading
              ? '检查中…'
              : databaseStatus === 'UP'
                ? '数据库连接正常'
                : '未连接')
          }
        />
        <SystemCheckCard
          icon={PlugZap}
          name="实时连接"
          status={realtimeStatus}
          message={
            runtime?.realtime.message ||
            (loading
              ? '检查中…'
              : realtimeStatus === 'UP'
                ? '实时订阅服务正常'
                : '未连接')
          }
        />
        {cliChecks.map((item) => (
          <SystemCheckCard
            key={item.id}
            icon={TerminalSquare}
            cliTool={item.id}
            name={item.name}
            status={item.status}
            message={item.message}
            detail={item.path}
          />
        ))}
        <SystemCheckCard
          icon={Wrench}
          name="Skill 更新"
          status={updateCount > 0 ? 'DOWN' : 'UP'}
          message={
            updateCount > 0
              ? `${updateCount} 个 Skill 可更新`
              : '当前没有待更新 Skill'
          }
          detail={updateCount > 0 ? '可前往插件与 Skill 逐项确认更新' : ''}
        />
      </div>

      <div className="health-section">
        <div className="health-filter-bar">
          <Segmented
            value={report?.platform || platform}
            options={reports.map((item) => ({
              label: (
                <span className="health-platform-opt">
                  <AgentToolIcon tool={item.platform} size={13} />
                  <span>{platformLabel[item.platform] || item.platform}</span>
                </span>
              ),
              value: item.platform,
            }))}
            onChange={(val) => setPlatform(val)}
          />
          <div className="health-filter-right">
            <Input
              allowClear
              size="small"
              className="health-agent-search"
              prefix={<Search size={13} aria-hidden="true" />}
              placeholder="搜索岗位或缺失 Skill…"
              aria-label="搜索岗位或缺失 Skill"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Button
              size="small"
              type={agentFilter === 'issues' ? 'default' : 'text'}
              onClick={() =>
                setAgentFilter((prev) => (prev === 'issues' ? 'all' : 'issues'))
              }
            >
              {agentFilter === 'issues' ? '查看全部岗位' : '只看需处理'}
            </Button>
          </div>
        </div>

        {report && (
          <div
            className="health-stat-grid"
            aria-label={`${platformLabel[report.platform] || report.platform} 能力统计`}
          >
            {[
              { key: 'all', label: '岗位总数', value: report.summary.total },
              {
                key: 'complete',
                label: '完整可用',
                value: report.summary.complete,
              },
              {
                key: 'partial',
                label: '部分可用',
                value: report.summary.partial,
              },
              {
                key: 'notInstalled',
                label: '未安装',
                value: report.summary.notInstalled,
              },
              {
                key: 'unbound',
                label: '未绑定 Skill',
                value: report.summary.unbound,
              },
            ].map((stat) => {
              const active = agentFilter === stat.key
              return (
                <button
                  key={stat.key}
                  type="button"
                  className={`health-stat-btn${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() =>
                    setAgentFilter((prev) =>
                      prev === stat.key ? 'issues' : stat.key
                    )
                  }
                >
                  <span>{stat.label}</span>
                  <strong>{stat.value}</strong>
                </button>
              )
            })}
          </div>
        )}

        <div className="health-agent-list">
          {filteredAgents.map((agent) => {
            const hasIssue =
              agent.status !== 'complete' ||
              (agent.unboundRequiredSkills || []).length > 0
            return (
              <div
                key={agent.slug}
                className={`health-agent-card${hasIssue ? ' is-issue' : ''}`}
              >
                <div className="health-agent-head">
                  <span
                    className={`health-status-dot${hasIssue ? ' is-warn' : ' is-ok'}`}
                    aria-hidden="true"
                  />
                  <div className="health-agent-title">
                    <strong>{agent.name}</strong>
                    <code>{agent.slug}</code>
                  </div>
                  <div className="health-agent-actions">
                    {hasIssue && (
                      <Button size="small" onClick={() => openFixPlan(agent)}>
                        修复
                      </Button>
                    )}
                    <Tag
                      color={hasIssue ? 'warning' : 'success'}
                      style={{ margin: 0 }}
                    >
                      {hasIssue ? '需要处理' : '完整可用'}
                    </Tag>
                  </div>
                </div>

                <div className="health-issue-list">
                  {agent.missingRequiredSkills.length > 0 && (
                    <div className="health-issue-chip is-warn">
                      <Wrench size={12} aria-hidden="true" />
                      <span>
                        缺少必需 Skill：{agent.missingRequiredSkills.join('、')}
                      </span>
                    </div>
                  )}
                  {agent.unboundRequiredSkills.length > 0 && (
                    <div className="health-issue-chip is-warn">
                      <Link2Off size={12} aria-hidden="true" />
                      <span>
                        软链接未绑定：{agent.unboundRequiredSkills.join('、')}
                      </span>
                    </div>
                  )}
                  {agent.missingRequiredTools.length > 0 && (
                    <div className="health-issue-chip is-warn">
                      <TerminalSquare size={12} aria-hidden="true" />
                      <span>
                        缺少 CLI：{agent.missingRequiredTools.join('、')}
                      </span>
                    </div>
                  )}
                  {agent.missingOptionalSkills.length > 0 && (
                    <div className="health-issue-chip">
                      <Wrench size={12} aria-hidden="true" />
                      <span>
                        可选 Skill 未安装：
                        {agent.missingOptionalSkills.join('、')}
                      </span>
                    </div>
                  )}
                  {!hasIssue && agent.missingOptionalSkills.length === 0 && (
                    <span className="health-ok-copy">
                      岗位所需能力与软链接绑定均正常。
                    </span>
                  )}
                </div>

                {agent.suggestions.length > 0 && (
                  <Typography.Paragraph
                    type="secondary"
                    className="health-suggestion"
                  >
                    建议：{agent.suggestions.join(' ')}
                  </Typography.Paragraph>
                )}
              </div>
            )
          })}
        </div>

        {!loading && report && filteredAgents.length === 0 && (
          <div className="health-empty-card">
            <CheckCircle2 size={22} aria-hidden="true" />
            <strong>
              {searchQuery.trim()
                ? '没有匹配的岗位'
                : '当前筛选下没有需要处理的岗位问题'}
            </strong>
            <span>
              {searchQuery.trim()
                ? '试试其他关键词或清空搜索框。'
                : '可点击上方“岗位总数”或“查看全部岗位”浏览完整状态。'}
            </span>
          </div>
        )}
      </div>
    </div>
  )

  const renderContent = () => {
    switch (activeTab) {
      case 'appearance':
        return <AppearanceSettings />
      case 'actions':
        return <ActionRegistrySettings />
      case 'workflows':
        return <WorkflowTemplateEditor />
      case 'ops-presets':
        return <OpsPresetsSettings />
      case 'projects':
        return <WorkspaceProjects />
      case 'knowledge':
        return <KnowledgeSettings />
      case 'updates':
        return <AppUpdateSettings />
      case 'security':
        return <AccountSecuritySettings />
      case 'maintenance':
        return <LocalDataMaintenance />
      case 'health':
      default:
        return healthContent
    }
  }

  return (
    <section className="workspace-view capability-health">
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
          <div className="section-kicker">团队设置与巡检</div>
          <h1>设置与健康</h1>
          <p>管理外观主题、工作区项目、知识库检索与岗位能力健康巡检。</p>
        </div>
      </div>

      <div className="settings-shell">
        <nav className="settings-nav" aria-label="设置分类">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="settings-nav-group">
              <div className="settings-nav-label">{group.title}</div>
              <div className="settings-nav-list">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`settings-nav-item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleTabChange(item.key)}
                    >
                      <Icon size={14} aria-hidden="true" />
                      <span>{item.label}</span>
                      {item.key === 'health' && healthBadgeCount > 0 && (
                        <span className="settings-nav-badge">
                          {healthBadgeCount}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="settings-content">{renderContent()}</div>
      </div>

      <Modal
        open={fixState.open}
        title={`修复方案 · ${fixState.agentName}`}
        width={640}
        onCancel={() => setFixState((state) => ({ ...state, open: false }))}
        footer={[
          <Button
            key="close"
            onClick={() => setFixState((state) => ({ ...state, open: false }))}
          >
            关闭
          </Button>,
          <Button
            key="apply"
            type="primary"
            loading={applying}
            disabled={
              fixState.loading || !fixState.items.some((item) => item.canApply)
            }
            onClick={runFixes}
          >
            执行修复
          </Button>,
        ]}
      >
        {fixState.loading && (
          <p className="health-suggestion">正在生成修复方案…</p>
        )}
        {!fixState.loading && fixState.items.length === 0 && (
          <p className="health-suggestion">没有需要修复的问题。</p>
        )}
        {fixState.items.map((item) => (
          <div
            key={`${item.kind}-${item.name}`}
            className="capability-fix-item"
          >
            <Flex align="center" gap={8} wrap>
              <strong>{item.title}</strong>
              <Tag color={item.canApply ? 'blue' : 'default'}>
                {item.canApply ? '可自动修复' : '需要手动'}
              </Tag>
              {item.severity === 'optional' && <Tag>可选</Tag>}
            </Flex>
            <ol>
              {item.steps.map((step) => (
                <li key={step.title}>
                  {step.title}
                  {step.detail && <code>{step.detail}</code>}
                </li>
              ))}
            </ol>
            {item.blockedReason && (
              <p className="health-suggestion">{item.blockedReason}</p>
            )}
          </div>
        ))}
        {fixState.results.length > 0 && (
          <div className="capability-fix-results">
            <strong>执行结果</strong>
            {fixState.results.map((result) => (
              <p key={result.skill}>
                {result.ok ? '✓' : '✗'} {result.message}
              </p>
            ))}
          </div>
        )}
        {fixState.error && (
          <Alert type="error" showIcon title={fixState.error} />
        )}
      </Modal>
    </section>
  )
}

export default CapabilityHealthCenter
