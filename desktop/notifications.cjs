'use strict'

const ACTIVE_STATUSES = new Set(['QUEUED', 'RUNNING', 'WAITING_CONFIRMATION'])
const MAX_NOTIFIED_KEYS = 500
const MAX_SUMMARY_LENGTH = 72

const formatDockBadge = (count) => {
  const num = Number(count)
  if (!Number.isFinite(num) || num <= 0) return ''
  const rounded = Math.floor(num)
  if (rounded <= 0) return ''
  return rounded > 99 ? '99+' : String(rounded)
}

const compactSummary = (summary) => {
  const normalized = String(summary || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!normalized) return ''
  return normalized.length > MAX_SUMMARY_LENGTH
    ? `${normalized.slice(0, MAX_SUMMARY_LENGTH - 1)}…`
    : normalized
}

const targetForRun = (run) => {
  if (
    typeof run.externalReference === 'string' &&
    run.externalReference.startsWith('runbook:')
  ) {
    return {
      view: 'runbooks',
      runbookId: run.externalReference.slice('runbook:'.length),
    }
  }
  if (run.taskId) {
    return { view: 'tasks', taskId: run.taskId, section: 'runs' }
  }
  return { view: 'runs' }
}

const createRunNotifier = ({ maxPerBatch = 3 } = {}) => {
  let initialized = false
  const seenStatusById = new Map()
  const notifiedKeys = new Set()

  const rememberKey = (key) => {
    notifiedKeys.add(key)
    while (notifiedKeys.size > MAX_NOTIFIED_KEYS) {
      const oldest = notifiedKeys.values().next().value
      notifiedKeys.delete(oldest)
    }
  }

  const diff = (runs) => {
    if (!Array.isArray(runs)) return []
    if (!initialized) {
      for (const run of runs) {
        if (run && run.id && run.status) seenStatusById.set(run.id, run.status)
      }
      initialized = true
      return []
    }

    const alerts = []
    for (const run of runs) {
      if (!run || !run.id || !run.status) continue
      const prev = seenStatusById.get(run.id)
      seenStatusById.set(run.id, run.status)
      const notifyKey = `${run.id}:${run.status}`
      if (notifiedKeys.has(notifyKey)) continue

      let item = null
      if (
        run.status === 'WAITING_CONFIRMATION' &&
        prev !== 'WAITING_CONFIRMATION'
      ) {
        item = {
          kind: 'waiting',
          title: '需要你确认',
          body: run.title || '有任务正在等待确认',
          target: targetForRun(run),
        }
      } else if (run.status === 'FAILED' && prev !== 'FAILED') {
        const titleText = run.title || '有任务执行失败，请查看详情'
        const summaryText = compactSummary(run.summary)
        item = {
          kind: 'failed',
          title: '任务执行失败',
          body: summaryText ? `${titleText} · ${summaryText}` : titleText,
          target: targetForRun(run),
        }
      } else if (
        run.status === 'COMPLETED' &&
        prev &&
        ACTIVE_STATUSES.has(prev)
      ) {
        item = {
          kind: 'completed',
          title: '任务已完成',
          body: run.title || '有任务已完成执行',
          target: targetForRun(run),
        }
      }

      if (item) {
        rememberKey(notifyKey)
        alerts.push(item)
      }
    }

    if (alerts.length > maxPerBatch) {
      const keep = Math.max(1, maxPerBatch - 1)
      const visible = alerts.slice(0, keep)
      const restCount = alerts.length - keep
      visible.push({
        kind: 'summary',
        title: '有多条任务状态更新',
        body: `另有 ${restCount} 条任务已完成或待处理，点击查看`,
        target: { view: 'actions' },
      })
      return visible
    }

    return alerts
  }

  const reset = () => {
    initialized = false
    seenStatusById.clear()
    notifiedKeys.clear()
  }

  return { diff, reset }
}

module.exports = {
  ACTIVE_STATUSES,
  createRunNotifier,
  formatDockBadge,
  targetForRun,
}
