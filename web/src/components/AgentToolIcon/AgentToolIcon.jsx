import { Cpu } from 'lucide-react'

import { useTheme } from 'src/theme'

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

const OFFICIAL_ICON_SRC = {
  codex: {
    light: '/agent-icons/codex-light.png',
    dark: '/agent-icons/codex-dark.png',
  },
  'deepseek-harness': '/agent-icons/deepseek-harness.png',
  antigravity: '/agent-icons/antigravity.png',
}

const AgentToolIcon = ({ tool, size = 14, className = '', style }) => {
  const { theme } = useTheme()
  const iconEntry = OFFICIAL_ICON_SRC[tool]

  if (iconEntry) {
    const src =
      typeof iconEntry === 'string'
        ? iconEntry
        : theme === 'dark'
          ? iconEntry.dark
          : iconEntry.light

    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        draggable={false}
        aria-hidden="true"
        className={`agent-tool-icon is-official ${className}`.trim()}
        style={{
          width: size,
          height: size,
          flexShrink: 0,
          display: 'inline-block',
          objectFit: 'cover',
          borderRadius: '22%',
          ...style,
        }}
      />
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
