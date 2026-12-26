import { useEffect, useRef, useState } from 'react'

import {
  FileText,
  FolderTree,
  GitBranch,
  Globe,
  LayoutDashboard,
  PanelRightClose,
  Terminal,
} from 'lucide-react'

import WorkbenchArtifactsTab from './WorkbenchArtifactsTab'
import WorkbenchBrowserTab from './WorkbenchBrowserTab'
import WorkbenchFilesTab from './WorkbenchFilesTab'
import WorkbenchGitTab from './WorkbenchGitTab'
import WorkbenchTerminalTab from './WorkbenchTerminalTab'

const WIDTH_STORAGE_KEY = 'flock.workbench.width'
const MIN_WIDTH = 340
const TAB_ORDER = [
  'overview',
  'files',
  'git',
  'artifacts',
  'terminal',
  'browser',
]

export const loadWorkbenchWidth = (fallback = 420) => {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY))
    if (Number.isFinite(raw) && raw >= MIN_WIDTH && raw <= 960) return raw
  } catch {
    // 忽略存储限制
  }
  return fallback
}

const ConversationWorkbench = ({
  open = true,
  onToggleOpen,
  width = 420,
  onWidthChange,
  activeTab = 'overview',
  onTabChange,
  projectId,
  projectKey,
  projectName = '',
  runId,
  taskId,
  overviewSlot = null,
  overviewLabel = '概览',
  artifacts = [],
  selectedArtifact = null,
  onSelectArtifact,
  onInsertFile,
  onSendPromptToChat,
  onSaveKnowledge,
  gitChangedCount = 0,
  refreshNonce = 0,
  className = '',
}) => {
  const [dragging, setDragging] = useState(false)
  const [htmlPreview, setHtmlPreview] = useState(null)
  const [contentSearchNonce, setContentSearchNonce] = useState(0)
  const dragStartRef = useRef({ x: 0, width: 420 })

  const openAndSelectTab = (tabId, options = {}) => {
    if (!open && onToggleOpen) onToggleOpen()
    onTabChange?.(tabId)
    if (options.focusContentSearch) {
      setContentSearchNonce((prev) => prev + 1)
    }
  }

  // Global workbench shortcuts + CommandPalette dispatch listener
  useEffect(() => {
    const handleKeyDown = (event) => {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key === '\\' && onToggleOpen) {
        event.preventDefault()
        onToggleOpen()
        return
      }
      if (mod && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        if (!open && onToggleOpen) onToggleOpen()
        onTabChange?.('files')
        setContentSearchNonce((prev) => prev + 1)
        return
      }
      if (mod && event.key === '`') {
        event.preventDefault()
        if (!open && onToggleOpen) onToggleOpen()
        onTabChange?.('terminal')
        return
      }
      if (event.altKey && !mod && /^[1-6]$/.test(event.key)) {
        const target = TAB_ORDER[Number(event.key) - 1]
        if (target) {
          event.preventDefault()
          if (!open && onToggleOpen) onToggleOpen()
          onTabChange?.(target)
        }
      }
    }

    const handleWorkbenchCommand = (event) => {
      const detail = event?.detail || {}
      if (detail.tab && TAB_ORDER.includes(detail.tab)) {
        if (!open && onToggleOpen) onToggleOpen()
        onTabChange?.(detail.tab)
        if (detail.focusContentSearch) {
          setContentSearchNonce((prev) => prev + 1)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('flock:workbench-command', handleWorkbenchCommand)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener(
        'flock:workbench-command',
        handleWorkbenchCommand
      )
    }
  }, [open, onToggleOpen, onTabChange])

  useEffect(() => {
    if (!dragging) return undefined

    const onMove = (event) => {
      const delta = dragStartRef.current.x - event.clientX
      const maxAllowed = Math.min(960, Math.floor(window.innerWidth * 0.65))
      const next = Math.max(
        MIN_WIDTH,
        Math.min(maxAllowed, dragStartRef.current.width + delta)
      )
      onWidthChange?.(next)
      try {
        window.localStorage.setItem(WIDTH_STORAGE_KEY, String(next))
      } catch {
        // 忽略存储限制
      }
    }

    const onUp = () => setDragging(false)
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
  }, [dragging, onWidthChange])

  if (!open) return null

  const tabs = [
    { id: 'overview', label: overviewLabel, icon: LayoutDashboard },
    { id: 'files', label: '文件', icon: FolderTree },
    {
      id: 'git',
      label: 'Git',
      icon: GitBranch,
      badge: gitChangedCount > 0 ? gitChangedCount : null,
    },
    {
      id: 'artifacts',
      label: '交付物',
      icon: FileText,
      badge: artifacts.length > 0 ? artifacts.length : null,
    },
    { id: 'terminal', label: '终端', icon: Terminal },
    { id: 'browser', label: '浏览器', icon: Globe },
  ]

  return (
    <aside
      className={`wb-pane${dragging ? ' is-dragging' : ''}${className ? ` ${className}` : ''}`}
      aria-label="右侧分栏工作台"
    >
      <button
        type="button"
        aria-label="拖拽调整工作台宽度"
        className="wb-resizer"
        onMouseDown={(event) => {
          event.preventDefault()
          dragStartRef.current = { x: event.clientX, width }
          setDragging(true)
        }}
      />

      <div className="wb-tabs-bar" role="tablist" aria-label="工作台视图切换">
        <div className="wb-tabs-list">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`wb-tab-btn${isActive ? ' is-active' : ''}`}
                onClick={() => openAndSelectTab(tab.id)}
              >
                <Icon size={12} aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.badge != null && (
                  <span className="wb-tab-badge">{tab.badge}</span>
                )}
              </button>
            )
          })}
        </div>
        {onToggleOpen && (
          <button
            type="button"
            className="wb-icon-btn"
            aria-label="收起右侧工作台"
            title="收起右侧工作台（⌘+\）"
            onClick={onToggleOpen}
          >
            <PanelRightClose size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {projectName && activeTab !== 'overview' && activeTab !== 'browser' && (
        <div className="wb-project-strip">
          <span>项目：{projectName}</span>
        </div>
      )}

      <div className="wb-body">
        {activeTab === 'overview' && (
          <div className="wb-overview-scroll">{overviewSlot}</div>
        )}
        {activeTab === 'files' && (
          <WorkbenchFilesTab
            projectId={projectId}
            projectKey={projectKey}
            onInsertFile={onInsertFile}
            onSendPromptToChat={onSendPromptToChat}
            focusContentSearchNonce={contentSearchNonce}
            refreshNonce={refreshNonce}
          />
        )}
        {activeTab === 'git' && (
          <WorkbenchGitTab
            projectId={projectId}
            projectKey={projectKey}
            onSendPromptToChat={onSendPromptToChat}
            refreshNonce={refreshNonce}
          />
        )}
        {activeTab === 'artifacts' && (
          <WorkbenchArtifactsTab
            artifacts={artifacts}
            selectedArtifact={selectedArtifact}
            onSelectArtifact={onSelectArtifact}
            projectId={projectId}
            projectKey={projectKey}
            runId={runId}
            taskId={taskId}
            onSaveKnowledge={onSaveKnowledge}
            onPreviewHtml={(preview) => {
              setHtmlPreview(preview)
              onTabChange?.('browser')
            }}
          />
        )}
        {activeTab === 'terminal' && (
          <WorkbenchTerminalTab
            projectId={projectId}
            projectKey={projectKey}
            onSendPromptToChat={onSendPromptToChat}
          />
        )}
        {activeTab === 'browser' && (
          <WorkbenchBrowserTab
            htmlPreview={htmlPreview}
            onClearHtmlPreview={() => setHtmlPreview(null)}
            onInsertFile={onInsertFile}
            onSendPromptToChat={onSendPromptToChat}
          />
        )}
      </div>
    </aside>
  )
}

export default ConversationWorkbench
