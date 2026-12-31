const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const PRIORITY_RANK = { P0: 0, P1: 1, P2: 2, P3: 3, high: 0, medium: 1, low: 2 }

export const getTimeGreeting = (now = new Date()) => {
  const hour = now.getHours()
  if (hour >= 5 && hour < 11) return '早上好'
  if (hour >= 11 && hour < 14) return '中午好'
  if (hour >= 14 && hour < 18) return '下午好'
  return '晚上好'
}

export const getTodayRange = (now = new Date()) => {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  const year = start.getFullYear()
  const month = start.getMonth() + 1
  const day = start.getDate()
  const weekday = WEEKDAY_LABELS[start.getDay()] || ''
  return {
    from: start.toISOString(),
    to: end.toISOString(),
    startMs: start.getTime(),
    endMs: end.getTime(),
    dateLabel: `${year}年${month}月${day}日 ${weekday}`,
  }
}

const isSameOrBeforeEndOfDay = (iso, endMs) => {
  if (!iso) return false
  const ms = Date.parse(iso)
  return Number.isFinite(ms) && ms <= endMs
}

const isWithinDay = (iso, startMs, endMs) => {
  if (!iso) return false
  const ms = Date.parse(iso)
  return Number.isFinite(ms) && ms >= startMs && ms <= endMs
}

export const selectTodayTodos = (todos = [], now = new Date(), limit = 8) => {
  const { startMs, endMs } = getTodayRange(now)
  const openItems = []
  let doneTodayCount = 0

  for (const todo of todos) {
    if (!todo) continue
    if (todo.status === 'DONE') {
      if (
        isWithinDay(todo.dueAt, startMs, endMs) ||
        isWithinDay(todo.scheduledStartAt, startMs, endMs) ||
        isWithinDay(todo.updatedAt, startMs, endMs)
      ) {
        doneTodayCount += 1
      }
      continue
    }
    const dueMs = todo.dueAt ? Date.parse(todo.dueAt) : NaN
    const schedMs = todo.scheduledStartAt
      ? Date.parse(todo.scheduledStartAt)
      : NaN
    const isOverdue =
      (Number.isFinite(dueMs) && dueMs < startMs) ||
      (Number.isFinite(schedMs) && schedMs < startMs)
    const isDueToday =
      isSameOrBeforeEndOfDay(todo.dueAt, endMs) ||
      isSameOrBeforeEndOfDay(todo.scheduledStartAt, endMs)
    openItems.push({
      ...todo,
      isOverdue,
      isDueToday,
    })
  }

  openItems.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1
    if (a.isDueToday !== b.isDueToday) return a.isDueToday ? -1 : 1
    const pa = PRIORITY_RANK[a.priority] ?? 2
    const pb = PRIORITY_RANK[b.priority] ?? 2
    if (pa !== pb) return pa - pb
    return String(a.dueAt || a.scheduledStartAt || '').localeCompare(
      String(b.dueAt || b.scheduledStartAt || '')
    )
  })

  return {
    openCount: openItems.length,
    doneTodayCount,
    items: openItems.slice(0, limit),
  }
}

export const selectRecentAutomations = (automations = [], limit = 6) => {
  const candidates = (automations || []).filter(
    (item) => item && (item.lastRunAt || item.enabled)
  )
  candidates.sort((a, b) => {
    const aMs = a.lastRunAt ? Date.parse(a.lastRunAt) : 0
    const bMs = b.lastRunAt ? Date.parse(b.lastRunAt) : 0
    if (bMs !== aMs) return bMs - aMs
    return String(a.name || '').localeCompare(String(b.name || ''))
  })
  return candidates.slice(0, limit)
}

export const selectAttentionItems = (actionCenterModel, limit = 6) => {
  const raw = Array.isArray(actionCenterModel?.items)
    ? actionCenterModel.items
    : []
  return raw.slice(0, limit)
}
