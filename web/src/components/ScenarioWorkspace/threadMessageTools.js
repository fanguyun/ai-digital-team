export const PINNED_MESSAGES_STORAGE_KEY = 'pdt.pinnedMessages.v1'
export const MAX_PINNED_THREADS = 60
export const MAX_PINS_PER_THREAD = 20

const readPinMap = () => {
  if (typeof window === 'undefined' || !window.localStorage) return {}
  try {
    const raw = window.localStorage.getItem(PINNED_MESSAGES_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

const writePinMap = (map) => {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const entries = Object.entries(map)
      .filter(([, list]) => Array.isArray(list) && list.length > 0)
      .slice(-MAX_PINNED_THREADS)
    if (entries.length === 0) {
      window.localStorage.removeItem(PINNED_MESSAGES_STORAGE_KEY)
      return
    }
    window.localStorage.setItem(
      PINNED_MESSAGES_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    )
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

export const findPrecedingUserPrompt = (messages = [], assistantIndex = -1) => {
  if (!Array.isArray(messages) || assistantIndex <= 0) return ''
  for (let i = assistantIndex - 1; i >= 0; i -= 1) {
    const msg = messages[i]
    if (msg?.role === 'user' && typeof msg.content === 'string') {
      const trimmed = msg.content.trim()
      if (trimmed) return trimmed
    }
  }
  return ''
}

export const filterThreadMessageIds = (messages = [], query = '') => {
  const q = String(query || '')
    .trim()
    .toLowerCase()
  if (!q) return null
  const matched = new Set()
  for (const msg of messages) {
    if (!msg?.id) continue
    const hay = [
      msg.content,
      msg.actionLabel,
      msg.task?.title,
      msg.task?.resultSummary,
      msg.task?.summary,
    ]
      .filter(Boolean)
      .join('\n')
      .toLowerCase()
    if (hay.includes(q)) matched.add(msg.id)
  }
  return matched
}

export const loadPinnedMessages = (threadKey) => {
  if (!threadKey) return []
  const map = readPinMap()
  return Array.isArray(map[threadKey]) ? map[threadKey] : []
}

export const togglePinnedMessage = (threadKey, item) => {
  if (!threadKey || !item?.id) return []
  const map = readPinMap()
  const existing = Array.isArray(map[threadKey]) ? map[threadKey] : []
  const found = existing.some((entry) => entry.id === item.id)
  const next = found
    ? existing.filter((entry) => entry.id !== item.id)
    : [
        {
          id: item.id,
          preview: String(item.preview || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80),
          createdAt: item.createdAt || new Date().toISOString(),
        },
        ...existing,
      ].slice(0, MAX_PINS_PER_THREAD)
  if (next.length > 0) map[threadKey] = next
  else delete map[threadKey]
  writePinMap(map)
  return next
}

export const clearPinnedMessages = (threadKey) => {
  if (!threadKey) return
  const map = readPinMap()
  if (!(threadKey in map)) return
  delete map[threadKey]
  writePinMap(map)
}
