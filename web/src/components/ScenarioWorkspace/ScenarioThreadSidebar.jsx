import { useEffect, useRef, useState } from 'react'

import { Button, Input, Tooltip } from 'antd'
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Folder,
  FolderGit2,
  FolderPlus,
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
const AGENT_FILTER_STORAGE_KEY = 'pdt-sidebar-agent-filter'
const AGENT_FILTER_OPTIONS = [
  { key: 'codex', label: 'Codex', tool: 'codex' },
  { key: 'deepseek-harness', label: 'DSH', tool: 'deepseek-harness' },
  { key: 'antigravity', label: 'AGY', tool: 'antigravity' },
]
const DEFAULT_AGENT_FILTER = AGENT_FILTER_OPTIONS[0].key
const VALID_AGENT_FILTER_KEYS = new Set(
  AGENT_FILTER_OPTIONS.map((opt) => opt.key)
)

const readSavedAgentFilter = () => {
  try {
    const raw = window.localStorage.getItem(AGENT_FILTER_STORAGE_KEY)
    return raw && VALID_AGENT_FILTER_KEYS.has(raw) ? raw : DEFAULT_AGENT_FILTER
  } catch {
    return DEFAULT_AGENT_FILTER
  }
}

const saveAgentFilter = (value) => {
  try {
    window.localStorage.setItem(AGENT_FILTER_STORAGE_KEY, value)
  } catch {
    // ignore storage errors
  }
}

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
  onStartResize,
  onResetResize,
  sidebarDragging = false,
  activeThreadKey,
  onSelectThread,
  onCreateThread,
  onAdoptProject,
  adoptingProjectId = null,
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
  unreadThreadKeys = null,
  loading = false,
  renderScenarioIcon,
}) => {
  const [expandedProjects, setExpandedProjects] = useState({})
  const [showAllStandalone, setShowAllStandalone] = useState(false)
  const [showAllByProject, setShowAllByProject] = useState({})
  const [agentFilter, setAgentFilter] = useState(readSavedAgentFilter)
  const [editingKey, setEditingKey] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const renameInputRef = useRef(null)

  const handleAgentFilterChange = (nextKey) => {
    setAgentFilter(nextKey)
    saveAgentFilter(nextKey)
  }

  const activeAgentLabel =
    AGENT_FILTER_OPTIONS.find((opt) => opt.key === agentFilter)?.label || ''
  const matchesAgentFilter = (item) =>
    !item.platform || item.platform === agentFilter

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
  const unreadSet =
    unreadThreadKeys instanceof Set
      ? unreadThreadKeys
      : new Set(unreadThreadKeys || [])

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
      matchesAgentFilter(item) &&
      (!q ||
        String(item.title || '')
          .toLowerCase()
          .includes(q) ||
        String(item.lastMessagePreview || '')
          .toLowerCase()
          .includes(q))
  )
  const visibleStandalone =
    showAllStandalone || q
      ? allStandalone
      : allStandalone.slice(0, THREAD_PREVIEW_LIMIT)
  const hiddenStandaloneCount = Math.max(
    0,
    allStandalone.length - visibleStandalone.length
  )

  const projectEntries = projectThreads
    .map((project) => {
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
      const agentThreads = projectAllThreads.filter(matchesAgentFilter)
      agentThreads.sort((a, b) => {
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
        if (pinDiff !== 0) return pinDiff
        const aHasOrder = typeof a.nativeOrder === 'number'
        const bHasOrder = typeof b.nativeOrder === 'number'
        if (aHasOrder && bHasOrder) return a.nativeOrder - b.nativeOrder
        if (aHasOrder) return -1
        if (bHasOrder) return 1
        return 0
      })
      const projectBelongsToAgent =
        agentThreads.length > 0 ||
        (Array.isArray(project.platforms) &&
          project.platforms.includes(agentFilter))

      if (!projectBelongsToAgent) {
        return null
      }

      const projectMatchesName =
        !q ||
        String(project.projectName || '')
          .toLowerCase()
          .includes(q)
      const filteredProjectThreads = q
        ? agentThreads.filter(
            (t) =>
              projectMatchesName ||
              String(t.title || '')
                .toLowerCase()
                .includes(q) ||
              String(t.lastMessagePreview || '')
                .toLowerCase()
                .includes(q)
          )
        : agentThreads

      if (q && !projectMatchesName && filteredProjectThreads.length === 0) {
        return null
      }

      const containsActive =
        activeThreadKey === project.projectId ||
        activeThreadKey === project.threadKey ||
        String(activeThreadKey || '').startsWith(
          `project:${project.projectId}:`
        ) ||
        agentThreads.some((t) => t.threadKey === activeThreadKey)

      const showAll = Boolean(showAllByProject[project.projectId]) || q
      const visibleThreads = showAll
        ? filteredProjectThreads
        : filteredProjectThreads.slice(0, THREAD_PREVIEW_LIMIT)
      const hiddenCount = Math.max(
        0,
        filteredProjectThreads.length - visibleThreads.length
      )
      const activeTaskCount = filteredProjectThreads.reduce(
        (sum, t) => sum + (t.activeTaskCount || 0),
        0
      )
      const latestActivityMs = filteredProjectThreads.reduce((max, t) => {
        const ts = t.lastActivityAt ? new Date(t.lastActivityAt).getTime() : 0
        return ts > max ? ts : max
      }, 0)

      return {
        project,
        filteredProjectThreads,
        containsActive,
        visibleThreads,
        hiddenCount,
        activeTaskCount,
        latestActivityMs,
      }
    })
    .filter(Boolean)

  projectEntries.sort((a, b) => {
    const aPos = a.project.nativePositions?.[agentFilter]
    const bPos = b.project.nativePositions?.[agentFilter]
    const aHasPos = typeof aPos === 'number'
    const bHasPos = typeof bPos === 'number'
    if (aHasPos && bHasPos) return aPos - bPos
    if (aHasPos) return -1
    if (bHasPos) return 1
    const aHas = a.filteredProjectThreads.length > 0 ? 1 : 0
    const bHas = b.filteredProjectThreads.length > 0 ? 1 : 0
    if (aHas !== bHas) return bHas - aHas
    return b.latestActivityMs - a.latestActivityMs
  })

  for (const entry of projectEntries) {
    entry.isExpanded =
      expandedProjects[entry.project.projectId] !== undefined
        ? Boolean(expandedProjects[entry.project.projectId])
        : Boolean(q) || entry.containsActive
  }

  const anyProjectExpanded = projectEntries.some((entry) => entry.isExpanded)

  const handleToggleAllProjects = () => {
    const nextExpanded = !anyProjectExpanded
    const nextMap = {}
    for (const project of projectThreads) {
      nextMap[project.projectId] = nextExpanded
    }
    setExpandedProjects(nextMap)
  }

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
    const unread = !active && unreadSet.has(item.threadKey)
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
          {item.platform ? (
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
          {unread ? (
            <span
              className="scenario-thread-unread"
              title="有新回复"
              aria-label="有新回复"
            >
              新回复
            </span>
          ) : item.activeTaskCount > 0 ? (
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

        <div
          className="scenario-agent-filter"
          role="tablist"
          aria-label="筛选本地 Agent"
        >
          {AGENT_FILTER_OPTIONS.map((opt) => {
            const active = agentFilter === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`scenario-agent-filter-btn${active ? ' is-active' : ''}`}
                onClick={() => handleAgentFilterChange(opt.key)}
              >
                {opt.tool && <AgentToolIcon tool={opt.tool} size={11} />}
                <span>{opt.label}</span>
              </button>
            )
          })}
        </div>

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
            {`暂无 ${activeAgentLabel} 独立线程`}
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
          {projectEntries.length > 0 && (
            <Tooltip
              title={
                anyProjectExpanded ? '一键折叠全部项目' : '一键展开全部项目'
              }
            >
              <button
                type="button"
                className="scenario-group-add"
                aria-label={
                  anyProjectExpanded ? '一键折叠全部项目' : '一键展开全部项目'
                }
                onClick={handleToggleAllProjects}
              >
                {anyProjectExpanded ? (
                  <ChevronsDownUp size={13} aria-hidden="true" />
                ) : (
                  <ChevronsUpDown size={13} aria-hidden="true" />
                )}
              </button>
            </Tooltip>
          )}
        </div>

        {projectEntries.length === 0 ? (
          <p className="scenario-empty-hint">
            {`暂无 ${activeAgentLabel} 关联项目`}
          </p>
        ) : (
          <div className="scenario-project-groups">
            {projectEntries.map(
              ({
                project,
                filteredProjectThreads,
                isExpanded,
                visibleThreads,
                hiddenCount,
                activeTaskCount,
              }) => {
                const isRegisteredProject =
                  project.gitValid !== false &&
                  !String(project.projectId || '').startsWith('local:')
                return (
                  <div
                    key={project.projectId}
                    className="scenario-project-group"
                  >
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
                        {isRegisteredProject ? (
                          <FolderGit2 size={14} aria-hidden="true" />
                        ) : (
                          <Folder size={14} aria-hidden="true" />
                        )}
                        <span className="scenario-project-name">
                          {project.projectName}
                        </span>
                        {activeTaskCount > 0 && (
                          <span
                            className="scenario-active-dot"
                            title={`${activeTaskCount} 个进行中事项`}
                          />
                        )}
                      </button>
                      {isRegisteredProject ? (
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
                      ) : project.rootPath ? (
                        <>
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
                          {onAdoptProject && (
                            <Tooltip title="纳管为工作区项目">
                              <button
                                type="button"
                                className="scenario-project-add scenario-project-adopt"
                                aria-label={`纳管项目 ${project.projectName} 为工作区`}
                                disabled={
                                  adoptingProjectId === project.projectId
                                }
                                onClick={(event) => {
                                  event.stopPropagation()
                                  onAdoptProject(project)
                                }}
                              >
                                <FolderPlus size={12} aria-hidden="true" />
                              </button>
                            </Tooltip>
                          )}
                        </>
                      ) : null}
                    </div>

                    {isExpanded && (
                      <div className="scenario-project-threads">
                        {filteredProjectThreads.length === 0 ? (
                          isRegisteredProject || project.rootPath ? (
                            <button
                              type="button"
                              className="scenario-thread-empty-btn"
                              onClick={() =>
                                onCreateThread?.(project.projectId)
                              }
                            >
                              暂无线程，点击开始新对话
                            </button>
                          ) : (
                            <p className="scenario-empty-hint scenario-thread-empty">
                              暂无活跃线程
                            </p>
                          )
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
              }
            )}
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
              const unread = !active && unreadSet.has(threadKey)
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
                      {unread ? (
                        <span
                          className="scenario-thread-unread"
                          title="有新回复"
                          aria-label="有新回复"
                        >
                          新回复
                        </span>
                      ) : (
                        <span className="scenario-list-time">
                          {formatRelativeTime(scenario.lastActivityAt)}
                        </span>
                      )}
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
      {onStartResize && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="调整左侧栏宽度"
          title="拖拽调整宽度（双击复位）"
          className={`scenario-sidebar-resizer${sidebarDragging ? ' is-dragging' : ''}`}
          onPointerDown={onStartResize}
          onDoubleClick={onResetResize}
        />
      )}
    </aside>
  )
}

export default ScenarioThreadSidebar
