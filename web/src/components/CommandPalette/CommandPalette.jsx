import { useEffect, useMemo, useRef, useState } from 'react'

import {
  Activity,
  ArrowRight,
  BarChart3,
  Globe,
  Inbox,
  LayoutGrid,
  ListChecks,
  Moon,
  Plus,
  Search,
  Settings,
  Store,
  Sun,
  X,
} from 'lucide-react'

import { WORKSPACE_VIEW_META } from 'src/components/WorkspaceTopbar/WorkspaceTopbar'

const VIEW_ICONS = {
  overview: LayoutGrid,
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
  onSelectAgent,
  onToggleTheme,
  onCreateTask,
}) => {
  const [keyword, setKeyword] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setKeyword('')
    setActiveIndex(0)
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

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

    const all = [...quickActions, ...viewItems, ...agentItems]
    if (!q) {
      return [...quickActions, ...viewItems, ...agentItems.slice(0, 6)]
    }
    return all.filter((item) => item.keywords.toLowerCase().includes(q))
  }, [
    agents,
    keyword,
    onCreateTask,
    onNavigate,
    onSelectAgent,
    onToggleTheme,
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
    onClose?.()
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
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="快速跳转命令面板"
      >
        <div className="command-input-row">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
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
