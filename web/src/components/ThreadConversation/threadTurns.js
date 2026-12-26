import {
  extractRoutingAndArtifacts,
  parseUserPrompt,
} from 'src/components/ScenarioWorkspace/scenarioMessageFormat'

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

export const formatDurationShort = (seconds) => {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return ''
  const rounded = Math.round(seconds)
  if (rounded < 60) return `${rounded}s`
  const mins = Math.floor(rounded / 60)
  const secs = rounded % 60
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`
}

const isShortNarration = (cleanedText) => {
  const text = String(cleanedText || '').trim()
  if (!text || text.length >= 260) return false
  if (/^#{1,6}\s/m.test(text)) return false
  if (text.includes('```')) return false
  return true
}

const itemTimestamp = (item) => {
  if (!item) return null
  if (item.kind === 'message') {
    const ts = new Date(item.data?.createdAt).getTime()
    return Number.isFinite(ts) && ts > 0 ? ts : null
  }
  if (item.kind === 'tool-group') {
    let minTs = Infinity
    for (const tool of item.tools || []) {
      const ts = new Date(tool.createdAt).getTime()
      if (Number.isFinite(ts) && ts > 0 && ts < minTs) minTs = ts
    }
    return Number.isFinite(minTs) ? minTs : null
  }
  return null
}

const itemEndTimestamp = (item) => {
  if (!item) return null
  if (item.kind === 'message') {
    const ts = new Date(item.data?.createdAt).getTime()
    return Number.isFinite(ts) && ts > 0 ? ts : null
  }
  if (item.kind === 'tool-group') {
    let maxTs = -Infinity
    for (const tool of item.tools || []) {
      const ts = new Date(tool.createdAt).getTime()
      if (Number.isFinite(ts) && ts > 0 && ts > maxTs) maxTs = ts
    }
    return Number.isFinite(maxTs) ? maxTs : null
  }
  return null
}

const truncatePreview = (value, max = 56) => {
  const single = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!single) return '无标题轮次'
  if (single.length <= max) return single
  return `${single.slice(0, max - 1)}…`
}

/**
 * 将扁平 timeline 切分为 Codex/AGY 风格的结构化轮次（Turn）列表。
 */
export const groupTimelineIntoTurns = (timeline = [], options = {}) => {
  const { isRunning = false } = options
  if (!Array.isArray(timeline) || timeline.length === 0) return []

  const buckets = []
  let current = null

  for (const item of timeline) {
    if (item.kind === 'message' && item.data?.role === 'user') {
      current = { userItem: item, items: [] }
      buckets.push(current)
    } else {
      if (!current) {
        current = { userItem: null, items: [] }
        buckets.push(current)
      }
      current.items.push(item)
    }
  }

  return buckets.map((bucket, idx) => {
    const isLive = isRunning && idx === buckets.length - 1
    const items = bucket.items

    let lastToolIdx = -1
    for (let i = items.length - 1; i >= 0; i -= 1) {
      if (items[i].kind === 'tool-group') {
        lastToolIdx = i
        break
      }
    }

    const processItems = []
    const finalItems = []
    const allTools = []

    items.forEach((item, itemIdx) => {
      if (item.kind === 'tool-group') {
        processItems.push(item)
        allTools.push(...(item.tools || []))
        return
      }

      const parsed = extractRoutingAndArtifacts(item.data?.content)
      const isRoutingOnly =
        !parsed.cleaned &&
        Boolean(parsed.routingMeta) &&
        parsed.artifacts.length === 0
      const isLastItem = itemIdx === items.length - 1

      if (isRoutingOnly) {
        processItems.push(item)
        return
      }
      if (itemIdx < lastToolIdx) {
        processItems.push(item)
        return
      }
      if (isLive && isLastItem && isShortNarration(parsed.cleaned)) {
        processItems.push(item)
        return
      }
      finalItems.push(item)
    })

    // Compute duration from earliest to latest timestamp across the turn
    let minTs = Infinity
    let maxTs = -Infinity
    const allTurnItems = bucket.userItem ? [bucket.userItem, ...items] : items
    for (const entry of allTurnItems) {
      const start = itemTimestamp(entry)
      const end = itemEndTimestamp(entry)
      if (start != null && start < minTs) minTs = start
      if (end != null && end > maxTs) maxTs = end
    }
    const durationSec =
      Number.isFinite(minTs) && Number.isFinite(maxTs) && maxTs > minTs
        ? Math.floor((maxTs - minTs) / 1000)
        : null

    const userPrompt = bucket.userItem
      ? parseUserPrompt(bucket.userItem.data?.content)
      : null
    const userPreview = truncatePreview(
      userPrompt?.text || userPrompt?.files?.[0]?.label || `第 ${idx + 1} 轮`,
      56
    )

    const searchParts = []
    if (userPrompt?.text) searchParts.push(userPrompt.text)
    if (userPrompt?.files?.length) {
      searchParts.push(...userPrompt.files.map((f) => f.label))
    }
    for (const item of items) {
      if (item.kind === 'message') {
        searchParts.push(String(item.data?.content || ''))
      } else if (item.kind === 'tool-group') {
        for (const tool of item.tools || []) {
          if (tool.name) searchParts.push(tool.name)
          if (tool.detail) searchParts.push(tool.detail)
        }
      }
    }

    return {
      id: `turn-${idx}`,
      index: idx + 1,
      userItem: bucket.userItem,
      processItems,
      finalItems,
      toolCount: allTools.length,
      allTools,
      durationSec,
      startedAt: Number.isFinite(minTs)
        ? new Date(minTs).toISOString()
        : bucket.userItem?.data?.createdAt || null,
      isLive,
      userPreview,
      searchText: searchParts.join('\n').toLowerCase(),
    }
  })
}
