import {
  FolderGit2,
  Inbox,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react'

export const WORKSPACE_VIEW_META = {
  overview: {
    label: '团队总览',
    description: '查看数字办公室、员工实时状态与效率指标',
  },
  tasks: {
    label: '任务',
    description: '创建、派发与验收本地 Agent 任务',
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
    label: '能力健康',
    description: '检查岗位 Skill、软链接、CLI 与运行时连接',
  },
}

const WorkspaceTopbar = ({
  workspaceView,
  systemState,
  actionCount = 0,
  theme,
  onToggleTheme,
  onOpenSidebar,
  onOpenCommandPalette,
  onNavigate,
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
        <nav className="breadcrumbs" aria-label="当前位置">
          <FolderGit2 size={15} aria-hidden="true" />
          <button
            type="button"
            className="breadcrumb-root"
            onClick={() => onNavigate('overview')}
          >
            个人数字团队
          </button>
          <span aria-hidden="true">/</span>
          <span className="breadcrumb-current" aria-current="page">
            {currentMeta.label}
          </span>
        </nav>
      </div>

      <div className="top-actions">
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
          aria-label="打开能力健康与团队设置"
          title="能力健康与团队设置"
          onClick={() => onNavigate('health')}
        >
          <Settings size={16} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}

export default WorkspaceTopbar
