import { useEffect, useMemo, useRef, useState } from 'react'

import { useLazyQuery } from '@apollo/client'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Box,
  Database,
  FileText,
  Globe,
  Inbox,
  LayoutGrid,
  ListChecks,
  MessageSquare,
  Moon,
  Palette,
  PlugZap,
  Plus,
  Search,
  Settings,
  Sparkles,
  Store,
  Sun,
  User,
  X,
} from 'lucide-react'

import {
  getAgentRoleIcon,
  roleBadgeStyle,
} from 'src/components/AgentRoleIcon/AgentRoleIcon'
import { WORKSPACE_VIEW_META } from 'src/components/WorkspaceTopbar/WorkspaceTopbar'
import {
  ACTION_REGISTRY_EVENT,
  getActionRegistry,
} from 'src/lib/actionRegistry'
import { copyText } from 'src/lib/clipboard'
import { useFocusTrap } from 'src/lib/focusTrap'
import { buildL0ContextPrompt } from 'src/lib/l0ContextBuilder'
import { parseQuickCommand } from 'src/lib/quickCommand'

const WORKSPACE_SEARCH_QUERY = gql`
  query WorkspaceSearch($query: String!, $limit: Int) {
    workspaceSearch(query: $query, limit: $limit) {
      runs {
        id
        title
        platform
        status
        primaryAgent
        projectName
        summary
        updatedAt
      }
      messages {
        id
        threadKey
        role
        snippet
        createdAt
      }
      artifacts {
        id
        taskId
        label
        path
        kind
        createdAt
      }
      knowledge {
        id
        path
        title
        projectKey
        excerpt
        content
        tags
        createdAt
      }
    }
  }
`

