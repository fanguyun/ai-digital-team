import { useEffect, useRef, useState } from 'react'

import { Button, Input, Tooltip } from 'antd'
import {
  ChevronDown,
  ChevronRight,
  FolderGit2,
  Menu,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  SquarePen,
  Trash2,
} from 'lucide-react'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

import { applyThreadPrefs } from './threadPrefs'

const THREAD_PREVIEW_LIMIT = 5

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
  if (diffDay < 7) return `${diffDay}天`
  return `${date.getMonth() + 1}/${date.getDate()}`
}

const ScenarioThreadSidebar = ({
  sidebarRef,
  activeThreadKey,
  onSelectThread,
  onCreateThread,
  onDeleteThread,
  onTogglePinThread,
  onRenameThread,
  onOpenCreateScenario,
  onOpenEditScenario,
  onOpenMobileSidebar,
  searchQuery,
  onSearchChange,
  scenarios = [],
  projectThreads = [],
  standaloneThreads = [],
  draftThreads = [],
  threadPrefs = {},
  loading = false,
  renderScenarioIcon,
}) => {
  const [expandedProjects, setExpandedProjects] = useState({})
  const [showAllStandalone, setShowAllStandalone] = useState(false)
  const [showAllByProject, setShowAllByProject] = useState({})
  const [editingKey, setEditingKey] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const renameInputRef = useRef(null)

  useEffect(() => {
    if (editingKey) {
      renameInputRef.current?.focus?.()
      renameInputRef.current?.select?.()
    }
  }, [editingKey])

  const startRename = (item) => {
    setEditingKey(item.threadKey)
    setEditingTitle(item.title || '')
  }

  const commitRename = () => {
    if (!editingKey) return
    onRenameThread?.(editingKey, editingTitle)
    setEditingKey(null)
    setEditingTitle('')
  }

  const cancelRename = () => {
    setEditingKey(null)
    setEditingTitle('')
  }

  const q = String(searchQuery || '')
    .trim()
    .toLowerCase()

  // Merge drafts + persisted standalone threads (deduplicated by threadKey)
  const standaloneMap = new Map()
  for (const draft of draftThreads) {
    if (!draft.projectId) standaloneMap.set(draft.threadKey, draft)
  }
  for (const item of standaloneThreads) {
    if (!standaloneMap.has(item.threadKey)) {
      standaloneMap.set(item.threadKey, item)
    }
  }
  const allStandalone = applyThreadPrefs(
    [...standaloneMap.values()],
    threadPrefs
  ).filter(
    (item) =>
      !q ||
      String(item.title || '')
        .toLowerCase()
        .includes(q) ||
      String(item.lastMessagePreview || '')
        .toLowerCase()
        .includes(q)
  )
  const visibleStandalone =
    showAllStandalone || q
      ? allStandalone
      : allStandalone.slice(0, THREAD_PREVIEW_LIMIT)
  const hiddenStandaloneCount = Math.max(
    0,
    allStandalone.length - visibleStandalone.length
  )

  const filteredScenarios = scenarios.filter(
    (item) =>
      !q ||
      String(item.name || '')
        .toLowerCase()
        .includes(q) ||
      String(item.description || '')
        .toLowerCase()
        .includes(q)
  )

  const renderThreadRow = (item) => {
    const active = activeThreadKey === item.threadKey
    const isLocalRun = item.source === 'local-run'
    const isEditing = editingKey === item.threadKey
    const displayTime = formatRelativeTime(
      item.lastActivityAt || item.createdAt
    )

    if (isEditing) {
      return (
        <div
          key={item.threadKey}
          className={`scenario-thread-row is-editing${active ? ' is-active' : ''}`}
        >
          <input
            ref={renameInputRef}
            type="text"
            aria-label="重命名线程"
            className="scenario-thread-rename-input"
            value={editingTitle}
            onChange={(event) => setEditingTitle(event.target.value)}
            onBlur={commitRename}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                commitRename()
              } else if (event.key === 'Escape') {
                event.preventDefault()
                cancelRename()
              }
            }}
          />
        </div>
      )
    }

    return (
      <div
        key={item.threadKey}
        className={`scenario-thread-row${active ? ' is-active' : ''}${item.pinned ? ' is-pinned' : ''}`}
      >
        <button
          type="button"
          className="scenario-thread-btn"
          aria-current={active ? 'page' : undefined}
          title={item.title}
          onClick={() => onSelectThread?.(item.threadKey)}
          onDoubleClick={() => {
            if (onRenameThread) startRename(item)
          }}
        >
          {isLocalRun && item.platform ? (
            <span className="scenario-thread-icon">
              <AgentToolIcon tool={item.platform} size={12} />
            </span>
          ) : (
            <MessageSquare
              size={12}
              aria-hidden="true"
              className="scenario-thread-icon"
            />
          )}
          <span className="scenario-thread-title">
            {item.title || '新线程'}
          </span>
          {item.pinned && (
            <Pin
              size={10}
              aria-hidden="true"
              className="scenario-thread-pin-mark"
            />
          )}
          {item.activeTaskCount > 0 ? (
            <span
              className="scenario-active-dot"
              title={`${item.activeTaskCount} 个进行中事项`}
            />
          ) : (
            displayTime && (
              <span className="scenario-thread-time">{displayTime}</span>
            )
          )}
        </button>

        <div className="scenario-thread-actions">
          {onTogglePinThread && (
            <button
              type="button"
              className="scenario-thread-action-btn"
              aria-label={
                item.pinned
                  ? `取消置顶 ${item.title || '新线程'}`
                  : `置顶 ${item.title || '新线程'}`
              }
              title={item.pinned ? '取消置顶' : '置顶'}
              onClick={(event) => {
                event.stopPropagation()
                onTogglePinThread(item.threadKey)
              }}
            >
              {item.pinned ? (
                <PinOff size={11} aria-hidden="true" />
              ) : (
                <Pin size={11} aria-hidden="true" />
              )}
            </button>
          )}
          {onRenameThread && (
            <button
              type="button"
              className="scenario-thread-action-btn"
              aria-label={`重命名 ${item.title || '新线程'}`}
              title="重命名"
              onClick={(event) => {
                event.stopPropagation()
                startRename(item)
              }}
            >
              <Pencil size={11} aria-hidden="true" />
            </button>
          )}
          {onDeleteThread && !isLocalRun && (
            <button
              type="button"
              className="scenario-thread-delete"
              aria-label={`删除线程 ${item.title || '新线程'}`}
              title="删除线程"
              onClick={(event) => {
                event.stopPropagation()
                onDeleteThread(item.threadKey)
              }}
            >
              <Trash2 size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <aside
      ref={sidebarRef}
      className="scenario-sidebar"
      aria-label="线程、项目与场景列表"
    >
      <div className="scenario-sidebar-head">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenMobileSidebar}
          aria-label="打开导航"
        >
          <Menu size={18} aria-hidden="true" />
        </button>
        <Input
          size="small"
          allowClear
          prefix={<Search size={13} aria-hidden="true" />}
          placeholder="搜索线程、项目或场景"
          aria-label="搜索线程、项目或场景"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
        />
        <Tooltip title="新开线程">
          <Button
            size="small"
            type="text"
            aria-label="新开线程"
            icon={<SquarePen size={15} />}
            onClick={() => onCreateThread?.(null)}
          />
        </Tooltip>
      </div>

      <div className="scenario-sidebar-scroll">
        <button
          type="button"
          className="scenario-new-thread-btn"
          onClick={() => onCreateThread?.(null)}
        >
          <SquarePen size={13} aria-hidden="true" />
          <span>新开线程</span>
        </button>

        {/* 分组 1：线程（无项目） */}
        <div className="scenario-group-header" style={{ marginTop: 12 }}>
          <span>线程</span>
          <button
            type="button"
            className="scenario-group-add"
            aria-label="新开无项目线程"
            onClick={() => onCreateThread?.(null)}
          >
            <Plus size={13} aria-hidden="true" />
          </button>
        </div>

        {allStandalone.length === 0 ? (
          <p className="scenario-empty-hint scenario-thread-empty">
            暂无独立线程
          </p>
        ) : (
          <div className="scenario-thread-list">
            {visibleStandalone.map(renderThreadRow)}
            {!q && allStandalone.length > THREAD_PREVIEW_LIMIT && (
              <button
                type="button"
                className="scenario-thread-more-btn"
                onClick={() => setShowAllStandalone((prev) => !prev)}
              >
                {showAllStandalone
                  ? '收起'
                  : `查看更多（还有 ${hiddenStandaloneCount} 个）`}
              </button>
            )}
          </div>
        )}

        {/* 分组 2：项目（按项目分组，默认展示最近 5 个线程） */}
        <div className="scenario-group-header" style={{ marginTop: 16 }}>
          <span>项目</span>
        </div>

        {projectThreads.length === 0 ? (
          <p className="scenario-empty-hint">暂无工作区项目。</p>
        ) : (
          <div className="scenario-project-groups">
            {projectThreads.map((project) => {
              const mergedMap = new Map()
              for (const draft of draftThreads) {
                if (draft.projectId === project.projectId) {
                  mergedMap.set(draft.threadKey, draft)
                }
              }
              for (const item of project.threads || []) {
                if (!mergedMap.has(item.threadKey)) {
                  mergedMap.set(item.threadKey, item)
                }
              }
              const projectAllThreads = applyThreadPrefs(
                [...mergedMap.values()],
                threadPrefs
              )
              const projectMatchesName =
                !q ||
                String(project.projectName || '')
                  .toLowerCase()
                  .includes(q)
              const filteredProjectThreads = q
                ? projectAllThreads.filter(
                    (t) =>
                      projectMatchesName ||
                      String(t.title || '')
                        .toLowerCase()
                        .includes(q) ||
                      String(t.lastMessagePreview || '')
                        .toLowerCase()
                        .includes(q)
                  )
                : projectAllThreads

              if (
                q &&
                !projectMatchesName &&
                filteredProjectThreads.length === 0
              ) {
                return null
              }

              const containsActive =
                activeThreadKey === project.threadKey ||
                String(activeThreadKey || '').startsWith(
                  `project:${project.projectId}:`
                ) ||
                projectAllThreads.some((t) => t.threadKey === activeThreadKey)
              const isExpanded =
                expandedProjects[project.projectId] !== undefined
                  ? Boolean(expandedProjects[project.projectId])
                  : Boolean(q) || containsActive || projectAllThreads.length > 0

              const showAll = Boolean(showAllByProject[project.projectId]) || q
              const visibleThreads = showAll
                ? filteredProjectThreads
                : filteredProjectThreads.slice(0, THREAD_PREVIEW_LIMIT)
              const hiddenCount = Math.max(
                0,
                filteredProjectThreads.length - visibleThreads.length
              )

              return (
                <div key={project.projectId} className="scenario-project-group">
                  <div className="scenario-project-head">
                    <button
                      type="button"
                      className="scenario-project-toggle"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedProjects((prev) => ({
                          ...prev,
                          [project.projectId]: !isExpanded,
                        }))
                      }
                    >
                      {isExpanded ? (
                        <ChevronDown size={12} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={12} aria-hidden="true" />
                      )}
                      <FolderGit2 size={14} aria-hidden="true" />
                      <span className="scenario-project-name">
                        {project.projectName}
                      </span>
                      {project.activeTaskCount > 0 && (
                        <span
                          className="scenario-active-dot"
                          title={`${project.activeTaskCount} 个进行中事项`}
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      className="scenario-project-add"
                      aria-label={`在 ${project.projectName} 下新开线程`}
                      title={`在 ${project.projectName} 下新开线程`}
                      onClick={() => {
                        setExpandedProjects((prev) => ({
                          ...prev,
                          [project.projectId]: true,
                        }))
                        onCreateThread?.(project.projectId)
                      }}
                    >
                      <Plus size={12} aria-hidden="true" />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="scenario-project-threads">
                      {filteredProjectThreads.length === 0 ? (
                        <button
                          type="button"
                          className="scenario-thread-empty-btn"
                          onClick={() => onCreateThread?.(project.projectId)}
                        >
                          暂无线程，点击开始新对话
                        </button>
                      ) : (
                        <>
                          {visibleThreads.map(renderThreadRow)}
                          {!q &&
                            filteredProjectThreads.length >
                              THREAD_PREVIEW_LIMIT && (
                              <button
                                type="button"
                                className="scenario-thread-more-btn"
                                onClick={() =>
                                  setShowAllByProject((prev) => ({
                                    ...prev,
                                    [project.projectId]:
                                      !prev[project.projectId],
                                  }))
                                }
                              >
                                {showAllByProject[project.projectId]
                                  ? '收起'
                                  : `查看更多（还有 ${hiddenCount} 个）`}
                              </button>
                            )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* 分组 3：场景（保留原有场景模板） */}
        <div className="scenario-group-header" style={{ marginTop: 16 }}>
          <span>场景</span>
          <button
            type="button"
            className="scenario-group-add"
            onClick={onOpenCreateScenario}
            aria-label="添加自定义场景"
          >
            <Plus size={13} aria-hidden="true" />
          </button>
        </div>

        {loading && scenarios.length === 0 ? (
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
                  onClick={() => onSelectThread?.(threadKey)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelectThread?.(threadKey)
                    }
                  }}
                >
                  <span
                    className={`scenario-icon-badge icon-${scenario.icon || 'sparkles'}`}
                  >
                    {renderScenarioIcon?.(scenario.icon, 16)}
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
                    onClick={(e) => onOpenEditScenario?.(scenario, e)}
                  >
                    <Settings size={13} aria-hidden="true" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </aside>
  )
}

export default ScenarioThreadSidebar
