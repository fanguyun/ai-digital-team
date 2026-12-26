import { Cpu } from 'lucide-react'

const TOOL_LABELS = {
  codex: 'Codex',
  'deepseek-harness': 'DeepSeek Harness',
  antigravity: 'Antigravity',
}

const TOOL_SHORT_LABELS = {
  codex: 'Codex',
  'deepseek-harness': 'DSH',
  antigravity: 'AGY',
}

export const formatToolLabel = (tool, short = false) => {
  if (!tool) return '未知引擎'
  return (short ? TOOL_SHORT_LABELS[tool] : TOOL_LABELS[tool]) || tool
}

export const buildResumeCommand = (tool, externalReference) => {
  if (!externalReference || typeof externalReference !== 'string') return null
  const parts = externalReference.split(':')
  const sessionId =
    parts.length >= 2 ? parts[1]?.trim() : externalReference.trim()
  if (!sessionId) return null
  if (tool === 'codex')
    return { sessionId, command: `codex resume ${sessionId}` }
  if (tool === 'deepseek-harness') {
    return { sessionId, command: `dsh tui --resume ${sessionId}` }
  }
  if (tool === 'antigravity') {
    return { sessionId, command: `agy --resume ${sessionId}` }
  }
  return { sessionId, command: null }
}

const AgentToolIcon = ({ tool, size = 14, className = '', style }) => {
  const sharedProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    className: `agent-tool-icon ${className}`.trim(),
    style: { flexShrink: 0, display: 'inline-block', ...style },
  }

  if (tool === 'codex') {
    // OpenAI / Codex-inspired clean geometric hex knot
    return (
      <svg {...sharedProps}>
        <path d="M12 3.2c2.1 0 3.9 1.2 4.7 3 .2.4.6.7 1 .8 2 .5 3.4 2.4 3.1 4.6-.2 1.4-1 2.7-2.2 3.5-.4.2-.6.7-.5 1.1.3 2.1-.8 4.2-2.8 5-1.4.6-3 .5-4.3-.2-.4-.2-.9-.2-1.3 0-1.9 1-4.3.7-5.7-.9-1-1.1-1.4-2.6-1.2-4.1.1-.4-.1-.9-.5-1.1C1 13.7.4 11.4 1.3 9.5c.7-1.4 2-2.4 3.5-2.6.5-.1.9-.3 1.1-.7 1-1.9 3-3 5.1-3Z" />
        <path d="M9 10.2 12 8.5l3 1.7v3.6L12 15.5 9 13.8z" />
      </svg>
    )
  }

  if (tool === 'deepseek-harness') {
    // DeepSeek-inspired minimalist wave / whale tail node mark
    return (
      <svg {...sharedProps}>
        <path d="M3.5 14.5c2.2-5 6.4-8.2 11.2-8.2 2.2 0 4 .7 5.3 1.8-.8 1.5-1.7 2.8-2.9 3.6 1.2.9 2.2 2.2 3 3.8-1.8 1.4-4 2.2-6.5 2.2-4.2 0-7.7-1.2-10.1-3.2Z" />
        <circle cx="11.5" cy="11.8" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    )
  }

  if (tool === 'antigravity') {
    // Antigravity-inspired orbital delta lift mark
    return (
      <svg {...sharedProps}>
        <path d="M12 3.5 20 19.5c-2.6-1.8-5.3-2.7-8-2.7s-5.4.9-8 2.7L12 3.5Z" />
        <path d="M8.8 13.2c1.1-.5 2.1-.7 3.2-.7s2.1.2 3.2.7" />
      </svg>
    )
  }

  return (
    <Cpu
      size={size}
      aria-hidden="true"
      className={`agent-tool-icon ${className}`.trim()}
      style={{ flexShrink: 0, ...style }}
    />
  )
}

export default AgentToolIcon
