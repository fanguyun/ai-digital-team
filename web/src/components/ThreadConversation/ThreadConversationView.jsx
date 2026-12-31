import { useEffect, useMemo, useRef, useState } from 'react'

import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Globe,
  ListChecks,
  ListTree,
  Paperclip,
  Pencil,
  Quote,
  RotateCcw,
  Search,
  Terminal,
  Wrench,
  X,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import { composePromptWithContext } from 'src/components/ScenarioWorkspace/promptContext'
import ScenarioComposer from 'src/components/ScenarioWorkspace/ScenarioComposer'
import {
  classifyToolCall,
  extractRoutingAndArtifacts,
  parseUserPrompt,
  summarizeToolGroup,
} from 'src/components/ScenarioWorkspace/scenarioMessageFormat'

import {
  formatDurationShort,
  groupTimelineIntoTurns,
  THREAD_TRACE_QUERY,
} from './threadTurns'

export { THREAD_TRACE_QUERY }

const CATEGORY_ICON = {
  read: FileText,
  search: Search,
  edit: Pencil,
  command: Terminal,
  plan: ListChecks,
  browser: Globe,
  other: Wrench,
}

const DEFAULT_VISIBLE_TURNS = 15
const LOAD_MORE_TURNS_STEP = 20
const TERMINAL_FAIL_STATUSES = new Set([
  'FAILED',
  'CANCELLED',
  'ENVIRONMENT_BLOCKED',
])

const formatClock = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

const formatElapsed = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  const pad = (n) => String(n).padStart(2, '0')
  if (hours > 0) return `${hours}:${pad(mins)}:${pad(secs)}`
  return `${pad(mins)}:${pad(secs)}`
}

const makeQuoteSnippet = (markdown) => {
  const plain = String(markdown || '')
    .replace(/```[\s\S]*?```/g, '[代码块]')
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return ''
  return plain.length > 120 ? `${plain.slice(0, 119)}…` : plain
}

const buildTimeline = (messages = [], tools = []) => {
  const events = []
  messages.forEach((msg, index) => {
    events.push({
      kind: 'message',
      key: `msg-${index}-${msg.createdAt}`,
      ts: new Date(msg.createdAt).getTime() || index,
      order: index,
      data: msg,
    })
  })
  tools.forEach((tool, index) => {
    events.push({
      kind: 'tool',
      key: `tool-${index}-${tool.createdAt}`,
      ts: new Date(tool.createdAt).getTime() || index,
      order: messages.length + index,
      data: tool,
    })
  })
  events.sort((a, b) => (a.ts === b.ts ? a.order - b.order : a.ts - b.ts))

  const grouped = []
  for (const ev of events) {
    if (ev.kind === 'tool') {
      const prev = grouped[grouped.length - 1]
      if (prev && prev.kind === 'tool-group') {
        prev.tools.push(ev.data)
      } else {
        grouped.push({
          kind: 'tool-group',
          key: `tg-${ev.key}`,
          tools: [ev.data],
        })
      }
    } else {
      grouped.push(ev)
    }
  }
  return grouped
}

