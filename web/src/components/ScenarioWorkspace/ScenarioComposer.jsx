import { useEffect, useMemo, useRef, useState } from 'react'

import { Flex, Input, Modal, Popover, Select, Tag, Tooltip } from 'antd'
import {
  AlertTriangle,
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
  UserCheck,
  Workflow,
  X,
} from 'lucide-react'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

import ComposerActivityPet from './ComposerActivityPet'
import { isSkillEnabledForTool } from './promptContext'
import {
  deletePromptSnippet,
  filterPromptSnippets,
  loadPromptSnippets,
  savePromptSnippets,
  upsertPromptSnippet,
} from './promptSnippets'

const shortSkillDesc = (text, max = 28) => {
  const single = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!single || single === '这个技能没有填写简介。') return ''
  return single.length > max ? `${single.slice(0, max - 1)}…` : single
}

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
  engineHealthMap = null,
  selectedMode = 'auto',
  onModeChange,
  requiresConfirmation = false,
  onRequiresConfirmationChange,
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
  skills = [],
  selectedSkills = [],
  onSelectedSkillsChange,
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
  queuedMessages = [],
  onCancelQueued,
  onEditQueued,
  lastUserPrompt = '',
  allowEngineChange = true,
  sendError = '',
  inputAriaLabel = '输入场景对话指令',
  sendAriaLabel,
  stopAriaLabel = '停止当前任务',
  showContextRing = true,
  focusNonce = 0,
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
  const [projectSearch, setProjectSearch] = useState('')
  const [dismissedEngineAlertKey, setDismissedEngineAlertKey] = useState('')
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
                (p.key || '').toLowerCase().includes(q) ||
                (p.defaultBranch || '').toLowerCase().includes(q)
            )
            .map((p) => ({
              key: `project:${p.id}`,
              type: 'project',
              id: p.id,
              label: p.name,
              meta:
                p.defaultBranch ||
                (String(p.id).startsWith('local:') ? '本地项目' : '项目'),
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

    const engineShort = ENGINE_SHORT_LABEL[selectedTool] || selectedTool
    const skillItems = (Array.isArray(skills) ? skills : [])
      .filter((skill) => {
        if (!skill?.name) return false
        if (!q) return true
        const nameMatch = skill.name.toLowerCase().includes(q)
        const descMatch = String(skill.description || '')
          .toLowerCase()
          .includes(q)
        const tagMatch = Array.isArray(skill.tags)
          ? skill.tags.some((t) => String(t).toLowerCase().includes(q))
          : false
        return nameMatch || descMatch || tagMatch
      })
      .sort((a, b) => {
        const aEnabled = isSkillEnabledForTool(a, selectedTool) ? 1 : 0
        const bEnabled = isSkillEnabledForTool(b, selectedTool) ? 1 : 0
        if (aEnabled !== bEnabled) return bEnabled - aEnabled
        if (q) {
          const aPrefix = a.name.toLowerCase().startsWith(q) ? 1 : 0
          const bPrefix = b.name.toLowerCase().startsWith(q) ? 1 : 0
          if (aPrefix !== bPrefix) return bPrefix - aPrefix
        }
        return a.name.localeCompare(b.name, 'zh-CN')
      })
      .map((skill) => {
        const enabledForCurrent = isSkillEnabledForTool(skill, selectedTool)
        const desc = shortSkillDesc(skill.description)
        const alreadySelected = selectedSkills.some(
          (item) => (item.id || item.name) === (skill.id || skill.name)
        )
        return {
          key: `skill:${skill.id || skill.name}`,
          type: 'skill',
          id: skill.id || skill.name,
          label: `/${skill.name}`,
          meta: alreadySelected
            ? '已挂载'
            : enabledForCurrent
              ? `${engineShort} Skill${desc ? ` · ${desc}` : ''}`
              : `技能库${desc ? ` · ${desc}` : ''}`,
          skill,
        }
      })

    const snippetItems = filterPromptSnippets(snippets, q).map((snip) => ({
      key: `snippet:${snip.id}`,
      type: 'snippet',
      id: snip.id,
      label: `${snip.label}（/${snip.slug}）`,
      meta: '常用指令片段',
      prompt: snip.prompt,
    }))

    return [
      ...skillItems,
      ...snippetItems,
      ...actionItems,
      ...workflowItems,
      ...opsEntry,
    ].slice(0, 24)
  }, [
    triggerMatch,
    agents,
    projects,
    isProjectThread,
    quickActions,
    workflowTemplates,
    isOpsScenario,
    snippets,
    skills,
    selectedSkills,
    selectedTool,
  ])

  const menuOpen = Boolean(triggerMatch && menuItems.length > 0)

  useEffect(() => {
    setActiveMenuIndex(0)
  }, [triggerMatch?.symbol, triggerMatch?.query])

  // Auto-resize composer textarea after React commits value updates
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    if (value) {
      el.style.height = `${Math.min(el.scrollHeight, 180)}px`
    }
  }, [value])

  useEffect(() => {
    if (focusNonce > 0) {
      textareaRef.current?.focus?.()
    }
  }, [focusNonce])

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
    } else if (item.type === 'skill') {
      if (onSelectedSkillsChange) {
        const key = item.skill.id || item.skill.name
        if (!selectedSkills.some((s) => (s.id || s.name) === key)) {
          onSelectedSkillsChange([...selectedSkills, item.skill])
        }
        onChange?.(cleaned)
      } else {
        onChange?.(`${cleaned}/${item.skill.name} `)
      }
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

  const modeOptions = useMemo(
    () =>
      allowEngineChange
        ? MODE_OPTIONS
        : MODE_OPTIONS.filter((opt) => opt.value !== 'plan'),
    [allowEngineChange]
  )

  const engineLabel = ENGINE_SHORT_LABEL[selectedTool] || selectedTool
  const modeLabel =
    modeOptions.find((opt) => opt.value === selectedMode)?.label || '自动'

  const effectiveQueuedList =
    queuedMessages.length > 0
      ? queuedMessages
      : queuedMessage
        ? [queuedMessage]
        : []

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

  const removeSelectedSkill = (skillKey) => {
    onSelectedSkillsChange?.(
      selectedSkills.filter((item) => (item.id || item.name) !== skillKey)
    )
  }

  const hasContextChips = Boolean(
    continueTask ||
    overrideAgentName ||
    overrideWorkflowName ||
    selectedSkills.length > 0 ||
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
        <span>选择 Skill、片段或工作流（/）</span>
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
          options={modeOptions}
        />
      </div>
      {agents.length > 0 && (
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
      )}
      {workflowTemplates.length > 0 && (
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
      )}
    </div>
  )

  const enginePopoverContent = (
    <div className="scenario-popover-panel scenario-engine-popover">
      {allowEngineChange ? (
        <>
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
        </>
      ) : (
        <>
          <div className="scenario-popover-label">当前会话引擎（已锁定）</div>
          <div className="scenario-popover-item is-active">
            <AgentToolIcon tool={selectedTool} size={13} />
            <span>{engineLabel}</span>
          </div>
          <div className="scenario-popover-divider" />
        </>
      )}
      <div className="scenario-popover-label">权限模式</div>
      <div className="scenario-popover-menu">
        {modeOptions.map((opt) => (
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

  const projectQuery = projectSearch.trim().toLowerCase()
  const filteredProjects = projects.filter((p) => {
    if (!projectQuery) return true
    return (
      String(p.name || '')
        .toLowerCase()
        .includes(projectQuery) ||
      String(p.key || '')
        .toLowerCase()
        .includes(projectQuery) ||
      String(p.rootPath || '')
        .toLowerCase()
        .includes(projectQuery)
    )
  })

  const projectPopoverContent = (
    <div className="scenario-popover-menu is-project-picker">
      {projects.length > 6 && (
        <input
          type="text"
          className="scenario-popover-project-search"
          aria-label="搜索工作区项目"
          placeholder="搜索项目…"
          value={projectSearch}
          onChange={(e) => setProjectSearch(e.target.value)}
        />
      )}
      {!projectQuery && (
        <button
          type="button"
          className={`scenario-popover-item ${!selectedProjectId ? 'is-active' : ''}`}
          onClick={() => {
            onProjectChange?.(undefined)
            setProjectOpen(false)
            setProjectSearch('')
          }}
        >
          <span>不绑定项目</span>
        </button>
      )}
      <div className="scenario-popover-project-list">
        {filteredProjects.length > 0 ? (
          filteredProjects.map((p) => {
            const isLocal = String(p.id).startsWith('local:')
            return (
              <button
                key={p.id}
                type="button"
                title={p.rootPath || p.name}
                className={`scenario-popover-item ${selectedProjectId === p.id ? 'is-active' : ''}`}
                onClick={() => {
                  onProjectChange?.(p.id)
                  setProjectOpen(false)
                  setProjectSearch('')
                }}
              >
                {isLocal ? (
                  <Folder size={13} aria-hidden="true" />
                ) : (
                  <FolderGit2 size={13} aria-hidden="true" />
                )}
                <span className="scenario-popover-project-name">{p.name}</span>
              </button>
            )
          })
        ) : (
          <div className="scenario-popover-empty">未找到匹配项目</div>
        )}
      </div>
    </div>
  )

  const composedPlaceholder = placeholder
    ? `有问题尽管问，@ 或 /（Tab 填入：${placeholder}）`
    : '有问题尽管问，@ 或 /'

  const activeEngineHealth = engineHealthMap?.get?.(selectedTool) || null
  const activeEngineAlertKey =
    activeEngineHealth?.state === 'alert'
      ? `${selectedTool}:${activeEngineHealth.alertLabel || ''}`
      : ''
  const showEngineAlert =
    Boolean(activeEngineAlertKey) &&
    dismissedEngineAlertKey !== activeEngineAlertKey
  const healthyFallbackEngines =
    showEngineAlert && allowEngineChange
      ? ENGINE_OPTIONS.filter(
          (opt) =>
            opt.value !== selectedTool &&
            engineHealthMap?.get?.(opt.value)?.state !== 'alert'
        )
      : []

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
                : skills.length > 0
                  ? `Skill（优先 ${engineLabel}）· 指令片段与工作流`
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
          <ComposerActivityPet
            active={Boolean(isRunning || sending)}
            label={sending ? '派发中' : '执行中'}
          />
          {effectiveQueuedList.length > 0 && (
            <div className="thread-conv-queue" style={{ marginBottom: 8 }}>
              {effectiveQueuedList.map((item, idx) => (
                <div
                  key={`${idx}-${item.slice(0, 12)}`}
                  className="scenario-queue-bar"
                >
                  <span className="thread-conv-queue-tag">待发队列</span>
                  <span className="thread-conv-queue-text" title={item}>
                    {item}
                  </span>
                  {onEditQueued && (
                    <button
                      type="button"
                      className="thread-conv-queue-btn"
                      onClick={() => onEditQueued(idx)}
                    >
                      编辑
                    </button>
                  )}
                  {onCancelQueued && (
                    <button
                      type="button"
                      className="thread-conv-queue-btn"
                      onClick={() => onCancelQueued(idx)}
                    >
                      取消
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {sendError && (
            <div className="thread-conv-error" style={{ marginBottom: 6 }}>
              {sendError}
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
              {selectedSkills.map((skill) => {
                const skillKey = skill.id || skill.name
                return (
                  <Tag
                    key={skillKey}
                    className="scenario-context-tag"
                    title={skill.description || skill.path || skill.name}
                  >
                    <Sparkles size={11} aria-hidden="true" />
                    <span>/{skill.name}</span>
                    <button
                      type="button"
                      className="scenario-context-close"
                      aria-label={`移除技能 ${skill.name}`}
                      onClick={() => removeSelectedSkill(skillKey)}
                    >
                      <X size={11} aria-hidden="true" />
                    </button>
                  </Tag>
                )
              })}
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

          {showEngineAlert && (
            <div
              className="scenario-engine-alert"
              role="status"
              title={activeEngineHealth?.alertHint || undefined}
            >
              <AlertTriangle size={13} aria-hidden="true" />
              <span className="scenario-engine-alert-copy">
                {ENGINE_SHORT_LABEL[selectedTool] || selectedTool} 近期异常：
                {activeEngineHealth?.alertLabel}
              </span>
              <span className="scenario-engine-alert-actions">
                {healthyFallbackEngines.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className="scenario-engine-switch-btn"
                    onClick={() => onToolChange?.(opt.value)}
                  >
                    切到 {ENGINE_SHORT_LABEL[opt.value] || opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  className="scenario-engine-dismiss-btn"
                  onClick={() =>
                    setDismissedEngineAlertKey(activeEngineAlertKey)
                  }
                >
                  忽略
                </button>
              </span>
            </div>
          )}

          <textarea
            ref={textareaRef}
            className="scenario-composer-input"
            aria-label={inputAriaLabel}
            rows={2}
            value={value}
            disabled={sending}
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
              {onRequiresConfirmationChange && (
                <Tooltip
                  title={
                    requiresConfirmation
                      ? '已开启：任务完成后进入待验收，并出现在待处理事项中'
                      : '默认关闭：完成后直接结束，不进入待处理事项；开启后需人工确认'
                  }
                >
                  <button
                    type="button"
                    className={`scenario-confirm-toggle${requiresConfirmation ? ' is-on' : ''}`}
                    aria-pressed={requiresConfirmation}
                    aria-label="完成后需要人工确认"
                    onClick={() =>
                      onRequiresConfirmationChange(!requiresConfirmation)
                    }
                  >
                    <UserCheck size={13} aria-hidden="true" />
                    <span>需人工确认</span>
                  </button>
                </Tooltip>
              )}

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

              {showContextRing && (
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
              )}

              {isRunning && onCancelActive && (
                <button
                  type="button"
                  className="scenario-stop-btn"
                  aria-label={stopAriaLabel}
                  title={stopAriaLabel}
                  disabled={cancelling}
                  onClick={() => void onCancelActive()}
                >
                  <Square size={11} fill="currentColor" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                className="scenario-send-btn"
                aria-label={
                  sendAriaLabel || (isRunning ? '加入待发队列' : '发送指令')
                }
                title={
                  sendAriaLabel || (isRunning ? '加入待发队列' : '发送指令')
                }
                disabled={
                  (!value.trim() &&
                    attachedFiles.length === 0 &&
                    selectedSkills.length === 0) ||
                  sending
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
              onOpenChange={(nextOpen) => {
                setProjectOpen(nextOpen)
                if (!nextOpen) setProjectSearch('')
              }}
              trigger="click"
              placement="topLeft"
              content={projectPopoverContent}
            >
              <button
                type="button"
                className={`scenario-foot-btn ${activeProjectName ? 'is-selected' : ''}`}
                aria-label="切换关联项目"
              >
                <Folder size={12.5} aria-hidden="true" />
                <span>{activeProjectName || '选择工作区'}</span>
                <ChevronDown size={12} aria-hidden="true" />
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
