export const SEEN_REPLIES_STORAGE_KEY = 'flock.scenario.seenReplies.v1'

const toTimestamp = (value) => {
  if (!value) return 0
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(ms) ? ms : 0
}

export const loadSeenReplies = () => {
  if (typeof window === 'undefined' || !window.localStorage) return {}
  try {
    const raw = window.localStorage.getItem(SEEN_REPLIES_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    const result = {}
    for (const [key, value] of Object.entries(parsed)) {
      const ms = Number(value)
      if (key && Number.isFinite(ms)) result[key] = ms
    }
    return result
  } catch {
    return {}
  }
}

export const saveSeenReplies = (seen = {}) => {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const entries = Object.entries(seen || {})
      .filter(([key, value]) => key && Number.isFinite(Number(value)))
      .slice(-400)
    window.localStorage.setItem(
      SEEN_REPLIES_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    )
  } catch {
    // 忽略存储配额或隐私模式导致的失败
  }
}

/**
 * 汇总所有可能产生回复的线程：场景、独立线程、项目线程。
 * 只关心 threadKey 与最近一次完成回复的时间。
 */
export const collectReplyThreads = ({
  scenarios = [],
  standaloneThreads = [],
  projectThreads = [],
} = {}) => {
  const items = []
  for (const scenario of scenarios || []) {
    if (!scenario?.key) continue
    items.push({
      threadKey: `scenario:${scenario.key}`,
      lastReplyAt: toTimestamp(scenario.lastReplyAt),
    })
  }
  for (const thread of standaloneThreads || []) {
    if (!thread?.threadKey) continue
    items.push({
      threadKey: thread.threadKey,
      lastReplyAt: toTimestamp(thread.lastReplyAt),
    })
  }
  for (const project of projectThreads || []) {
    for (const thread of project?.threads || []) {
      if (!thread?.threadKey) continue
      items.push({
        threadKey: thread.threadKey,
        lastReplyAt: toTimestamp(thread.lastReplyAt),
      })
    }
  }
  return items
}

/**
 * 首次见到某个线程时登记基线：已有回复视为已读，尚无回复记为 0，
 * 这样后续完成的新回复才会触发未读闪标。
 */
export const reconcileSeenReplies = (seen = {}, items = []) => {
  let changed = false
  const next = { ...(seen || {}) }
  for (const item of items) {
    if (!item?.threadKey) continue
    if (Object.prototype.hasOwnProperty.call(next, item.threadKey)) continue
    next[item.threadKey] = item.lastReplyAt || 0
    changed = true
  }
  return { seen: next, changed }
}

export const markThreadReplySeen = (seen = {}, threadKey, lastReplyAt) => {
  if (!threadKey) return { seen, changed: false }
  const ts = toTimestamp(lastReplyAt)
  const current = Number(seen?.[threadKey] || 0)
  if (ts <= current) return { seen, changed: false }
  return { seen: { ...(seen || {}), [threadKey]: ts }, changed: true }
}

export const computeUnreadThreadKeys = (items = [], seen = {}, activeThreadKey) => {
  const unread = new Set()
  for (const item of items) {
    if (!item?.threadKey || !item.lastReplyAt) continue
    if (item.threadKey === activeThreadKey) continue
    const seenAt = Number(seen?.[item.threadKey] || 0)
    if (item.lastReplyAt > seenAt) unread.add(item.threadKey)
  }
  return unread
}