const ThreadConversationView = ({
  runId,
  platform,
  agentName,
  isRunning = false,
  runStatus = '',
  runSummary = '',
  fullThread = true,
  onSendFollowUp,
  onCancelRun,
  followUpPlaceholder = '继续追问或补充指令…',
  followUpDisabledReason = '',
  resumeCommand = '',
  onOpenLog,
  onOpenArtifacts,
  onPreviewArtifact,
  onOpenFileLink,
  onSaveKnowledge,
  externalDraft = '',
  onExternalDraftConsumed,
  externalAttachedFile = null,
  onExternalAttachedFileConsumed,
  skills = [],
  projectName = '',
  emptyHint = '暂时还没有读到会话消息。',
}) => {
  const [densityMode, setDensityMode] = useState('compact')
  const [expandedProcesses, setExpandedProcesses] = useState({})
  const [expandedSteps, setExpandedSteps] = useState({})
  const [expandedRawPrompts, setExpandedRawPrompts] = useState({})
  const [draft, setDraft] = useState('')
  const [attachedFiles, setAttachedFiles] = useState([])
  const [selectedSkills, setSelectedSkills] = useState([])
  const [followUpMode, setFollowUpMode] = useState('auto')
  const [composerFocusNonce, setComposerFocusNonce] = useState(0)
  const [sending, setSending] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [sendError, setSendError] = useState('')
  const [queuedPrompts, setQueuedPrompts] = useState([])
  const [pendingPrompt, setPendingPrompt] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const [copiedResume, setCopiedResume] = useState(false)
  const [isAtBottom, setIsAtBottom] = useState(true)
  const [isAtTop, setIsAtTop] = useState(true)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  const [tocOpen, setTocOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeMatchIdx, setActiveMatchIdx] = useState(0)
  const [flashTurnId, setFlashTurnId] = useState(null)
  const [visibleTurnCount, setVisibleTurnCount] = useState(
    DEFAULT_VISIBLE_TURNS
  )

  const rootRef = useRef(null)
  const searchInputRef = useRef(null)
  const topRef = useRef(null)
  const bottomRef = useRef(null)
  const turnRefs = useRef({})
  const isAtBottomRef = useRef(true)
  const prevLengthRef = useRef(0)
  const initialScrollDoneForRunRef = useRef(null)
  const prevIsRunningRef = useRef(isRunning)
  const prevPendingRunningRef = useRef(isRunning)
  const runStartFallbackRef = useRef(null)
  const pendingPromptRef = useRef(null)

  useEffect(() => {
    pendingPromptRef.current = pendingPrompt
  }, [pendingPrompt])

  const { data, loading, error, refetch } = useQuery(THREAD_TRACE_QUERY, {
    variables: { runId, fullThread },
    skip: !runId,
    fetchPolicy: 'cache-and-network',
    pollInterval: isRunning || Boolean(pendingPrompt) ? 2500 : 0,
  })

  useEffect(() => {
    setVisibleTurnCount(DEFAULT_VISIBLE_TURNS)
    prevLengthRef.current = 0
    const pending = pendingPromptRef.current
    if (pending && Date.now() - pending.sentAt <= 8000) {
      void refetch?.()
    } else if (pending) {
      setPendingPrompt(null)
    }
  }, [runId, refetch])

  const trace = data?.taskRunTrace
  const timeline = useMemo(
    () => buildTimeline(trace?.messages || [], trace?.tools || []),
    [trace?.messages, trace?.tools]
  )

  const turns = useMemo(
    () => groupTimelineIntoTurns(timeline, { isRunning }),
    [timeline, isRunning]
  )

  // Clear optimistic pending prompt once trace reflects it or run terminates/fails
  useEffect(() => {
    const wasRunning = prevPendingRunningRef.current
    prevPendingRunningRef.current = isRunning
    if (!pendingPrompt) return

    if (TERMINAL_FAIL_STATUSES.has(runStatus)) {
      const failedContent = pendingPrompt.content
      setPendingPrompt(null)
      setDraft((prev) => (prev.trim() ? prev : failedContent))
      if (runStatus === 'FAILED' || runStatus === 'ENVIRONMENT_BLOCKED') {
        setSendError(
          runSummary
            ? `本轮执行失败：${runSummary}`
            : '本轮执行失败，请查看执行日志。'
        )
      }
      return
    }

    const firstLine =
      pendingPrompt.content
        .trim()
        .split('\n')
        .map((line) => line.trim())
        .find(Boolean) || ''
    const needle = firstLine.slice(0, 60)
    const recentTurns = turns.slice(-3)
    const matched =
      Boolean(needle) &&
      recentTurns.some((turn) => {
        if (!turn.userItem) return false
        const text = parseUserPrompt(turn.userItem.data?.content).text
        return text.includes(needle)
      })
    if (matched) {
      setPendingPrompt(null)
      return
    }
    if (timeline.length > pendingPrompt.baselineCount) {
      const latestItem = timeline[timeline.length - 1]
      const latestTs = new Date(latestItem?.data?.createdAt || 0).getTime()
      if (latestTs >= pendingPrompt.sentAt - 1000) {
        setPendingPrompt(null)
        return
      }
    }
    if (wasRunning && !isRunning && Date.now() - pendingPrompt.sentAt > 2000) {
      void refetch?.()
      setPendingPrompt(null)
    }
  }, [
    turns,
    timeline,
    isRunning,
    pendingPrompt,
    runStatus,
    runSummary,
    refetch,
  ])

  const lastUserPrompt = useMemo(() => {
    for (let i = turns.length - 1; i >= 0; i -= 1) {
      const userItem = turns[i].userItem
      if (!userItem) continue
      const parsed = parseUserPrompt(userItem.data?.content)
      if (parsed.text) return parsed.text
    }
    return ''
  }, [turns])

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const matchedTurnIds = useMemo(() => {
    if (!normalizedQuery) return []
    return turns
      .filter((turn) => turn.searchText.includes(normalizedQuery))
      .map((turn) => turn.id)
  }, [turns, normalizedQuery])

  const matchedTurnIdSet = useMemo(
    () => new Set(matchedTurnIds),
    [matchedTurnIds]
  )

  useEffect(() => {
    setActiveMatchIdx(0)
  }, [normalizedQuery])

  const earliestTimestamp = useMemo(() => {
    let minTs = Infinity
    for (const msg of trace?.messages || []) {
      const ts = new Date(msg.createdAt).getTime()
      if (!Number.isNaN(ts) && ts > 0 && ts < minTs) minTs = ts
    }
    for (const tool of trace?.tools || []) {
      const ts = new Date(tool.createdAt).getTime()
      if (!Number.isNaN(ts) && ts > 0 && ts < minTs) minTs = ts
    }
    return Number.isFinite(minTs) ? minTs : null
  }, [trace?.messages, trace?.tools])

  // Live elapsed timer when running
  useEffect(() => {
    if (!isRunning) {
      runStartFallbackRef.current = null
      setElapsedSeconds(0)
      return undefined
    }
    if (!runStartFallbackRef.current) {
      runStartFallbackRef.current = Date.now()
    }
    const baseTime = earliestTimestamp ?? runStartFallbackRef.current
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - baseTime) / 1000)))
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [isRunning, earliestTimestamp])

  // Auto-dispatch queued follow-up when run finishes
  useEffect(() => {
    const wasRunning = prevIsRunningRef.current
    prevIsRunningRef.current = isRunning
    if (
      wasRunning &&
      !isRunning &&
      queuedPrompts.length > 0 &&
      onSendFollowUp &&
      !sending
    ) {
      const [nextPrompt, ...rest] = queuedPrompts
      setQueuedPrompts(rest)
      setSending(true)
      setSendError('')
      Promise.resolve(onSendFollowUp(nextPrompt))
        .catch((err) => {
          setDraft(nextPrompt)
          setSendError(err instanceof Error ? err.message : '排队发送失败')
        })
        .finally(() => {
          setSending(false)
        })
    }
  }, [isRunning, queuedPrompts, onSendFollowUp, sending])

  // Consume external draft injected from right-pane workbench actions
  useEffect(() => {
    if (!externalDraft) return
    setDraft(externalDraft)
    setComposerFocusNonce((prev) => prev + 1)
    onExternalDraftConsumed?.()
  }, [externalDraft, onExternalDraftConsumed])

  // Consume external attached file injected from right-pane workbench Files tab
  useEffect(() => {
    if (!externalAttachedFile?.path) return
    setAttachedFiles((prev) =>
      prev.some((item) => item.path === externalAttachedFile.path)
        ? prev
        : [
            ...prev,
            {
              path: externalAttachedFile.path,
              name:
                externalAttachedFile.name ||
                externalAttachedFile.path.split(/[/\\]/).pop() ||
                externalAttachedFile.path,
            },
          ]
    )
    onExternalAttachedFileConsumed?.()
  }, [externalAttachedFile, onExternalAttachedFileConsumed])

  // Focus search input when opened
  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus()
    }
  }, [searchOpen])

  // Track whether the bottom sentinel is visible in viewport
  useEffect(() => {
    const sentinel = bottomRef.current
    if (!sentinel) return undefined

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0]
          const visible = Boolean(entry?.isIntersecting)
          isAtBottomRef.current = visible
          setIsAtBottom(visible)
        },
        { threshold: 0.1 }
      )
      observer.observe(sentinel)
      return () => observer.disconnect()
    }

    const handleScroll = () => {
      const rect = sentinel.getBoundingClientRect()
      const visible = rect.top <= window.innerHeight + 120
      isAtBottomRef.current = visible
      setIsAtBottom(visible)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [timeline.length])

  // Track whether the top sentinel is visible in viewport
  useEffect(() => {
    const sentinel = topRef.current
    if (!sentinel) return undefined

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0]
          setIsAtTop(Boolean(entry?.isIntersecting))
        },
        { threshold: 0.1 }
      )
      observer.observe(sentinel)
      return () => observer.disconnect()
    }

    const handleScroll = () => {
      const rect = sentinel.getBoundingClientRect()
      setIsAtTop(rect.top >= -120)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [timeline.length])

  // Auto-scroll to bottom on initial load / runId switch, and smoothly follow new items near bottom
  useEffect(() => {
    const prevLen = prevLengthRef.current
    prevLengthRef.current = timeline.length
    if (!timeline.length) return

    if (initialScrollDoneForRunRef.current !== runId) {
      initialScrollDoneForRunRef.current = runId
      isAtBottomRef.current = true
      setIsAtBottom(true)
      if (typeof bottomRef.current?.scrollIntoView === 'function') {
        bottomRef.current.scrollIntoView({ behavior: 'auto', block: 'end' })
      }
      return
    }

    if (timeline.length > prevLen && isAtBottomRef.current) {
      if (typeof bottomRef.current?.scrollIntoView === 'function') {
        bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }
    }
  }, [timeline.length, runId])

  const jumpToTurn = (turnId) => {
    setTocOpen(false)
    if (turns.length > visibleTurnCount) {
      const targetIdx = turns.findIndex((t) => t.id === turnId)
      const hiddenCount = turns.length - visibleTurnCount
      if (targetIdx !== -1 && targetIdx < hiddenCount) {
        setVisibleTurnCount(turns.length)
      }
    }
    setTimeout(() => {
      const node = turnRefs.current[turnId]
      if (node && typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }, 0)
    setFlashTurnId(turnId)
    setTimeout(() => {
      setFlashTurnId((current) => (current === turnId ? null : current))
    }, 1500)
  }

  const handleSearchStep = (direction) => {
    if (!matchedTurnIds.length) return
    const nextIdx =
      (activeMatchIdx + direction + matchedTurnIds.length) %
      matchedTurnIds.length
    setActiveMatchIdx(nextIdx)
    jumpToTurn(matchedTurnIds[nextIdx])
  }

  const handleCopy = (id, text) => {
    if (!text) return
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedId(id)
    setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current))
    }, 1500)
  }

  const handleCopyResume = () => {
    if (!resumeCommand) return
    navigator.clipboard?.writeText(resumeCommand).catch(() => {})
    setCopiedResume(true)
    setTimeout(() => setCopiedResume(false), 1500)
  }

  const handleJumpToTop = () => {
    setIsAtTop(true)
    if (typeof topRef.current?.scrollIntoView === 'function') {
      topRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleJumpToBottom = () => {
    isAtBottomRef.current = true
    setIsAtBottom(true)
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }

  const handleInsertIntoDraft = (text) => {
    if (!onSendFollowUp || !text) return
    setDraft(text)
    setComposerFocusNonce((prev) => prev + 1)
  }

  const handleCancel = async () => {
    if (!onCancelRun || cancelling) return
    setCancelling(true)
    setSendError('')
    try {
      await onCancelRun()
    } catch (err) {
      setSendError(err instanceof Error ? err.message : '停止执行失败')
    } finally {
      setCancelling(false)
    }
  }

  const handleSend = async () => {
    const content = composePromptWithContext({
      text: draft,
      attachedFiles,
      selectedSkills,
    })
    if (!content || sending || !onSendFollowUp) return

    const prevDraft = draft
    const prevFiles = attachedFiles
    const prevSkills = selectedSkills

    if (isRunning) {
      setQueuedPrompts((prev) => [...prev, content])
      setDraft('')
      setAttachedFiles([])
      setSelectedSkills([])
      return
    }

    setPendingPrompt({
      content,
      sentAt: Date.now(),
      baselineCount: timeline.length,
    })
    setDraft('')
    setAttachedFiles([])
    setSelectedSkills([])
    setSending(true)
    setSendError('')
    try {
      await (followUpMode === 'readonly'
        ? onSendFollowUp(content, { readOnly: true })
        : onSendFollowUp(content))
      void refetch?.()
      if (typeof bottomRef.current?.scrollIntoView === 'function') {
        bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }
    } catch (err) {
      setPendingPrompt(null)
      setDraft(prevDraft)
      setAttachedFiles(prevFiles)
      setSelectedSkills(prevSkills)
      setSendError(err instanceof Error ? err.message : '发送失败')
    } finally {
      setSending(false)
    }
  }

  // Keyboard shortcut Cmd/Ctrl+F opens in-thread search
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        const active = document.activeElement
        if (
          !rootRef.current ||
          !active ||
          active === document.body ||
          rootRef.current.contains(active)
        ) {
          event.preventDefault()
          setSearchOpen(true)
          setTocOpen(false)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const toolLabel = formatToolLabel(platform, true)
  const hasAnyProcess = turns.some((turn) => turn.processItems.length > 0)
  const showJumpTop = !isAtTop && timeline.length > 0
  const showJumpBottom = !isAtBottom && timeline.length >= 3
  const hiddenTurnCount =
    !normalizedQuery && turns.length > visibleTurnCount
      ? turns.length - visibleTurnCount
      : 0
  const displayedTurns =
    hiddenTurnCount > 0 ? turns.slice(hiddenTurnCount) : turns

  const renderToolSteps = (tools, keyPrefix) => (
    <div className="thread-conv-timeline">
      {tools.map((tool, toolIdx) => {
        const info = classifyToolCall(tool)
        const StepIcon = CATEGORY_ICON[info.category] || Wrench
        const stepKey = `${keyPrefix}-step-${toolIdx}`
        const hasOutput = Boolean(tool.detail || tool.result)
        const stepExpanded = Boolean(expandedSteps[stepKey])
        const stepCopied = copiedId === stepKey
        const copyPayload = [tool.detail, tool.result]
          .filter(Boolean)
          .join('\n\n')

        return (
          <div
            className={`thread-conv-step${stepExpanded ? ' is-expanded' : ''}`}
            key={`${tool.createdAt}-${toolIdx}`}
          >
            <span className="thread-conv-step-dot" aria-hidden="true" />
            {hasOutput ? (
              <button
                type="button"
                className="thread-conv-step-row"
                aria-expanded={stepExpanded}
                onClick={() =>
                  setExpandedSteps((prev) => ({
                    ...prev,
                    [stepKey]: !prev[stepKey],
                  }))
                }
              >
                <StepIcon
                  size={12}
                  aria-hidden="true"
                  className="thread-conv-step-icon"
                />
                <span className="thread-conv-step-verb">{info.verb}</span>
                {info.target && (
                  <span className="thread-conv-step-target" title={tool.detail}>
                    {info.target}
                  </span>
                )}
                {tool.redacted && (
                  <span className="thread-conv-redacted">已脱敏</span>
                )}
                <time>{formatClock(tool.createdAt)}</time>
                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className="thread-conv-step-chevron"
                  style={{
                    transform: stepExpanded ? 'rotate(180deg)' : 'none',
                  }}
                />
              </button>
            ) : (
              <div className="thread-conv-step-row is-static">
                <StepIcon
                  size={12}
                  aria-hidden="true"
                  className="thread-conv-step-icon"
                />
                <span className="thread-conv-step-verb">{info.verb}</span>
                {tool.redacted && (
                  <span className="thread-conv-redacted">已脱敏</span>
                )}
                <time>{formatClock(tool.createdAt)}</time>
              </div>
            )}

            {hasOutput && stepExpanded && (
              <div className="thread-conv-step-output">
                <div className="thread-conv-step-output-bar">
                  <span>{tool.name || info.verb}</span>
                  <div className="thread-conv-step-output-actions">
                    {tool.resultTruncated && (
                      <span className="thread-conv-truncated">输出已截断</span>
                    )}
                    {copyPayload && (
                      <button
                        type="button"
                        className="thread-conv-step-copy"
                        aria-label={stepCopied ? '已复制步骤内容' : '复制'}
                        onClick={() => handleCopy(stepKey, copyPayload)}
                      >
                        {stepCopied ? (
                          <Check size={11} aria-hidden="true" />
                        ) : (
                          <Copy size={11} aria-hidden="true" />
                        )}
                        <span>{stepCopied ? '已复制' : '复制'}</span>
                      </button>
                    )}
                  </div>
                </div>
                {tool.detail && (
                  <code className="thread-conv-step-detail">{tool.detail}</code>
                )}
                {tool.result && (
                  <pre className="thread-conv-step-result">
                    {tool.result}
                    {tool.resultTruncated ? '…' : ''}
                  </pre>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="thread-conv" ref={rootRef}>
      <div className="thread-conv-meta">
        <span className="thread-conv-meta-item">
          <AgentToolIcon tool={platform} size={13} />
          <span>{toolLabel}</span>
        </span>
        {agentName && (
          <span className="thread-conv-meta-item">{agentName}</span>
        )}
        {isRunning && (
          <span className="thread-conv-live">
            <span
              className="scenario-status-dot is-running"
              aria-hidden="true"
            />
            <span>执行中 · 实时同步</span>
            <span className="thread-conv-elapsed">
              {formatElapsed(elapsedSeconds)}
            </span>
          </span>
        )}

        <div className="thread-conv-meta-actions">
          {hasAnyProcess && (
            <button
              type="button"
              className={`thread-conv-meta-btn${densityMode === 'detailed' ? ' is-active' : ''}`}
              aria-pressed={densityMode === 'detailed'}
              onClick={() => {
                const next = densityMode === 'compact' ? 'detailed' : 'compact'
                setDensityMode(next)
                setExpandedProcesses({})
              }}
            >
              <span>{densityMode === 'compact' ? '精简结论' : '完整过程'}</span>
            </button>
          )}

          {turns.length >= 2 && (
            <div className="thread-conv-toc-wrap">
              <button
                type="button"
                className={`thread-conv-meta-btn${tocOpen ? ' is-active' : ''}`}
                aria-expanded={tocOpen}
                onClick={() => setTocOpen((prev) => !prev)}
              >
                <ListTree size={12} aria-hidden="true" />
                <span>共 {turns.length} 轮</span>
              </button>
              {tocOpen && (
                <div className="thread-conv-turn-menu" role="menu">
                  {turns.map((turn) => (
                    <button
                      key={turn.id}
                      type="button"
                      className="thread-conv-turn-menu-item"
                      role="menuitem"
                      onClick={() => jumpToTurn(turn.id)}
                    >
                      <span className="thread-conv-turn-index">
                        #{turn.index}
                      </span>
                      <span className="thread-conv-turn-preview">
                        {turn.userPreview}
                      </span>
                      {turn.toolCount > 0 && (
                        <span className="thread-conv-turn-steps">
                          {turn.toolCount} 步
                        </span>
                      )}
                      {turn.startedAt && (
                        <time>{formatClock(turn.startedAt)}</time>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {turns.length > 0 && (
            <button
              type="button"
              className={`thread-conv-meta-btn${searchOpen ? ' is-active' : ''}`}
              aria-label="线程内搜索"
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((prev) => !prev)
                setTocOpen(false)
              }}
            >
              <Search size={12} aria-hidden="true" />
              <span>搜索</span>
            </button>
          )}

          {onOpenLog && (
            <button
              type="button"
              className="thread-conv-meta-btn"
              onClick={onOpenLog}
            >
              <Terminal size={12} aria-hidden="true" />
              <span>原始日志</span>
            </button>
          )}
        </div>
      </div>

      {searchOpen && (
        <div className="thread-conv-search-bar">
          <Search size={13} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            aria-label="搜索当前线程"
            className="thread-conv-search-input"
            placeholder="搜索提问、回复或工具命令…（Enter 下一个，Esc 关闭）"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setSearchOpen(false)
                setSearchQuery('')
              } else if (event.key === 'Enter') {
                event.preventDefault()
                handleSearchStep(event.shiftKey ? -1 : 1)
              }
            }}
          />
          {normalizedQuery && (
            <span className="thread-conv-search-count">
              {matchedTurnIds.length > 0
                ? `${activeMatchIdx + 1} / ${matchedTurnIds.length}`
                : '0 匹配'}
            </span>
          )}
          <button
            type="button"
            className="thread-conv-search-nav"
            aria-label="上一个匹配"
            disabled={!matchedTurnIds.length}
            onClick={() => handleSearchStep(-1)}
          >
            <ChevronUp size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="thread-conv-search-nav"
            aria-label="下一个匹配"
            disabled={!matchedTurnIds.length}
            onClick={() => handleSearchStep(1)}
          >
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="thread-conv-search-nav"
            aria-label="关闭搜索"
            onClick={() => {
              setSearchOpen(false)
              setSearchQuery('')
            }}
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="thread-conv-scroll">
      <div className="thread-conv-list">
        <div ref={topRef} className="thread-conv-top-sentinel" />
        {loading && !timeline.length && !pendingPrompt && (
          <p className="thread-conv-empty">正在读取会话对话…</p>
        )}
        {error && !timeline.length && !pendingPrompt && (
          <p className="thread-conv-empty">会话读取失败：{error.message}</p>
        )}
        {!loading && !error && !timeline.length && !pendingPrompt && (
          <p className="thread-conv-empty">
            {isRunning
              ? `${toolLabel} 正在启动，稍后将自动显示对话与步骤…`
              : emptyHint}
          </p>
        )}

        {trace?.truncated && (
          <p className="thread-conv-empty">
            对话较长，仅展示最近部分记录；完整历史可在本地 {toolLabel}{' '}
            客户端查看。
          </p>
        )}

        {hiddenTurnCount > 0 && (
          <div className="thread-conv-load-more">
            <span>已隐藏更早 {hiddenTurnCount} 轮</span>
            <button
              type="button"
              className="thread-conv-meta-btn"
              onClick={() =>
                setVisibleTurnCount((prev) =>
                  Math.min(turns.length, prev + LOAD_MORE_TURNS_STEP)
                )
              }
            >
              加载更早 {Math.min(hiddenTurnCount, LOAD_MORE_TURNS_STEP)} 轮
            </button>
            <button
              type="button"
              className="thread-conv-meta-btn"
              onClick={() => setVisibleTurnCount(turns.length)}
            >
              展开全部
            </button>
          </div>
        )}

        {displayedTurns.map((turn) => {
          const isDimmed =
            Boolean(normalizedQuery) && !matchedTurnIdSet.has(turn.id)
          const isSearchCurrent =
            Boolean(normalizedQuery) &&
            matchedTurnIds[activeMatchIdx] === turn.id
          const isFlashed = flashTurnId === turn.id

          const processExpanded =
            expandedProcesses[turn.id] !== undefined
              ? Boolean(expandedProcesses[turn.id])
              : densityMode === 'detailed' || turn.isLive

          const latestTool = turn.allTools[turn.allTools.length - 1]
          const latestInfo = latestTool ? classifyToolCall(latestTool) : null
          const processSummary = summarizeToolGroup(turn.allTools)
          const durationLabel = formatDurationShort(turn.durationSec)

          const turnClass = [
            'thread-turn',
            isDimmed ? 'is-dimmed' : '',
            isSearchCurrent ? 'is-search-current' : '',
            isFlashed ? 'is-flash' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <section
              key={turn.id}
              className={turnClass}
              ref={(el) => {
                turnRefs.current[turn.id] = el
              }}
            >
              {turn.userItem &&
                (() => {
                  const userMsg = turn.userItem.data
                  const promptParsed = parseUserPrompt(userMsg.content)
                  if (!promptParsed.text && !promptParsed.files.length) {
                    return null
                  }
                  const rawOpen = Boolean(expandedRawPrompts[turn.userItem.key])

                  return (
                    <div className="scenario-message is-user">
                      <div className="scenario-user-wrap">
                        {promptParsed.files.length > 0 && (
                          <div className="thread-conv-attachments">
                            {promptParsed.files.map((file) => (
                              <span
                                key={file.path}
                                className="thread-conv-file-chip"
                                title={file.path}
                              >
                                <Paperclip size={11} aria-hidden="true" />
                                <span>{file.label}</span>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="scenario-message-bubble">
                          <div className="scenario-message-text">
                            {promptParsed.text}
                          </div>
                        </div>
                        <div className="thread-conv-user-actions">
                          {promptParsed.hasContext && (
                            <button
                              type="button"
                              className="thread-conv-raw-toggle"
                              aria-expanded={rawOpen}
                              onClick={() =>
                                setExpandedRawPrompts((prev) => ({
                                  ...prev,
                                  [turn.userItem.key]: !prev[turn.userItem.key],
                                }))
                              }
                            >
                              {rawOpen ? '收起提示' : '查看完整提示'}
                            </button>
                          )}
                          {onSendFollowUp && promptParsed.text && (
                            <button
                              type="button"
                              className="thread-conv-user-btn"
                              onClick={() =>
                                handleInsertIntoDraft(promptParsed.text)
                              }
                            >
                              <RotateCcw size={11} aria-hidden="true" />
                              <span>重新编辑</span>
                            </button>
                          )}
                        </div>
                        {promptParsed.hasContext && rawOpen && (
                          <pre className="thread-conv-raw-pre">
                            {promptParsed.raw}
                          </pre>
                        )}
                      </div>
                    </div>
                  )
                })()}

              {turn.processItems.length > 0 && (
                <div
                  className={`thread-turn-process${turn.isLive ? ' is-live' : ''}`}
                >
                  <button
                    type="button"
                    className="thread-turn-process-toggle"
                    aria-expanded={processExpanded}
                    onClick={() =>
                      setExpandedProcesses((prev) => ({
                        ...prev,
                        [turn.id]: !processExpanded,
                      }))
                    }
                  >
                    {turn.isLive ? (
                      <span
                        className="scenario-status-dot is-running"
                        aria-hidden="true"
                      />
                    ) : (
                      <Wrench size={12} aria-hidden="true" />
                    )}
                    <span className="thread-turn-process-summary">
                      {turn.isLive
                        ? latestInfo
                          ? `正在执行 · ${latestInfo.verb}${latestInfo.target ? ` · ${latestInfo.target}` : ''}`
                          : '正在思考与推进…'
                        : turn.toolCount > 0
                          ? `已完成 ${turn.toolCount} 步操作 · ${processSummary}`
                          : `思考与过程 · ${turn.processItems.length} 条`}
                    </span>
                    {turn.isLive ? (
                      <span className="thread-conv-elapsed">
                        {formatElapsed(elapsedSeconds)}
                      </span>
                    ) : (
                      durationLabel && (
                        <span className="thread-turn-process-duration">
                          用时 {durationLabel}
                        </span>
                      )
                    )}
                    {turn.toolCount > 0 && (
                      <span className="thread-conv-tool-count">
                        {turn.toolCount} 步
                      </span>
                    )}
                    <ChevronDown
                      size={13}
                      aria-hidden="true"
                      style={{
                        transform: processExpanded ? 'rotate(180deg)' : 'none',
                        transition: 'transform 0.14s ease',
                        flexShrink: 0,
                      }}
                    />
                  </button>

                  {processExpanded && (
                    <div className="thread-turn-process-body">
                      {turn.processItems.map((item) => {
                        if (item.kind === 'tool-group') {
                          return (
                            <div key={item.key}>
                              {renderToolSteps(item.tools, item.key)}
                            </div>
                          )
                        }
                        const msg = item.data
                        const parsed = extractRoutingAndArtifacts(msg.content)
                        if (!parsed.cleaned && parsed.routingMeta) {
                          return (
                            <div
                              className="thread-conv-routing-only"
                              key={item.key}
                            >
                              <span>{parsed.routingMeta}</span>
                              {msg.createdAt && (
                                <time className="thread-conv-time">
                                  {formatClock(msg.createdAt)}
                                </time>
                              )}
                            </div>
                          )
                        }
                        return (
                          <div
                            className="thread-turn-process-note"
                            key={item.key}
                          >
                            <MarkdownDocument
                              content={parsed.cleaned || msg.content}
                              toggle={false}
                              onOpenFileLink={onOpenFileLink}
                            />
                            {parsed.routingMeta && (
                              <div className="scenario-turn-routing">
                                {parsed.routingMeta}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {turn.finalItems.map((item) => {
                const msg = item.data
                const parsed = extractRoutingAndArtifacts(msg.content)
                const copied = copiedId === item.key
                const copyText =
                  parsed.cleaned || parsed.routingMeta || msg.content

                return (
                  <article className="scenario-turn" key={item.key}>
                    {parsed.cleaned && (
                      <div className="scenario-turn-body">
                        <MarkdownDocument
                          content={parsed.cleaned}
                          toggle={false}
                          onOpenFileLink={onOpenFileLink}
                        />
                      </div>
                    )}
                    {parsed.artifacts.length > 0 && (
                      <div className="scenario-turn-artifacts">
                        {parsed.artifacts.map((art) => (
                          <button
                            key={art.path}
                            type="button"
                            className="scenario-artifact-chip"
                            title={art.path}
                            onClick={() => {
                              if (onPreviewArtifact) {
                                onPreviewArtifact(art)
                              } else {
                                onOpenArtifacts?.()
                              }
                            }}
                          >
                            <FileText size={12} aria-hidden="true" />
                            <span>{art.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {parsed.routingMeta && (
                      <div className="scenario-turn-routing">
                        {parsed.routingMeta}
                      </div>
                    )}
                    <div className="scenario-turn-actions is-quiet">
                      <button
                        type="button"
                        className="scenario-turn-action-btn"
                        onClick={() => handleCopy(item.key, copyText)}
                      >
                        {copied ? (
                          <Check size={12} aria-hidden="true" />
                        ) : (
                          <Copy size={12} aria-hidden="true" />
                        )}
                        <span>{copied ? '已复制' : '复制'}</span>
                      </button>
                      {onSendFollowUp && parsed.cleaned && (
                        <button
                          type="button"
                          className="scenario-turn-action-btn"
                          onClick={() =>
                            handleInsertIntoDraft(
                              `> ${makeQuoteSnippet(parsed.cleaned)}\n\n`
                            )
                          }
                        >
                          <Quote size={12} aria-hidden="true" />
                          <span>引用</span>
                        </button>
                      )}
                      {onSaveKnowledge && parsed.cleaned && (
                        <button
                          type="button"
                          className="scenario-turn-action-btn"
                          onClick={() =>
                            onSaveKnowledge({
                              content: parsed.cleaned,
                              createdAt: msg.createdAt,
                            })
                          }
                        >
                          <BookmarkPlus size={12} aria-hidden="true" />
                          <span>沉淀知识</span>
                        </button>
                      )}
                      <span className="thread-conv-time">
                        {formatClock(msg.createdAt)}
                      </span>
                    </div>
                  </article>
                )
              })}
            </section>
          )
        })}

        {pendingPrompt && (
          <section className="thread-turn" aria-live="polite">
            <div className="scenario-message is-user">
              <div className="scenario-user-wrap">
                <div className="scenario-message-bubble">
                  <div className="scenario-message-text">
                    {pendingPrompt.content}
                  </div>
                </div>
              </div>
            </div>
            <div className="thread-turn-process is-live">
              <div className="thread-turn-process-toggle">
                <span
                  className="scenario-status-dot is-running"
                  aria-hidden="true"
                />
                <span className="thread-turn-process-summary">
                  已发送，正在派发并等待本机 {toolLabel} 响应…
                </span>
              </div>
            </div>
          </section>
        )}

        <div ref={bottomRef} className="thread-conv-bottom-sentinel" />
      </div>

      {(showJumpTop || showJumpBottom) && (
        <div
          className="thread-conv-scroll-dock"
          role="group"
          aria-label="对话滚动导航"
        >
          {showJumpTop && (
            <button
              type="button"
              className="scroll-dock-btn"
              aria-label="回到顶部"
              title="回到顶部"
              onClick={handleJumpToTop}
            >
              <ArrowUp size={15} aria-hidden="true" />
            </button>
          )}
          {showJumpBottom && (
            <button
              type="button"
              className="scroll-dock-btn"
              aria-label={isRunning ? '有新进展 · 回到底部' : '回到底部'}
              title={isRunning ? '有新进展 · 回到底部' : '回到底部'}
              onClick={handleJumpToBottom}
            >
              <ArrowDown size={15} aria-hidden="true" />
              {isRunning && (
                <span className="scroll-dock-btn-dot" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}
      </div>

      {onSendFollowUp && (
        <ScenarioComposer
          value={draft}
          onChange={setDraft}
          onSend={handleSend}
          sending={sending}
          placeholder={followUpPlaceholder}
          selectedTool={platform || 'codex'}
          allowEngineChange={false}
          selectedMode={followUpMode}
          onModeChange={setFollowUpMode}
          isProjectThread
          currentTitle={projectName || agentName || toolLabel}
          activeProjectName={projectName || ''}
          skills={skills}
          selectedSkills={selectedSkills}
          onSelectedSkillsChange={setSelectedSkills}
          attachedFiles={attachedFiles}
          onAttachedFilesChange={setAttachedFiles}
          isRunning={isRunning}
          onCancelActive={onCancelRun ? handleCancel : null}
          cancelling={cancelling}
          queuedMessages={queuedPrompts}
          onEditQueued={(idx) => {
            const target = queuedPrompts[idx]
            setQueuedPrompts((prev) => prev.filter((_, i) => i !== idx))
            if (target) handleInsertIntoDraft(target)
          }}
          onCancelQueued={(idx) =>
            setQueuedPrompts((prev) => prev.filter((_, i) => i !== idx))
          }
          lastUserPrompt={lastUserPrompt}
          sendError={sendError}
          inputAriaLabel="继续追问"
          sendAriaLabel={isRunning ? '加入待发队列' : '发送追问'}
          stopAriaLabel="停止执行"
          showContextRing={false}
          focusNonce={composerFocusNonce}
        />
      )}

      {!onSendFollowUp && followUpDisabledReason && (
        <div className="thread-conv-disabled-bar">
          <span>{followUpDisabledReason}</span>
          {resumeCommand && (
            <button
              type="button"
              className="task-run-copy-cmd"
              onClick={handleCopyResume}
            >
              {copiedResume ? (
                <Check size={11} aria-hidden="true" />
              ) : (
                <Copy size={11} aria-hidden="true" />
              )}
              <span>
                {copiedResume ? '已复制命令' : `复制：${resumeCommand}`}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default ThreadConversationView
