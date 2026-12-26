import { useEffect, useMemo, useRef, useState } from 'react'

import { Flex, Input, Modal, Popover, Select, Tag, Tooltip } from 'antd'
import {
  ArrowUp,
  AtSign,
  Bot,
  ChevronDown,
  Folder,
  FolderGit2,
  GitBranch,
  Monitor,
  Paperclip,
  Plus,
  Rocket,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Workflow,
  X,
} from 'lucide-react'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

import {
  deletePromptSnippet,
  filterPromptSnippets,
  loadPromptSnippets,
  savePromptSnippets,
  upsertPromptSnippet,
} from './promptSnippets'

const ENGINE_OPTIONS = [
  { value: 'codex', label: 'Codex' },
  { value: 'deepseek-harness', label: 'DeepSeek Harness' },
  { value: 'antigravity', label: 'Antigravity' },
]

const ENGINE_SHORT_LABEL = {
  codex: 'Codex',
  'deepseek-harness': 'DSH',
  antigravity: 'AGY',
}

const MODE_OPTIONS = [
  { value: 'readonly', label: '只读' },
  { value: 'auto', label: '自动' },
  { value: 'plan', label: '计划先行' },
]

const TRIGGER_RE = /(?:^|\s)([@/])([^\s]*)$/

const ScenarioComposer = ({
  value = '',
  onChange,
  onSend,
  sending = false,
  placeholder = '',
  selectedTool = 'codex',
  onToolChange,
  selectedMode = 'auto',
  onModeChange,
  selectedProjectId,
  onProjectChange,
  isProjectThread = false,
  currentTitle = '',
  activeProjectName = '',
  agents = [],
  projects = [],
  workflowTemplates = [],
  quickActions = [],
  tasks = [],
  continueTask = null,
  onContinueTaskChange,
  attachedFiles = [],
  onAttachedFilesChange,
  overrideAgentSlug = null,
  onOverrideAgentChange,
  overrideWorkflowKey = null,
  onOverrideWorkflowChange,
  isOpsScenario = false,
  onOpenK8sPanel,
  onQuickAction,
  contextTurns = 0,
  maxContextTurns = 6,
  isRunning = false,
  onCancelActive,
  cancelling = false,
  queuedMessage = '',
  onCancelQueued,
  onEditQueued,
  lastUserPrompt = '',
}) => {
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [activeMenuIndex, setActiveMenuIndex] = useState(0)
  const [dismissedText, setDismissedText] = useState(null)
  const [plusOpen, setPlusOpen] = useState(false)
  const [slidersOpen, setSlidersOpen] = useState(false)
  const [engineOpen, setEngineOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [snippets, setSnippets] = useState(() => loadPromptSnippets())
  const [snippetModalOpen, setSnippetModalOpen] = useState(false)
  const [snippetDraft, setSnippetDraft] = useState({
    id: '',
    slug: '',
    label: '',
    prompt: '',
  })

  const triggerMatch = useMemo(() => {
    if (dismissedText !== null && dismissedText === value) return null
    const match = value.match(TRIGGER_RE)
    if (!match) return null
    return {
      symbol: match[1],
      query: (match[2] || '').toLowerCase(),
      rawToken: `${match[1]}${match[2] || ''}`,
      startIndex: value.length - `${match[1]}${match[2] || ''}`.length,
    }
  }, [value, dismissedText])

  const menuItems = useMemo(() => {
    if (!triggerMatch) return []
    const q = triggerMatch.query
    if (triggerMatch.symbol === '@') {
      const agentItems = agents
        .filter(
          (a) =>
            !q ||
            a.name.toLowerCase().includes(q) ||
            a.slug.toLowerCase().includes(q)
        )
        .map((a) => ({
          key: `agent:${a.slug}`,
          type: 'agent',
          id: a.slug,
          label: a.name,
          meta: a.slug,
        }))
      const projectItems = isProjectThread
        ? []
        : projects
            .filter(
              (p) =>
                !q ||
                p.name.toLowerCase().includes(q) ||
                (p.defaultBranch || '').toLowerCase().includes(q)
            )
            .map((p) => ({
              key: `project:${p.id}`,
              type: 'project',
              id: p.id,
              label: p.name,
              meta: p.defaultBranch || '项目',
            }))
      return [...agentItems, ...projectItems].slice(0, 8)
    }

    const actionItems = quickActions
      .filter((act) => !q || act.label.toLowerCase().includes(q))
      .map((act) => ({
        key: `action:${act.id}`,
        type: 'action',
        id: act.id,
        label: act.label,
        meta: act.kind?.startsWith('k8s-') ? 'K8s 运维' : '快捷执行',
        action: act,
      }))

    const workflowItems = workflowTemplates
      .filter(
        (tpl) =>
          tpl.enabled !== false &&
          (!q ||
            tpl.name.toLowerCase().includes(q) ||
            tpl.key.toLowerCase().includes(q))
      )
      .map((tpl) => ({
        key: `workflow:${tpl.key}`,
        type: 'workflow',
        id: tpl.key,
        label: tpl.name,
        meta: `工作流 · ${tpl.key}`,
      }))

    const opsEntry =
      isOpsScenario &&
      (!q || 'k8s'.includes(q) || '运维'.includes(q)) &&
      !actionItems.some((item) => item.action?.kind?.startsWith('k8s-'))
        ? [
            {
              key: 'k8s:panel',
              type: 'k8s-panel',
              id: 'k8s-panel',
              label: '打开 K8s 运维快启面板',
              meta: '部署 / 日志 / 健康',
            },
          ]
        : []

    const snippetItems = filterPromptSnippets(snippets, q).map((snip) => ({
      key: `snippet:${snip.id}`,
      type: 'snippet',
      id: snip.id,
      label: `${snip.label}（/${snip.slug}）`,
      meta: '常用指令片段',
      prompt: snip.prompt,
    }))

    return [
      ...snippetItems,
      ...actionItems,
      ...workflowItems,
      ...opsEntry,
    ].slice(0, 10)
  }, [
    triggerMatch,
    agents,
    projects,
    isProjectThread,
    quickActions,
    workflowTemplates,
    isOpsScenario,
    snippets,
  ])

  const menuOpen = Boolean(triggerMatch && menuItems.length > 0)

  useEffect(() => {
    setActiveMenuIndex(0)
  }, [triggerMatch?.symbol, triggerMatch?.query])

  const stripTriggerToken = () => {
    if (!triggerMatch) return value
    const prefix = value.slice(0, triggerMatch.startIndex)
    return prefix.replace(/\s+$/, prefix.length > 0 ? ' ' : '')
  }

  const handleSelectMenuItem = (item) => {
    const cleaned = stripTriggerToken()
    setDismissedText(null)
    if (item.type === 'agent') {
      onOverrideAgentChange?.(item.id)
      onChange?.(cleaned)
    } else if (item.type === 'project') {
      onProjectChange?.(item.id)
      onChange?.(cleaned)
    } else if (item.type === 'snippet') {
      onChange?.(`${cleaned}${item.prompt}`)
    } else if (item.type === 'workflow') {
      onOverrideWorkflowChange?.(item.id)
      onChange?.(cleaned)
    } else if (item.type === 'k8s-panel') {
      onChange?.(cleaned)
      onOpenK8sPanel?.()
    } else if (item.type === 'action') {
      onChange?.(cleaned)
      if (item.action?.kind?.startsWith('k8s-')) {
        onOpenK8sPanel?.()
      } else if (item.action?.prompt?.trim()) {
        onQuickAction?.(item.action)
      }
    }
    textareaRef.current?.focus?.()
  }

  const handleKeyDown = (event) => {
    if (event.nativeEvent?.isComposing) return

    if (menuOpen) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveMenuIndex((prev) => (prev + 1) % menuItems.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveMenuIndex(
          (prev) => (prev - 1 + menuItems.length) % menuItems.length
        )
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        const target = menuItems[activeMenuIndex] || menuItems[0]
        if (target) handleSelectMenuItem(target)
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setDismissedText(value)
        return
      }
    }

    if (
      event.key === 'ArrowUp' &&
      !value &&
      lastUserPrompt &&
      !triggerMatch &&
      event.currentTarget.selectionStart === 0
    ) {
      event.preventDefault()
      onChange?.(lastUserPrompt)
      return
    }
    if (event.key === 'Tab' && !value.trim() && placeholder) {
      event.preventDefault()
      onChange?.(placeholder)
      return
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void onSend?.()
    }
  }

  const insertSymbol = (symbol) => {
    setPlusOpen(false)
    setDismissedText(null)
    const needsSpace = value.length > 0 && !/\s$/.test(value)
    onChange?.(`${value}${needsSpace ? ' ' : ''}${symbol}`)
    textareaRef.current?.focus?.()
  }

  const overrideAgentName = overrideAgentSlug
    ? agents.find((a) => a.slug === overrideAgentSlug)?.name ||
      overrideAgentSlug
    : null
  const overrideWorkflowName = overrideWorkflowKey
    ? workflowTemplates.find((t) => t.key === overrideWorkflowKey)?.name ||
      overrideWorkflowKey
    : null

  const engineLabel = ENGINE_SHORT_LABEL[selectedTool] || selectedTool
  const modeLabel =
    MODE_OPTIONS.find((opt) => opt.value === selectedMode)?.label || '自动'

  const clampedTurns = Math.max(0, Math.min(maxContextTurns, contextTurns))
  const ringRadius = 7
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset =
    ringCircumference * (1 - clampedTurns / Math.max(1, maxContextTurns))

  const mergeAttachedFiles = (incoming = []) => {
    if (!incoming.length || !onAttachedFilesChange) return
    const next = [...attachedFiles]
    for (const item of incoming) {
      if (!item?.path) continue
      if (!next.some((existing) => existing.path === item.path)) {
        next.push({
          path: item.path,
          name: item.name || item.path.split(/[/\\]/).pop() || item.path,
        })
      }
    }
    onAttachedFilesChange(next)
  }

  const handlePickLocalFiles = async () => {
    setPlusOpen(false)
    if (typeof window !== 'undefined' && window.flockDesktop?.pickLocalFiles) {
      try {
        const picked = await window.flockDesktop.pickLocalFiles()
        if (Array.isArray(picked) && picked.length) {
          mergeAttachedFiles(picked)
        }
      } catch {
        // Ignore dialog cancellations or permission errors cleanly.
      }
      textareaRef.current?.focus?.()
      return
    }
    fileInputRef.current?.click?.()
  }

  const handleBrowserFilesSelected = (event) => {
    const files = Array.from(event.target?.files || [])
    if (files.length) {
      mergeAttachedFiles(
        files.map((file) => ({
          path: file.path || file.name,
          name: file.name,
        }))
      )
    }
    if (event.target) event.target.value = ''
    textareaRef.current?.focus?.()
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    if (!dragging) setDragging(true)
  }

  const handleDragLeave = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragging(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    const files = Array.from(event.dataTransfer?.files || [])
    if (files.length) {
      mergeAttachedFiles(
        files.map((file) => ({
          path: file.path || file.name,
          name: file.name,
        }))
      )
    }
  }

  const removeAttachedFile = (filePath) => {
    onAttachedFilesChange?.(
      attachedFiles.filter((item) => item.path !== filePath)
    )
  }

  const hasContextChips = Boolean(
    continueTask ||
    overrideAgentName ||
    overrideWorkflowName ||
    attachedFiles.length > 0
  )

  const plusPopoverContent = (
    <div className="scenario-popover-menu">
      <button
        type="button"
        className="scenario-popover-item"
        onClick={() => void handlePickLocalFiles()}
      >
        <Paperclip size={14} aria-hidden="true" />
        <span>选择本地文件…</span>
      </button>
      <div className="scenario-popover-divider" />
      <button
        type="button"
        className="scenario-popover-item"
        onClick={() => insertSymbol('@')}
      >
        <AtSign size={14} aria-hidden="true" />
        <span>指定岗位或项目（@）</span>
      </button>
      <button
        type="button"
        className="scenario-popover-item"
        onClick={() => insertSymbol('/')}
      >
        <Workflow size={14} aria-hidden="true" />
        <span>选择工作流、片段或快捷动作（/）</span>
      </button>
      <button
        type="button"
        className="scenario-popover-item"
        onClick={() => {
          setPlusOpen(false)
          setSnippetModalOpen(true)
        }}
      >
        <Sparkles size={14} aria-hidden="true" />
        <span>管理 / 指令片段…</span>
      </button>
      {isOpsScenario && (
        <button
          type="button"
          className="scenario-popover-item"
          onClick={() => {
            setPlusOpen(false)
            onOpenK8sPanel?.()
          }}
        >
          <Rocket size={14} aria-hidden="true" />
          <span>打开 K8s 运维快启面板</span>
        </button>
      )}
      {tasks.some((t) => !t.workflowTemplateKey) && (
        <>
          <div className="scenario-popover-divider" />
          <div className="scenario-popover-label">续跑最近事项</div>
          {tasks
            .filter((t) => !t.workflowTemplateKey)
            .slice(0, 4)
            .map((task) => (
              <button
                key={task.id}
                type="button"
                className="scenario-popover-item"
                onClick={() => {
                  onContinueTaskChange?.({ id: task.id, title: task.title })
                  setPlusOpen(false)
                }}
              >
                <GitBranch size={13} aria-hidden="true" />
                <span className="scenario-popover-ellipsis">{task.title}</span>
              </button>
            ))}
        </>
      )}
    </div>
  )

  const slidersPopoverContent = (
    <div className="scenario-popover-panel">
      <div className="scenario-popover-field">
        <span className="scenario-popover-label">执行模式</span>
        <Select
          size="small"
          style={{ width: '100%' }}
          value={selectedMode}
          onChange={(next) => onModeChange?.(next)}
          options={MODE_OPTIONS}
        />
      </div>
      <div className="scenario-popover-field">
        <span className="scenario-popover-label">本轮指定岗位</span>
        <Select
          size="small"
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="默认跟随场景"
          style={{ width: '100%' }}
          value={overrideAgentSlug || undefined}
          onChange={(next) => onOverrideAgentChange?.(next || null)}
          options={agents.map((a) => ({ value: a.slug, label: a.name }))}
        />
      </div>
      <div className="scenario-popover-field">
        <span className="scenario-popover-label">本轮工作流模板</span>
        <Select
          size="small"
          allowClear
          placeholder="不使用工作流覆盖"
          style={{ width: '100%' }}
          value={overrideWorkflowKey || undefined}
          onChange={(next) => onOverrideWorkflowChange?.(next || null)}
          options={workflowTemplates
            .filter((t) => t.enabled !== false)
            .map((t) => ({ value: t.key, label: t.name }))}
        />
      </div>
    </div>
  )

  const enginePopoverContent = (
    <div className="scenario-popover-panel scenario-engine-popover">
      <div className="scenario-popover-label">本地执行引擎</div>
      <div className="scenario-popover-menu">
        {ENGINE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`scenario-popover-item ${selectedTool === opt.value ? 'is-active' : ''}`}
            onClick={() => {
              onToolChange?.(opt.value)
              setEngineOpen(false)
            }}
          >
            <AgentToolIcon tool={opt.value} size={13} />
            <span>{opt.label}</span>
          </button>
        ))}
      </div>
      <div className="scenario-popover-divider" />
      <div className="scenario-popover-label">权限模式</div>
      <div className="scenario-popover-menu">
        {MODE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`scenario-popover-item ${selectedMode === opt.value ? 'is-active' : ''}`}
            onClick={() => {
              onModeChange?.(opt.value)
              setEngineOpen(false)
            }}
          >
            <span>{opt.label}</span>
          </button>
        ))}
      </div>
    </div>
  )

  const projectPopoverContent = (
    <div className="scenario-popover-menu">
      <button
        type="button"
        className={`scenario-popover-item ${!selectedProjectId ? 'is-active' : ''}`}
        onClick={() => {
          onProjectChange?.(undefined)
          setProjectOpen(false)
        }}
      >
        <span>不绑定项目</span>
      </button>
      {projects.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`scenario-popover-item ${selectedProjectId === p.id ? 'is-active' : ''}`}
          onClick={() => {
            onProjectChange?.(p.id)
            setProjectOpen(false)
          }}
        >
          <FolderGit2 size={13} aria-hidden="true" />
          <span>{p.name}</span>
        </button>
      ))}
    </div>
  )

  const composedPlaceholder = placeholder
    ? `有问题尽管问，@ 或 /（Tab 填入：${placeholder}）`
    : '有问题尽管问，@ 或 /'

  return (
    <div className="scenario-composer-wrap">
      <div className="scenario-composer-shell">
        {menuOpen && (
          <div
            className="scenario-mention-menu"
            role="listbox"
            aria-label={
              triggerMatch.symbol === '@'
                ? '选择岗位或项目'
                : '选择工作流或快捷动作'
            }
          >
            <div className="scenario-mention-header">
              {triggerMatch.symbol === '@'
                ? '提及岗位或项目'
                : '快捷命令与工作流'}
            </div>
            {menuItems.map((item, index) => (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={index === activeMenuIndex}
                className={`scenario-mention-item ${index === activeMenuIndex ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveMenuIndex(index)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  handleSelectMenuItem(item)
                }}
              >
                <span className="scenario-mention-icon">
                  {item.type === 'agent' ? (
                    <Bot size={14} aria-hidden="true" />
                  ) : item.type === 'project' ? (
                    <FolderGit2 size={14} aria-hidden="true" />
                  ) : item.type === 'workflow' ? (
                    <Workflow size={14} aria-hidden="true" />
                  ) : item.type === 'k8s-panel' ? (
                    <Rocket size={14} aria-hidden="true" />
                  ) : (
                    <Sparkles size={14} aria-hidden="true" />
                  )}
                </span>
                <span className="scenario-mention-label">{item.label}</span>
                <span className="scenario-mention-meta">{item.meta}</span>
              </button>
            ))}
          </div>
        )}

        <div
          className={`scenario-composer ${dragging ? 'is-dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {queuedMessage && (
            <div className="scenario-queue-bar">
              <span className="thread-conv-queue-tag">待发队列</span>
              <span className="thread-conv-queue-text" title={queuedMessage}>
                {queuedMessage}
              </span>
              {onEditQueued && (
                <button
                  type="button"
                  className="thread-conv-queue-btn"
                  onClick={onEditQueued}
                >
                  编辑
                </button>
              )}
              {onCancelQueued && (
                <button
                  type="button"
                  className="thread-conv-queue-btn"
                  onClick={onCancelQueued}
                >
                  取消
                </button>
              )}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            style={{ display: 'none' }}
            aria-label="选择本地附件文件"
            onChange={handleBrowserFilesSelected}
          />
          {hasContextChips && (
            <div className="scenario-composer-chips">
              {attachedFiles.map((file) => (
                <Tag
                  key={file.path}
                  className="scenario-context-tag"
                  title={file.path}
                >
                  <Paperclip size={11} aria-hidden="true" />
                  <span>{file.name}</span>
                  <button
                    type="button"
                    className="scenario-context-close"
                    aria-label={`移除文件 ${file.name}`}
                    onClick={() => removeAttachedFile(file.path)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </Tag>
              ))}
              {continueTask && (
                <Tag color="processing" className="scenario-context-tag">
                  <span>正在续跑：{continueTask.title}</span>
                  <button
                    type="button"
                    className="scenario-context-close"
                    aria-label="取消续跑"
                    onClick={() => onContinueTaskChange?.(null)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </Tag>
              )}
              {overrideAgentName && (
                <Tag className="scenario-context-tag">
                  <span>@{overrideAgentName}</span>
                  <button
                    type="button"
                    className="scenario-context-close"
                    aria-label="移除指定岗位"
                    onClick={() => onOverrideAgentChange?.(null)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </Tag>
              )}
              {overrideWorkflowName && (
                <Tag color="blue" className="scenario-context-tag">
                  <span>/{overrideWorkflowName}</span>
                  <button
                    type="button"
                    className="scenario-context-close"
                    aria-label="移除工作流覆盖"
                    onClick={() => onOverrideWorkflowChange?.(null)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </Tag>
              )}
            </div>
          )}

          <textarea
            ref={textareaRef}
            className="scenario-composer-input"
            aria-label="输入场景对话指令"
            rows={2}
            value={value}
            placeholder={composedPlaceholder}
            onChange={(e) => {
              setDismissedText(null)
              onChange?.(e.target.value)
            }}
            onKeyDown={handleKeyDown}
          />

          <div className="scenario-composer-bar">
            <Flex gap={4} align="center">
              <Popover
                open={plusOpen}
                onOpenChange={setPlusOpen}
                trigger="click"
                placement="topLeft"
                content={plusPopoverContent}
              >
                <button
                  type="button"
                  className="scenario-icon-btn"
                  aria-label="添加上下文或命令"
                  title="添加上下文、工作流或续跑事项"
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </Popover>

              <Popover
                open={slidersOpen}
                onOpenChange={setSlidersOpen}
                trigger="click"
                placement="topLeft"
                content={slidersPopoverContent}
              >
                <button
                  type="button"
                  className="scenario-icon-btn"
                  aria-label="执行参数设置"
                  title="执行模式、岗位与工作流参数"
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                </button>
              </Popover>
            </Flex>

            <Flex gap={8} align="center">
              <Popover
                open={engineOpen}
                onOpenChange={setEngineOpen}
                trigger="click"
                placement="topRight"
                content={enginePopoverContent}
              >
                <button
                  type="button"
                  className="scenario-engine-trigger"
                  aria-label="选择执行引擎与模式"
                >
                  <AgentToolIcon tool={selectedTool} size={14} />
                  <span>
                    {engineLabel} · {modeLabel}
                  </span>
                  <ChevronDown size={13} aria-hidden="true" />
                </button>
              </Popover>

              <Tooltip
                title={`已携带最近上下文 ${clampedTurns}/${maxContextTurns} 条`}
              >
                <span
                  className="scenario-context-ring"
                  aria-label={`上下文 ${clampedTurns}/${maxContextTurns}`}
                >
                  <svg width="18" height="18" viewBox="0 0 18 18">
                    <circle
                      cx="9"
                      cy="9"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--border-strong)"
                      strokeWidth="1.75"
                    />
                    <circle
                      cx="9"
                      cy="9"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--foreground)"
                      strokeWidth="1.75"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                      transform="rotate(-90 9 9)"
                    />
                  </svg>
                </span>
              </Tooltip>

              {isRunning && onCancelActive && (
                <button
                  type="button"
                  className="scenario-stop-btn"
                  aria-label="停止当前任务"
                  title="停止当前任务"
                  disabled={cancelling}
                  onClick={() => void onCancelActive()}
                >
                  <Square size={11} fill="currentColor" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                className="scenario-send-btn"
                aria-label={isRunning ? '加入待发队列' : '发送指令'}
                title={isRunning ? '加入待发队列' : '发送指令'}
                disabled={
                  (!value.trim() && attachedFiles.length === 0) || sending
                }
                onClick={() => void onSend?.()}
              >
                <ArrowUp size={16} aria-hidden="true" />
              </button>
            </Flex>
          </div>
        </div>

        <div className="scenario-composer-foot">
          <span className="scenario-foot-item">
            <Monitor size={12.5} aria-hidden="true" />
            <span>本机 · {engineLabel}</span>
          </span>

          {!isProjectThread && projects.length > 0 ? (
            <Popover
              open={projectOpen}
              onOpenChange={setProjectOpen}
              trigger="click"
              placement="topLeft"
              content={projectPopoverContent}
            >
              <button
                type="button"
                className="scenario-foot-btn"
                aria-label="切换关联项目"
              >
                <Folder size={12.5} aria-hidden="true" />
                <span>{activeProjectName || currentTitle}</span>
              </button>
            </Popover>
          ) : (
            <span className="scenario-foot-item">
              <Folder size={12.5} aria-hidden="true" />
              <span>{activeProjectName || currentTitle}</span>
            </span>
          )}
        </div>
      </div>

      <Modal
        open={snippetModalOpen}
        title="管理 / 指令片段"
        footer={null}
        width={560}
        onCancel={() => {
          setSnippetModalOpen(false)
          setSnippetDraft({ id: '', slug: '', label: '', prompt: '' })
        }}
      >
        <div className="snippet-mgr">
          <div className="snippet-mgr-list">
            {snippets.map((snip) => (
              <div key={snip.id} className="snippet-mgr-row">
                <div className="snippet-mgr-meta">
                  <strong>
                    {snip.label} <code>/{snip.slug}</code>
                  </strong>
                  <span>{snip.prompt}</span>
                </div>
                <button
                  type="button"
                  className="wb-chip-btn"
                  onClick={() => setSnippetDraft(snip)}
                >
                  编辑
                </button>
                <button
                  type="button"
                  className="wb-icon-btn"
                  aria-label={`删除片段 ${snip.label}`}
                  onClick={() => {
                    const next = deletePromptSnippet(snippets, snip.id)
                    setSnippets(next)
                    savePromptSnippets(next)
                  }}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="snippet-mgr-form">
            <Flex gap={8}>
              <Input
                size="small"
                placeholder="短码（如 review）"
                aria-label="指令短码"
                value={snippetDraft.slug}
                onChange={(e) =>
                  setSnippetDraft((prev) => ({ ...prev, slug: e.target.value }))
                }
              />
              <Input
                size="small"
                placeholder="显示名称（如 审代码）"
                aria-label="指令名称"
                value={snippetDraft.label}
                onChange={(e) =>
                  setSnippetDraft((prev) => ({
                    ...prev,
                    label: e.target.value,
                  }))
                }
              />
            </Flex>
            <Input.TextArea
              rows={3}
              placeholder="输入插入到对话输入框的指令模板…"
              aria-label="指令模板正文"
              value={snippetDraft.prompt}
              onChange={(e) =>
                setSnippetDraft((prev) => ({ ...prev, prompt: e.target.value }))
              }
            />
            <Flex gap={8} justify="flex-end">
              {snippetDraft.id && (
                <button
                  type="button"
                  className="wb-chip-btn"
                  onClick={() =>
                    setSnippetDraft({ id: '', slug: '', label: '', prompt: '' })
                  }
                >
                  取消编辑
                </button>
              )}
              <button
                type="button"
                className="wb-chip-btn is-primary"
                disabled={
                  !snippetDraft.slug.trim() ||
                  !snippetDraft.label.trim() ||
                  !snippetDraft.prompt.trim()
                }
                onClick={() => {
                  const next = upsertPromptSnippet(snippets, snippetDraft)
                  setSnippets(next)
                  savePromptSnippets(next)
                  setSnippetDraft({ id: '', slug: '', label: '', prompt: '' })
                }}
              >
                {snippetDraft.id ? '保存修改' : '添加片段'}
              </button>
            </Flex>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default ScenarioComposer
