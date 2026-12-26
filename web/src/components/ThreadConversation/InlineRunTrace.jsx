import { useState } from 'react'

import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  ListChecks,
  Pencil,
  Search,
  Terminal,
  Wrench,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import {
  classifyToolCall,
  summarizeToolGroup,
} from 'src/components/ScenarioWorkspace/scenarioMessageFormat'

import { THREAD_TRACE_QUERY } from './threadTurns'

const CATEGORY_ICON = {
  read: FileText,
  search: Search,
  edit: Pencil,
  command: Terminal,
  plan: ListChecks,
  browser: Globe,
  other: Wrench,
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

/**
 * 场景工作台内联执行轨迹：
 * - 运行中自动实时拉取与轮询，展示当前正在执行的步骤；
 * - 历史记录默认按需展开时才发起查询，避免并发请求拖慢页面。
 */
const InlineRunTrace = ({ runId, isRunning = false, onOpenDetail }) => {
  const [expanded, setExpanded] = useState(false)
  const [requested, setRequested] = useState(false)
  const [expandedSteps, setExpandedSteps] = useState({})
  const [copiedKey, setCopiedKey] = useState(null)

  const shouldQuery = Boolean(runId && (isRunning || requested))
  const { data, loading } = useQuery(THREAD_TRACE_QUERY, {
    variables: { runId, fullThread: false },
    skip: !shouldQuery,
    fetchPolicy: isRunning ? 'cache-and-network' : 'cache-first',
    pollInterval: isRunning ? 3000 : 0,
  })

  if (!runId) return null

  const tools = data?.taskRunTrace?.tools || []
  const hasLoaded = Boolean(data?.taskRunTrace)

  // 运行中但尚未读取到工具步时由外层状态提示承担
  if (isRunning && tools.length === 0) return null
  // 历史记录拉取后确认没有工具步时隐藏
  if (!isRunning && requested && hasLoaded && !loading && tools.length === 0) {
    return null
  }

  const latestTool = tools[tools.length - 1]
  const latestInfo = latestTool ? classifyToolCall(latestTool) : null
  const summaryText = summarizeToolGroup(tools)

  const handleToggle = () => {
    if (!requested) setRequested(true)
    setExpanded((prev) => !prev)
  }

  const handleCopy = (key, text) => {
    if (!text) return
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopiedKey(key)
    setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current))
    }, 1500)
  }

  return (
    <div className={`inline-run-trace${isRunning ? ' is-live' : ''}`}>
      <button
        type="button"
        className="inline-run-trace-toggle"
        aria-expanded={expanded}
        onClick={handleToggle}
      >
        {isRunning ? (
          <span className="scenario-status-dot is-running" aria-hidden="true" />
        ) : (
          <Wrench size={12} aria-hidden="true" />
        )}
        <span className="inline-run-trace-label">
          {isRunning && latestInfo
            ? `正在${latestInfo.verb}${latestInfo.target ? ` · ${latestInfo.target}` : ''}`
            : tools.length > 0
              ? `已执行 ${tools.length} 步 · ${summaryText}`
              : loading
                ? '正在读取执行步骤…'
                : '查看执行步骤'}
        </span>
        {tools.length > 0 && (
          <span className="thread-conv-tool-count">{tools.length} 步</span>
        )}
        <ChevronDown
          size={12}
          aria-hidden="true"
          style={{
            transform: expanded ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.14s ease',
            flexShrink: 0,
          }}
        />
      </button>

      {expanded && (
        <div className="inline-run-trace-body">
          {loading && tools.length === 0 ? (
            <div className="inline-run-trace-empty">正在读取执行轨迹…</div>
          ) : tools.length === 0 ? (
            <div className="inline-run-trace-empty">
              未读到本轮工具调用记录。
            </div>
          ) : (
            <div className="thread-conv-timeline">
              {tools.map((tool, idx) => {
                const info = classifyToolCall(tool)
                const StepIcon = CATEGORY_ICON[info.category] || Wrench
                const stepKey = `${runId}-step-${idx}`
                const hasOutput = Boolean(tool.detail || tool.result)
                const stepOpen = Boolean(expandedSteps[stepKey])
                const copied = copiedKey === stepKey
                const copyPayload = [tool.detail, tool.result]
                  .filter(Boolean)
                  .join('\n\n')

                return (
                  <div
                    key={`${tool.createdAt}-${idx}`}
                    className={`thread-conv-step${stepOpen ? ' is-expanded' : ''}`}
                  >
                    <span className="thread-conv-step-dot" aria-hidden="true" />
                    {hasOutput ? (
                      <button
                        type="button"
                        className="thread-conv-step-row"
                        aria-expanded={stepOpen}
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
                        <span className="thread-conv-step-verb">
                          {info.verb}
                        </span>
                        {info.target && (
                          <span
                            className="thread-conv-step-target"
                            title={tool.detail}
                          >
                            {info.target}
                          </span>
                        )}
                        <time>{formatClock(tool.createdAt)}</time>
                        <ChevronDown
                          size={12}
                          aria-hidden="true"
                          className="thread-conv-step-chevron"
                          style={{
                            transform: stepOpen ? 'rotate(180deg)' : 'none',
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
                        <span className="thread-conv-step-verb">
                          {info.verb}
                        </span>
                        <time>{formatClock(tool.createdAt)}</time>
                      </div>
                    )}
                    {hasOutput && stepOpen && (
                      <div className="thread-conv-step-output">
                        <div className="thread-conv-step-output-bar">
                          <span>{tool.name || info.verb}</span>
                          {copyPayload && (
                            <button
                              type="button"
                              className="thread-conv-step-copy"
                              aria-label={copied ? '已复制步骤内容' : '复制'}
                              onClick={() => handleCopy(stepKey, copyPayload)}
                            >
                              {copied ? (
                                <Check size={11} aria-hidden="true" />
                              ) : (
                                <Copy size={11} aria-hidden="true" />
                              )}
                              <span>{copied ? '已复制' : '复制'}</span>
                            </button>
                          )}
                        </div>
                        {tool.detail && (
                          <code className="thread-conv-step-detail">
                            {tool.detail}
                          </code>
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
          )}
          {onOpenDetail && (
            <button
              type="button"
              className="inline-run-trace-detail-link"
              onClick={onOpenDetail}
            >
              <ExternalLink size={11} aria-hidden="true" />
              <span>打开完整线程</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default InlineRunTrace
