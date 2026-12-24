import { useEffect, useMemo, useRef, useState } from 'react'

import {
  Activity,
  ArrowRight,
  BarChart3,
  Box,
  Globe,
  Inbox,
  LayoutGrid,
  ListChecks,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Sparkles,
  Store,
  Sun,
  X,
} from 'lucide-react'

import { WORKSPACE_VIEW_META } from 'src/components/WorkspaceTopbar/WorkspaceTopbar'
import {
  ACTION_REGISTRY_EVENT,
  getActionRegistry,
} from 'src/lib/actionRegistry'
import { copyText } from 'src/lib/clipboard'
import { useFocusTrap } from 'src/lib/focusTrap'
import { buildL0ContextPrompt } from 'src/lib/l0ContextBuilder'
import { parseQuickCommand } from 'src/lib/quickCommand'

const VIEW_ICONS = {
  overview: LayoutGrid,
  'agent-office': Box,
  tasks: ListChecks,
  runs: Activity,
  actions: Inbox,
  report: BarChart3,
  market: Store,
  apps: Globe,
  health: Settings,
}

const CommandPalette = ({
  open,
  agents = [],
  workspaceView,
  theme,
  onClose,
  onNavigate,
  onOpenAppearance,
  onTriggerAction,
  onRunQuickCommand,
  onSelectAgent,
  onToggleTheme,
  onCreateTask,
}) => {
  const [keyword, setKeyword] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [copyFeedback, setCopyFeedback] = useState('')
  const [registryActions, setRegistryActions] = useState(() =>
    getActionRegistry()
  )
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useFocusTrap(dialogRef, open)

  useEffect(() => {
    const sync = () => setRegistryActions(getActionRegistry())
    window.addEventListener(ACTION_REGISTRY_EVENT, sync)
    return () => window.removeEventListener(ACTION_REGISTRY_EVENT, sync)
  }, [])

  useEffect(() => {
    if (!open) return
    setKeyword('')
    setActiveIndex(0)
    setCopyFeedback('')
    setRegistryActions(getActionRegistry())
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  const parsedQuick = useMemo(() => {
    if (!keyword.trim()) return null
    return parseQuickCommand(keyword, {
      agents,
      actions: registryActions,
    })
  }, [agents, keyword, registryActions])

  const handleCopyL0 = async (parsed) => {
    if (!parsed || parsed.kind !== 'dispatch') return
    const prompt = buildL0ContextPrompt({ parsed })
    const ok = await copyText(prompt)
    setCopyFeedback(
      ok
        ? `已复制前台上下文（${parsed.agentName}），可直接切到 ${parsed.toolLabel} 粘贴。`
        : '复制失败，请手动复制或改用 Enter 打开快速指令。'
    )
  }

  const items = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    const quickActions = [
      {
        id: 'action:new-task',
        group: '快捷操作',
        title: '新建任务',
        subtitle: '前往任务看板并打开新建任务表单',
        keywords: '新建 任务 create task new',
        icon: Plus,
        run: () => onCreateTask?.(),
      },
      {
        id: 'action:theme',
        group: '快捷操作',
        title: theme === 'dark' ? '切换到浅色模式' : '切换到深色模式',
        subtitle: '切换工作台外观主题',
        keywords: '主题 浅色 深色 theme dark light',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => onToggleTheme?.(),
      },
      {
        id: 'action:appearance',
        group: '快捷操作',
        title: '外观与主题设置',
        subtitle: '自定义深浅模式、跟随系统与主题色预设',
        keywords: '主题 主题色 外观 配色 appearance accent color settings',
        icon: Palette,
        run: () => {
          if (onOpenAppearance) onOpenAppearance()
          else onNavigate?.('health')
        },
      },
    ]

    const viewItems = Object.entries(WORKSPACE_VIEW_META).map(
      ([key, meta]) => ({
        id: `view:${key}`,
        group: '工作区视图',
        title: meta.label,
        subtitle: meta.description,
        badge: workspaceView === key ? '当前' : undefined,
        keywords: `${meta.label} ${meta.description} ${key}`,
        icon: VIEW_ICONS[key] || LayoutGrid,
        run: () => onNavigate?.(key),
      })
    )

    const agentItems = agents.map((agent) => ({
      id: `agent:${agent.id}`,
      group: '数字员工',
      title: agent.name,
      subtitle: `${agent.group} · ${agent.role}`,
      badge: `$${agent.slug}`,
      keywords: `${agent.name} ${agent.en} ${agent.slug} ${agent.group} ${agent.role} ${(agent.skills || []).join(' ')}`,
      emoji: agent.icon,
      color: agent.color,
      run: () => onSelectAgent?.(agent),
    }))

    const pinnedRegistryItems = registryActions
      .filter((action) => action.pinned)
      .map((action) => ({
        id: `registry:${action.id}`,
        group: '置顶快捷动作',
        title: action.label,
        subtitle: action.description || action.alias,
        badge: action.alias,
        keywords: `${action.alias} ${(action.extraAliases || []).join(' ')} ${action.label} ${action.description}`,
        icon: action.kind === 'open-actions' ? Inbox : Sparkles,
        run: () => {
          if (onTriggerAction) onTriggerAction(action)
          else if (action.kind === 'open-actions') onNavigate?.('actions')
          else onCreateTask?.()
        },
      }))

    const workflowRegistryItems = registryActions
      .filter((action) => !action.pinned)
      .map((action) => ({
        id: `registry:${action.id}`,
        group: '快捷工作流',
        title: action.label,
        subtitle: action.description || action.alias,
        badge: action.alias,
        keywords: `${action.alias} ${(action.extraAliases || []).join(' ')} ${action.label} ${action.description}`,
        icon: Sparkles,
        run: () => {
          if (onTriggerAction) onTriggerAction(action)
          else onCreateTask?.()
        },
      }))

    const all = [
      ...pinnedRegistryItems,
      ...workflowRegistryItems,
      ...quickActions,
      ...viewItems,
      ...agentItems,
    ]
    if (!q) {
      return [
        ...pinnedRegistryItems,
        ...quickActions,
        ...viewItems,
        ...agentItems.slice(0, 6),
      ]
    }
    const staticMatches = all.filter((item) =>
      item.keywords.toLowerCase().includes(q)
    )
    const rawTrimmed = keyword.trim()
    const quickItems = []
    if (parsedQuick?.kind === 'open-actions') {
      quickItems.push({
        id: 'quick:open-actions',
        group: '快捷指令执行',
        title: parsedQuick.label,
        subtitle: parsedQuick.reason,
        badge: 'Enter',
        icon: Inbox,
        run: () => onNavigate?.('actions'),
      })
    } else if (parsedQuick?.kind === 'dispatch') {
      const explicitCommand = Boolean(
        parsedQuick.explicitEngine ||
        (parsedQuick.matchedAlias && /\s/.test(rawTrimmed))
      )
      if (explicitCommand || staticMatches.length === 0) {
        quickItems.push(
          {
            id: 'quick:dispatch',
            group: '快捷指令执行',
            title: `执行指令：${parsedQuick.agentName} · ${parsedQuick.toolLabel}`,
            subtitle: `${parsedQuick.title} · ${parsedQuick.reason}`,
            badge: 'Enter',
            icon: Sparkles,
            run: () => {
              if (onRunQuickCommand) {
                onRunQuickCommand(rawTrimmed, { autoSubmit: true })
              } else {
                onCreateTask?.()
              }
            },
          },
          {
            id: 'quick:l0',
            group: '快捷指令执行',
            title: `前台复制上下文：${parsedQuick.agentName}`,
            subtitle: `复制结构化指令包，切到 ${parsedQuick.toolLabel} 粘贴对话`,
            badge: '⇧Enter',
            icon: Sparkles,
            keepOpen: true,
            run: () => void handleCopyL0(parsedQuick),
          }
        )
        if (explicitCommand) {
          return [...quickItems, ...staticMatches]
        }
      }
    }
    if (staticMatches.length === 0) return []
    return staticMatches
  }, [
    agents,
    keyword,
    onCreateTask,
    onNavigate,
    onOpenAppearance,
    onRunQuickCommand,
    onSelectAgent,
    onToggleTheme,
    onTriggerAction,
    parsedQuick,
    registryActions,
    theme,
    workspaceView,
  ])

  useEffect(() => {
    setActiveIndex(0)
  }, [keyword])

  useEffect(() => {
    if (!open || !listRef.current) return
    const activeEl = listRef.current.querySelector('[data-active="true"]')
    activeEl?.scrollIntoView?.({ block: 'nearest' })
  }, [activeIndex, open])

  if (!open) return null

  const execute = (item) => {
    if (!item) return
    if (!item.keepOpen) onClose?.()
    item.run()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose?.()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((idx) => (items.length ? (idx + 1) % items.length : 0))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((idx) =>
        items.length ? (idx - 1 + items.length) % items.length : 0
      )
      return
    }
    if (
      event.key === 'Enter' &&
      event.shiftKey &&
      parsedQuick?.kind === 'dispatch'
    ) {
      event.preventDefault()
      void handleCopyL0(parsedQuick)
      return
    }
    if (event.key === 'Enter' && items[activeIndex]) {
      event.preventDefault()
      execute(items[activeIndex])
    }
  }

  const grouped = []
  let flatIndex = 0
  for (const item of items) {
    let section = grouped[grouped.length - 1]
    if (!section || section.group !== item.group) {
      section = { group: item.group, entries: [] }
      grouped.push(section)
    }
    section.entries.push({ item, index: flatIndex })
    flatIndex += 1
  }

  return (
    <div
      className="modal-backdrop command-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <section
        ref={dialogRef}
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="快速跳转命令面板"
        tabIndex={-1}
      >
        <div className="command-input-row">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={keyword}
            onChange={(event) => {
              setKeyword(event.target.value)
              if (copyFeedback) setCopyFeedback('')
            }}
            onKeyDown={handleKeyDown}
            placeholder="搜索视图、数字员工、Skill 或快捷操作…"
            aria-label="搜索命令、视图或数字员工"
            aria-controls="command-palette-list"
            aria-activedescendant={
              items[activeIndex]
                ? `cmd-opt-${items[activeIndex].id}`
                : undefined
            }
          />
          {keyword && (
            <button
              type="button"
              className="command-clear"
              aria-label="清空输入"
              onClick={() => {
                setKeyword('')
                inputRef.current?.focus()
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <kbd className="command-esc" aria-hidden="true">
            ESC
          </kbd>
        </div>

        <div
          id="command-palette-list"
          ref={listRef}
          className="command-results"
          role="listbox"
          aria-label="匹配结果"
        >
          {grouped.length === 0 ? (
            <div className="command-empty" role="status">
              没有找到与「{keyword}」匹配的视图或岗位。
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="command-group">
                <div className="command-group-label">{section.group}</div>
                {section.entries.map(({ item, index }) => {
                  const Icon = item.icon
                  const isActive = index === activeIndex
                  return (
                    <button
                      key={item.id}
                      id={`cmd-opt-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-active={isActive}
                      className={`command-option ${isActive ? 'active' : ''}`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => execute(item)}
                    >
                      <span
                        className="command-option-icon"
                        style={
                          item.color
                            ? {
                                background: `${item.color}18`,
                                color: item.color,
                              }
                            : undefined
                        }
                        aria-hidden="true"
                      >
                        {Icon ? <Icon size={15} /> : item.emoji}
                      </span>
                      <span className="command-option-copy">
                        <strong>{item.title}</strong>
                        <small>{item.subtitle}</small>
                      </span>
                      {item.badge && (
                        <span className="command-option-badge">
                          {item.badge}
                        </span>
                      )}
                      <ArrowRight
                        size={14}
                        className="command-option-arrow"
                        aria-hidden="true"
                      />
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        {copyFeedback && (
          <div className="command-copy-feedback" role="status">
            {copyFeedback}
          </div>
        )}

        <footer className="command-footer">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> 选择
          </span>
          <span>
            <kbd>↵</kbd> 确认
          </span>
          <span>
            <kbd>ESC</kbd> 关闭
          </span>
        </footer>
      </section>
    </div>
  )
}

export default CommandPalette
