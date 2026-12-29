const pad2 = (n) =>
  String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0')

export const localDayKey = (value) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

const clockLabel = (schedule) => {
  if (schedule?.kind === 'INTERVAL_HOURS') {
    return `每 ${Math.max(1, Number(schedule.intervalHours) || 1)} 小时`
  }
  if (typeof schedule?.hour === 'number') {
    return `${pad2(schedule.hour)}:${pad2(schedule.minute ?? 0)}`
  }
  return schedule?.summary || '定时'
}

const sortWeight = (schedule) => {
  if (schedule?.kind === 'INTERVAL_HOURS')
    return 24 * 60 + (Number(schedule.intervalHours) || 1)
  if (typeof schedule?.hour === 'number')
    return schedule.hour * 60 + (schedule.minute ?? 0)
  return 24 * 60 + 99
}

/**
 * 将启用的自动化任务投影到指定日期区间 `[fromIso, toIso]` 中。
 * 返回 `{ byDay: Map<dayKey, occurrence[]>, items: occurrence[] }`。
 */
export const expandAutomationsForRange = (automations, fromIso, toIso) => {
  const byDay = new Map()
  const items = []
  if (!Array.isArray(automations) || !automations.length) {
    return { byDay, items }
  }

  const fromDate = new Date(fromIso)
  const toDate = new Date(toIso)
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return { byDay, items }
  }

  const start = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  )
  const end = new Date(
    toDate.getFullYear(),
    toDate.getMonth(),
    toDate.getDate()
  )

  const active = automations.filter(
    (item) =>
      item && item.enabled === true && item.status !== 'PAUSED' && item.schedule
  )

  for (
    const cursor = new Date(start);
    cursor <= end;
    cursor.setDate(cursor.getDate() + 1)
  ) {
    const key = localDayKey(cursor)
    const dow = cursor.getDay()
    const bucket = []

    for (const item of active) {
      const sched = item.schedule
      let matches = false
      if (sched.kind === 'DAILY' || sched.kind === 'INTERVAL_HOURS') {
        matches = true
      } else if (sched.kind === 'WEEKLY' || sched.kind === 'CRON') {
        const days =
          Array.isArray(sched.weekdays) && sched.weekdays.length > 0
            ? sched.weekdays
            : typeof sched.weekday === 'number'
              ? [sched.weekday]
              : []
        matches = days.length === 0 || days.includes(dow)
      }
      if (!matches) continue

      const entry = {
        key: `${item.id}@${key}`,
        dayKey: key,
        timeLabel: clockLabel(sched),
        sortValue: sortWeight(sched),
        automation: item,
      }
      bucket.push(entry)
    }

    if (bucket.length > 0) {
      bucket.sort(
        (a, b) =>
          a.sortValue - b.sortValue ||
          String(a.automation.name || '').localeCompare(
            String(b.automation.name || '')
          )
      )
      byDay.set(key, bucket)
      items.push(...bucket)
    }
  }

  return { byDay, items }
}
