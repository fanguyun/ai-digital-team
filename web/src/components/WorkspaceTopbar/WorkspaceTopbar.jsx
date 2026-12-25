import {
  FolderGit2,
  Inbox,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react'

export const WORKSPACE_VIEW_META = {
  overview: {
    label: '团队总览',
    description: '查看数字办公室、员工实时状态与效率指标',
  },
  'agent-office': {
    label: 'Agent Office',
    description: '进入 3D 办公室，查看岗位和当前任务',
  },
  tasks: {
    label: '任务',
    description: '创建、派发与验收本地 Agent 任务',
  },
  calendar: {
    label: '日程与待办',
    description: '读写本地 macOS 日历、管理待办排期，并一键指派数字员工协办',
  },
  runbooks: {
    label: '场景快启',
    description: '按场景与项目对话式持续执行任务、运维快启与 AI 工作流',
  },
  runs: {
    label: '运行记录',
    description: '追踪任务阶段、日志、模型与 Token 消耗',
  },
  actions: {
    label: '待处理',
    description: '集中处理待批准、待验收、阻塞与异常事项',
  },
  report: {
    label: '工作总结',
    description: '按周期汇总团队交付、贡献与成本统计',
  },
  market: {
    label: '插件市场',
    description: '浏览、更新与管理岗位 Skill 能力',
  },
  apps: {
    label: '应用中心',
    description: '管理与快速打开异地组网服务入口',
  },
  health: {
    label: '设置与健康',
    description: '配置外观主题、工作区项目、知识库与能力健康巡检',
  },
}

const WorkspaceTopbar = ({
  workspaceView,
  systemState,
  actionCount = 0,
  theme,
  onToggleTheme,
  onOpenSidebar,
  sidebarCollapsed = false,
  onToggleSidebarCollapse,
  onOpenCommandPalette,
  onOpenQuickLauncher,
  onNavigate,
  onRefresh,
  refreshing = false,
  onOpenSettings,
}) => {
  const currentMeta =
    WORKSPACE_VIEW_META[workspaceView] || WORKSPACE_VIEW_META.overview

  return (
    <header className="topbar workspace-topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        {onToggleSidebarCollapse && (
          <button
            type="button"
            className="round-action sidebar-collapse-toggle"
            onClick={onToggleSidebarCollapse}
            aria-label={
              sidebarCollapsed
                ? '展开侧边栏（快捷键 ⌘B）'
                : '折叠侧边栏（快捷键 ⌘B）'
            }
            aria-pressed={sidebarCollapsed}
            title={sidebarCollapsed ? '展开侧边栏 (⌘B)' : '折叠侧边栏 (⌘B)'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={15} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={15} aria-hidden="true" />
            )}
          </button>
        )}
        <nav className="breadcrumbs" aria-label="当前位置">
          <FolderGit2 size={15} aria-hidden="true" />
          <button
            type="button"
            className="breadcrumb-root"
            onClick={() => onNavigate('overview')}
          >
            Flock
          </button>
          <span aria-hidden="true">/</span>
          <span className="breadcrumb-current" aria-current="page">
            {currentMeta.label}
          </span>
        </nav>
      </div>

      <div className="top-actions">
        {onOpenQuickLauncher && (
          <button
            type="button"
            className="command-trigger topbar-quick-trigger"
            onClick={onOpenQuickLauncher}
            aria-label="打开快速指令（快捷键 ⌘J）"
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>快速指令</span>
            <kbd aria-hidden="true">⌘J</kbd>
          </button>
        )}

        <button
          type="button"
          className="command-trigger"
          onClick={onOpenCommandPalette}
          aria-label="打开快速跳转命令面板（快捷键 ⌘K）"
        >
          <Search size={14} aria-hidden="true" />
          <span>快速跳转…</span>
          <kbd aria-hidden="true">⌘K</kbd>
        </button>

        {actionCount > 0 && workspaceView !== 'actions' && (
          <button
            type="button"
            className="topbar-action-pill"
            onClick={() => onNavigate('actions')}
            aria-label={`有 ${actionCount} 项待处理事项，点击查看`}
          >
            <Inbox size={14} aria-hidden="true" />
            <span>待处理</span>
            <b>{actionCount}</b>
          </button>
        )}

        <div
          className={`status-chip tone-${systemState?.tone || 'idle'}`}
          title={systemState?.label || '本地'}
        >
          <span className="pulse" aria-hidden="true" />
          <span>{systemState?.label || '本地'}</span>
        </div>

        <button
          type="button"
          className={`round-action ${refreshing ? 'is-spinning' : ''}`}
          aria-label="刷新数据"
          aria-busy={refreshing}
          title="刷新当前视图数据"
          onClick={() => {
            if (onRefresh) onRefresh()
            else window.location.reload()
          }}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="round-action"
          aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
          aria-pressed={theme === 'dark'}
          title={theme === 'dark' ? '浅色模式' : '深色模式'}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className={`round-action ${workspaceView === 'health' ? 'is-active' : ''}`}
          aria-label="打开外观与团队设置"
          title="外观与团队设置"
          onClick={() => {
            if (onOpenSettings) onOpenSettings()
            else onNavigate('health')
          }}
        >
          <Settings size={16} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}

export default WorkspaceTopbar