const VIEW_ICONS = {
  today: Sun,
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
  onOpenSearchRun,
  onOpenSearchThread,
  onOpenSearchArtifact,
  onOpenSearchKnowledge,
  recentFailedRun = null,
}) => {
  const [keyword, setKeyword] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [copyFeedback, setCopyFeedback] = useState('')
  const [registryActions, setRegistryActions] = useState(() =>
    getActionRegistry()
  )
  const [runWorkspaceSearch, { data: searchData }] = useLazyQuery(
    WORKSPACE_SEARCH_QUERY,
    { fetchPolicy: 'network-only' }
  )
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const trimmed = keyword.trim()
    if (trimmed.length < 2) return
    const timer = window.setTimeout(() => {
      void runWorkspaceSearch({ variables: { query: trimmed, limit: 6 } })
    }, 220)
    return () => window.clearTimeout(timer)
  }, [keyword, open, runWorkspaceSearch])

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
      {
        id: 'action:mcp',
        group: '快捷操作',
        title: 'MCP 服务管理',
        subtitle: '查看、新增、探测与跨 Agent 同步本地 MCP 服务',
        keywords: 'mcp server 配置 同步 探测 插件',
        icon: PlugZap,
        run: () => onNavigate?.('market', { marketTab: 'mcp' }),
      },
      {
        id: 'action:profile',
        group: '快捷操作',
        title: '个人头像与昵称设置',
        subtitle: '切换卡通头像预设、修改界面昵称与登录密码',
        keywords: '头像 昵称 个人资料 账号 密码 profile avatar',
        icon: User,
        run: () => onNavigate?.('health', { settingsTab: 'security' }),
      },
      {
        id: 'action:maintenance',
        group: '快捷操作',
        title: '本地数据维护与清理',
        subtitle: '查看数据库体积、自动备份与历史日志清理',
        keywords: '数据 维护 清理 备份 sqlite maintenance backup',
        icon: Database,
        run: () => onNavigate?.('health', { settingsTab: 'maintenance' }),
      },
      recentFailedRun
        ? {
            id: 'action:recent-failed',
            group: '快捷操作',
            title: `排查最近失败：${recentFailedRun.title}`,
            subtitle: `${recentFailedRun.platform || '本地引擎'} · 点击查看失败详情与诊断`,
            keywords: '失败 异常 报错 重试 failed error',
            icon: AlertTriangle,
            run: () => onOpenSearchRun?.(recentFailedRun.id),
          }
        : {
            id: 'action:failures',
            group: '快捷操作',
            title: '待处理与失败诊断',
            subtitle: '打开待处理中心查看需要关注或重试的事项',
            keywords: '失败 异常 报错 重试 failed error',
            icon: AlertTriangle,
            run: () => onNavigate?.('actions'),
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
      icon: getAgentRoleIcon(agent.slug),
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

    const workbenchItems = [
      {
        id: 'wb:files',
        group: '工作台快捷视图',
        title: '工作台：文件与目录',
        subtitle: '浏览项目文件、多标签预览与引用到对话',
        badge: 'Alt+2',
        keywords: '文件 目录 tree files 预览 workbench',
        icon: FileText,
        run: () => {
          onNavigate?.('runbooks')
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('flock:workbench-command', {
                detail: { tab: 'files' },
              })
            )
          }, 0)
        },
      },
      {
        id: 'wb:grep',
        group: '工作台快捷视图',
        title: '工作台：全文搜代码',
        subtitle: '按关键字搜索代码行并跳转选中行号',
        badge: '⌘⇧F',
        keywords: '搜代码 全文 搜索 grep content search',
        icon: Search,
        run: () => {
          onNavigate?.('runbooks')
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('flock:workbench-command', {
                detail: { tab: 'files', focusContentSearch: true },
              })
            )
          }, 0)
        },
      },
      {
        id: 'wb:git',
        group: '工作台快捷视图',
        title: '工作台：Git 变更与提交',
        subtitle: '查看彩色 Diff、暂存文件与本地提交',
        badge: 'Alt+3',
        keywords: 'git diff commit 暂存 提交 变更',
        icon: Activity,
        run: () => {
          onNavigate?.('runbooks')
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('flock:workbench-command', {
                detail: { tab: 'git' },
              })
            )
          }, 0)
        },
      },
      {
        id: 'wb:terminal',
        group: '工作台快捷视图',
        title: '工作台：受控终端',
        subtitle: '执行诊断命令或把报错发给 Agent 排查',
        badge: '⌘`',
        keywords: '终端 命令 terminal shell cli',
        icon: Sparkles,
        run: () => {
          onNavigate?.('runbooks')
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('flock:workbench-command', {
                detail: { tab: 'terminal' },
              })
            )
          }, 0)
        },
      },
      {
        id: 'wb:browser',
        group: '工作台快捷视图',
        title: '工作台：内置浏览器',
        subtitle: '预览本地端口、HTML 交付物、截图与 Console 报错',
        badge: 'Alt+6',
        keywords: '浏览器 预览 browser webview html 截图',
        icon: Globe,
        run: () => {
          onNavigate?.('runbooks')
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('flock:workbench-command', {
                detail: { tab: 'browser' },
              })
            )
          }, 0)
        },
      },
    ]

    const all = [
      ...pinnedRegistryItems,
      ...workflowRegistryItems,
      ...workbenchItems,
      ...quickActions,
      ...viewItems,
      ...agentItems,
    ]
    if (!q) {
      return [
        ...pinnedRegistryItems,
        ...workbenchItems,
        ...quickActions,
        ...viewItems,
        ...agentItems.slice(0, 6),
      ]
    }
    const staticMatches = all.filter((item) =>
      item.keywords.toLowerCase().includes(q)
    )
    const rawTrimmed = keyword.trim()
    const searchHits = []
    if (rawTrimmed.length >= 2 && searchData?.workspaceSearch) {
      for (const run of searchData.workspaceSearch.runs || []) {
        searchHits.push({
          id: `search:run:${run.id}`,
          group: '执行线程',
          title: run.title,
          subtitle: `${run.projectName || run.platform} · ${run.primaryAgent}`,
          keywords: run.title,
          icon: Activity,
          run: () => onOpenSearchRun?.(run.id),
        })
      }
      for (const msg of searchData.workspaceSearch.messages || []) {
        searchHits.push({
          id: `search:msg:${msg.id}`,
          group: '场景对话',
          title: msg.snippet,
          subtitle: msg.threadKey,
          keywords: msg.snippet,
          icon: MessageSquare,
          run: () => onOpenSearchThread?.(msg.threadKey),
        })
      }
      for (const art of searchData.workspaceSearch.artifacts || []) {
        searchHits.push({
          id: `search:art:${art.id}`,
          group: '产物与报告',
          title: art.label || art.path,
          subtitle: art.path,
          keywords: art.label,
          icon: FileText,
          run: () => onOpenSearchArtifact?.(art.taskId),
        })
      }
      for (const kb of searchData.workspaceSearch.knowledge || []) {
        searchHits.push({
          id: `search:kb:${kb.id}`,
          group: '知识库',
          title: kb.title,
          subtitle: `${kb.projectKey === '_global' ? '全局知识' : kb.projectKey} · ${kb.excerpt}`,
          keywords: kb.title,
          icon: BookOpen,
          run: () => onOpenSearchKnowledge?.(kb),
        })
      }
    }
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
      if (
        explicitCommand ||
        (staticMatches.length === 0 && searchHits.length === 0)
      ) {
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
          return [...quickItems, ...searchHits, ...staticMatches]
        }
      }
    }
    if (staticMatches.length === 0 && searchHits.length === 0) return []
    return [...staticMatches, ...searchHits]
  }, [
    agents,
    keyword,
    onCreateTask,
    onNavigate,
    onOpenAppearance,
    onOpenSearchArtifact,
    onOpenSearchKnowledge,
    onOpenSearchRun,
    onOpenSearchThread,
    recentFailedRun,
    onRunQuickCommand,
    onSelectAgent,
    onToggleTheme,
    onTriggerAction,
    parsedQuick,
    registryActions,
    searchData,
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
                        className={`command-option-icon${item.color ? ' has-role-color' : ''}`}
                        style={
                          item.color ? roleBadgeStyle(item.color) : undefined
                        }
                        aria-hidden="true"
                      >
                        {Icon ? (
                          <Icon size={15} strokeWidth={1.8} />
                        ) : (
                          item.emoji
                        )}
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
