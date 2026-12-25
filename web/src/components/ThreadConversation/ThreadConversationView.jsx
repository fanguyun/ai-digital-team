import { useMemo, useRef, useState } from 'react'

import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Terminal,
  Wrench,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import { extractRoutingAndArtifacts } from 'src/components/ScenarioWorkspace/scenarioMessageFormat'

export const THREAD_TRACE_QUERY = gql`
  query ThreadConversationTrace($runId: ID!, $fullThread: Boolean) {
    taskRunTrace(runId: $runId, fullThread: $fullThread) {
      turn
      source
      truncated
      messages {
        role
        content
        createdAt
        step
      }
      tools {
        name
        detail
        result
        resultTruncated
        redacted
        createdAt
        step
      }
    }
  }
`

const cleanUserPrompt = (raw) => {
  const text = String(raw || '').trim()
  if (!text) return ''
  if (text.startsWith('## 本轮续聊请求')) {
    return text
      .replace(/^##\s*本轮续聊请求\s*/m, '')
      .split(/\n##\s*(?:边界|结束要求)/)[0]
      .trim()
  }
  if (text.startsWith('My request:')) {
    const roundMatch = text.match(
      /##\s*本轮请求\s*\n([\s\S]*?)(?:\n##\s*(?:验收标准|边界|结束要求)|$)/
    )
    if (roundMatch?.[1]?.trim()) return roundMatch[1].trim()
    const briefMatch = text.match(
      /##\s*任务需求\s*\n([\s\S]*?)(?:\n##\s*(?:验收标准|历史结果|边界|结束要求|本轮修改要求)|$)/
    )
    if (briefMatch?.[1]?.trim()) return briefMatch[1].trim()
    const first = text
      .split('\n')[0]
      .replace(/^My request:\s*/i, '')
      .trim()
    if (first) return first
  }
  return text
}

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
  fullThread = true,
  onSendFollowUp,
  followUpPlaceholder = '继续追问或补充指令…（Enter 发送，Shift+Enter 换行）',
  followUpDisabledReason = '',
  resumeCommand = '',
  onOpenLog,
  onOpenArtifacts,
  emptyHint = '暂时还没有读到会话消息。',
}) => {
  const [expandedGroups, setExpandedGroups] = useState({})
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [copiedResume, setCopiedResume] = useState(false)
  const inputRef = useRef(null)

  const { data, loading, error } = useQuery(THREAD_TRACE_QUERY, {
    variables: { runId, fullThread },
    skip: !runId,
    fetchPolicy: 'cache-and-network',
    pollInterval: isRunning ? 3000 : 0,
  })

  const trace = data?.taskRunTrace
  const timeline = useMemo(
    () => buildTimeline(trace?.messages || [], trace?.tools || []),
    [trace?.messages, trace?.tools]
  )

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

  const handleSend = async () => {
    const content = draft.trim()
    if (!content || sending || isRunning || !onSendFollowUp) return
    setSending(true)
    setSendError('')
    try {
      await onSendFollowUp(content)
      setDraft('')
      if (inputRef.current) inputRef.current.style.height = 'auto'
    } catch (err) {
      setSendError(err instanceof Error ? err.message : '发送失败')
    } finally {
      setSending(false)
    }
  }

  const lastItemIndex = timeline.length - 1
  const toolLabel = formatToolLabel(platform, true)

  return (
    <div className="thread-conv">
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
          </span>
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

      <div className="thread-conv-list">
        {loading && !timeline.length && (
          <p className="thread-conv-empty">正在读取会话对话…</p>
        )}
        {error && !timeline.length && (
          <p className="thread-conv-empty">会话读取失败：{error.message}</p>
        )}
        {!loading && !error && !timeline.length && (
          <p className="thread-conv-empty">
            {isRunning
              ? `${toolLabel} 正在启动，稍后将自动显示对话与步骤…`
              : emptyHint}
          </p>
        )}

        {timeline.map((item, idx) => {
          if (item.kind === 'tool-group') {
            const isExpanded = Boolean(expandedGroups[item.key])
            const isLiveGroup = isRunning && idx === lastItemIndex
            const latestTool = item.tools[item.tools.length - 1]
            const uniqueNames = [
              ...new Set(item.tools.map((t) => t.name).filter(Boolean)),
            ].slice(0, 3)
            return (
              <div className="thread-conv-tool-group" key={item.key}>
                <button
                  type="button"
                  className="thread-conv-tool-toggle"
                  onClick={() =>
                    setExpandedGroups((prev) => ({
                      ...prev,
                      [item.key]: !prev[item.key],
                    }))
                  }
                >
                  {isLiveGroup ? (
                    <span
                      className="scenario-status-dot is-running"
                      aria-hidden="true"
                    />
                  ) : (
                    <Wrench size={12} aria-hidden="true" />
                  )}
                  <span className="thread-conv-tool-summary">
                    {isLiveGroup && latestTool
                      ? `正在执行 · ${latestTool.name}${latestTool.detail ? ` (${latestTool.detail})` : ''}`
                      : `已执行 ${item.tools.length} 步工具调用 · ${uniqueNames.join(' / ')}`}
                  </span>
                  <ChevronDown
                    size={13}
                    aria-hidden="true"
                    style={{
                      transform: isExpanded ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.14s ease',
                    }}
                  />
                </button>
                {isExpanded && (
                  <div className="thread-conv-tool-items">
                    {item.tools.map((tool, toolIdx) => (
                      <div
                        className="thread-conv-tool-item"
                        key={`${tool.createdAt}-${toolIdx}`}
                      >
                        <div className="thread-conv-tool-head">
                          <strong>{tool.name}</strong>
                          {tool.redacted && (
                            <span className="thread-conv-redacted">
                              已隐藏敏感内容
                            </span>
                          )}
                          <time>{formatClock(tool.createdAt)}</time>
                        </div>
                        {tool.detail && <code>{tool.detail}</code>}
                        {tool.result && (
                          <div className="thread-conv-tool-result">
                            ↳ {tool.result}
                            {tool.resultTruncated ? '…' : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          }

          const msg = item.data
          if (msg.role === 'user') {
            const promptText = cleanUserPrompt(msg.content)
            if (!promptText) return null
            return (
              <div className="scenario-message is-user" key={item.key}>
                <div className="scenario-user-wrap">
                  <div className="scenario-message-bubble">
                    <div className="scenario-message-text">{promptText}</div>
                  </div>
                </div>
              </div>
            )
          }

          const parsed = extractRoutingAndArtifacts(msg.content)
          const copied = copiedId === item.key
          return (
            <article className="scenario-turn" key={item.key}>
              <div className="scenario-turn-body">
                <MarkdownDocument
                  content={parsed.cleaned || msg.content}
                  toggle={false}
                />
              </div>
              {parsed.artifacts.length > 0 && (
                <div className="scenario-turn-artifacts">
                  {parsed.artifacts.map((art) => (
                    <button
                      key={art.path}
                      type="button"
                      className="scenario-artifact-chip"
                      title={art.path}
                      onClick={() => onOpenArtifacts?.()}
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
              <div className="scenario-turn-actions">
                <button
                  type="button"
                  className="scenario-turn-action-btn"
                  onClick={() =>
                    handleCopy(item.key, parsed.cleaned || msg.content)
                  }
                >
                  {copied ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                  <span>{copied ? '已复制' : '复制'}</span>
                </button>
                <span className="thread-conv-time">
                  {formatClock(msg.createdAt)}
                </span>
              </div>
            </article>
          )
        })}

        {trace?.truncated && (
          <p className="thread-conv-empty">
            对话较长，仅展示前部内容；完整记录可在本地 {toolLabel} 客户端查看。
          </p>
        )}
      </div>

      {onSendFollowUp && (
        <div className="thread-conv-composer">
          {sendError && <div className="thread-conv-error">{sendError}</div>}
          <div className="thread-conv-composer-row">
            <textarea
              ref={inputRef}
              rows={1}
              aria-label="继续追问"
              className="thread-conv-input"
              disabled={isRunning || sending}
              value={draft}
              placeholder={
                isRunning ? '执行中，完成后可继续追问…' : followUpPlaceholder
              }
              onChange={(event) => {
                setDraft(event.target.value)
                event.target.style.height = 'auto'
                event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void handleSend()
                }
              }}
            />
            <button
              type="button"
              className="thread-conv-send"
              aria-label="发送追问"
              disabled={isRunning || sending || !draft.trim()}
              onClick={() => void handleSend()}
            >
              <ArrowUp size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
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
