import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

import { resolveRepoRoot } from 'src/lib/roleEvaluationDispatch'

export type CalendarPermission =
  | 'fullAccess'
  | 'writeOnly'
  | 'denied'
  | 'restricted'
  | 'notDetermined'
  | 'unavailable'
  | 'unknown'

export type CalendarBridgeStatus = {
  available: boolean
  permission: CalendarPermission
  error: string | null
}

export type LocalCalendar = {
  id: string
  title: string
  source: string
  colorHex: string
  writable: boolean
  isDefault: boolean
}

export type LocalCalendarEvent = {
  id: string
  externalId: string
  title: string
  startAt: string
  endAt: string
  allDay: boolean
  location: string
  notes: string
  calendarId: string
  calendarTitle: string
  calendarColorHex: string
  writable: boolean
}

export type FreeTimeSlot = {
  startAt: string
  endAt: string
  durationMinutes: number
}

export type CalendarCommandRunner = (
  args: string[],
  options?: { stdinJson?: unknown; timeoutMs?: number }
) => Promise<Record<string, unknown>>

export const resolveCalendarHelperPath = (): string | null => {
  const candidates = [
    process.env.FLOCK_CALENDAR_BIN?.trim(),
    process.env.CEDAR_CWD?.trim()
      ? path.join(process.env.CEDAR_CWD.trim(), 'bin', 'flock-calendar')
      : null,
    path.join(path.dirname(process.execPath), 'flock-calendar'),
    path.join(resolveRepoRoot(), 'desktop', 'bin', 'flock-calendar'),
    path.join(process.cwd(), 'desktop', 'bin', 'flock-calendar'),
    path.join(process.cwd(), 'bin', 'flock-calendar'),
  ].filter((value): value is string => Boolean(value))

  return candidates.find((candidate) => existsSync(candidate)) || null
}

export const defaultCalendarRunner: CalendarCommandRunner = (
  args,
  { stdinJson, timeoutMs = 15_000 } = {}
) =>
  new Promise((resolve, reject) => {
    if (process.platform !== 'darwin') {
      resolve({
        ok: false,
        permission: 'unavailable',
        error: '仅 macOS 支持本地日历读取与写入',
      })
      return
    }
    const helperPath = resolveCalendarHelperPath()
    if (!helperPath) {
      resolve({
        ok: false,
        permission: 'unavailable',
        error:
          '未找到本地日历组件 desktop/bin/flock-calendar，请先运行 node scripts/build-calendar-helper.mjs',
      })
      return
    }

    const child = execFile(
      helperPath,
      args,
      {
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        shell: false,
      },
      (error, stdout, stderr) => {
        if (error && !stdout?.trim()) {
          reject(
            new Error(stderr?.trim() || error.message || '调用本地日历组件失败')
          )
          return
        }
        try {
          const parsed = JSON.parse(String(stdout || '').trim())
          resolve(
            parsed && typeof parsed === 'object'
              ? (parsed as Record<string, unknown>)
              : { ok: false, error: '本地日历组件返回格式无效' }
          )
        } catch {
          reject(new Error('无法解析本地日历组件返回的 JSON'))
        }
      }
    )

    if (stdinJson !== undefined && child.stdin) {
      child.stdin.write(JSON.stringify(stdinJson))
      child.stdin.end()
    }
  })

export const assertSafeIsoDate = (
  value: string | Date,
  label: string
): string => {
  const date = value instanceof Date ? value : new Date(String(value || ''))
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${label} 不是有效的日期时间`)
  }
  return date.toISOString()
}

export const assertEventTimeRange = (
  startAt: string | Date,
  endAt: string | Date
): { startIso: string; endIso: string } => {
  const startIso = assertSafeIsoDate(startAt, '开始时间')
  const endIso = assertSafeIsoDate(endAt, '结束时间')
  if (Date.parse(endIso) <= Date.parse(startIso)) {
    throw new Error('结束时间必须晚于开始时间')
  }
  return { startIso, endIso }
}

const toPermission = (raw: unknown): CalendarPermission => {
  const value = String(raw || '')
  if (
    value === 'fullAccess' ||
    value === 'writeOnly' ||
    value === 'denied' ||
    value === 'restricted' ||
    value === 'notDetermined' ||
    value === 'unavailable'
  ) {
    return value
  }
  return 'unknown'
}

export const detectCalendarConflicts = (
  events: LocalCalendarEvent[],
  startAt: string | Date,
  endAt: string | Date,
  excludeEventId?: string | null
): LocalCalendarEvent[] => {
  const start =
    startAt instanceof Date ? startAt.getTime() : Date.parse(String(startAt))
  const end =
    endAt instanceof Date ? endAt.getTime() : Date.parse(String(endAt))
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return []
  }
  const excluded = excludeEventId?.trim() || null
  return events.filter((event) => {
    if (event.allDay) return false
    if (excluded && event.id === excluded) return false
    const evStart = Date.parse(event.startAt)
    const evEnd = Date.parse(event.endAt)
    if (!Number.isFinite(evStart) || !Number.isFinite(evEnd)) return false
    return evStart < end && evEnd > start
  })
}

export const suggestFreeSlots = (
  events: LocalCalendarEvent[],
  dayStartIso: string | Date,
  durationMinutes = 30,
  workStartHour = 9,
  workEndHour = 19,
  maxSlots = 6
): FreeTimeSlot[] => {
  const duration = Math.min(
    Math.max(Math.round(durationMinutes || 30), 15),
    240
  )
  const durationMs = duration * 60_000
  const base =
    dayStartIso instanceof Date
      ? new Date(dayStartIso.getTime())
      : new Date(String(dayStartIso))
  if (Number.isNaN(base.getTime())) return []

  const windowStart = new Date(base)
  windowStart.setHours(workStartHour, 0, 0, 0)
  const windowEnd = new Date(base)
  windowEnd.setHours(workEndHour, 0, 0, 0)
  const wStart = windowStart.getTime()
  const wEnd = windowEnd.getTime()
  if (wEnd <= wStart) return []

  const busy = events
    .filter((event) => !event.allDay)
    .map((event) => ({
      start: Math.max(wStart, Date.parse(event.startAt)),
      end: Math.min(wEnd, Date.parse(event.endAt)),
    }))
    .filter(
      (range) =>
        Number.isFinite(range.start) &&
        Number.isFinite(range.end) &&
        range.end > range.start
    )
    .sort((a, b) => a.start - b.start)

  const merged: Array<{ start: number; end: number }> = []
  for (const range of busy) {
    const last = merged.at(-1)
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end)
    } else {
      merged.push({ ...range })
    }
  }

  const slots: FreeTimeSlot[] = []
  let cursor = wStart
  for (const block of merged) {
    while (block.start - cursor >= durationMs && slots.length < maxSlots) {
      slots.push({
        startAt: new Date(cursor).toISOString(),
        endAt: new Date(cursor + durationMs).toISOString(),
        durationMinutes: duration,
      })
      cursor += Math.max(durationMs, 60 * 60_000)
    }
    cursor = Math.max(cursor, block.end)
    if (slots.length >= maxSlots) break
  }

  while (wEnd - cursor >= durationMs && slots.length < maxSlots) {
    slots.push({
      startAt: new Date(cursor).toISOString(),
      endAt: new Date(cursor + durationMs).toISOString(),
      durationMinutes: duration,
    })
    cursor += Math.max(durationMs, 60 * 60_000)
  }

  return slots
}

export const getLocalCalendarStatus = async (
  runner: CalendarCommandRunner = defaultCalendarRunner
): Promise<CalendarBridgeStatus> => {
  try {
    const res = await runner(['status'])
    const permission = toPermission(res.permission)
    return {
      available: Boolean(res.ok && permission !== 'unavailable'),
      permission,
      error: res.ok ? null : String(res.error || '无法读取本地日历状态'),
    }
  } catch (error) {
    return {
      available: false,
      permission: 'unavailable',
      error: error instanceof Error ? error.message : '无法读取本地日历状态',
    }
  }
}

export const listLocalCalendars = async (
  runner: CalendarCommandRunner = defaultCalendarRunner
): Promise<{ status: CalendarBridgeStatus; calendars: LocalCalendar[] }> => {
  try {
    const res = await runner(['calendars'])
    const permission = toPermission(res.permission)
    if (!res.ok) {
      return {
        status: {
          available: false,
          permission,
          error: String(res.error || '无法访问本地日历'),
        },
        calendars: [],
      }
    }
    const calendars = Array.isArray(res.calendars)
      ? (res.calendars as LocalCalendar[])
      : []
    return {
      status: { available: true, permission, error: null },
      calendars,
    }
  } catch (error) {
    return {
      status: {
        available: false,
        permission: 'unavailable',
        error: error instanceof Error ? error.message : '无法访问本地日历',
      },
      calendars: [],
    }
  }
}

export const listLocalCalendarEvents = async (
  {
    from,
    to,
    calendarId,
  }: { from: string | Date; to: string | Date; calendarId?: string | null },
  runner: CalendarCommandRunner = defaultCalendarRunner
): Promise<{ status: CalendarBridgeStatus; events: LocalCalendarEvent[] }> => {
  const fromIso = assertSafeIsoDate(from, '开始时间')
  const toIso = assertSafeIsoDate(to, '结束时间')
  if (Date.parse(toIso) <= Date.parse(fromIso)) {
    throw new Error('查询结束时间必须晚于开始时间')
  }
  const args = ['events', '--from', fromIso, '--to', toIso]
  if (calendarId?.trim()) {
    args.push('--calendar-id', calendarId.trim())
  }
  try {
    const res = await runner(args)
    const permission = toPermission(res.permission)
    if (!res.ok) {
      return {
        status: {
          available: false,
          permission,
          error: String(res.error || '无法读取本地日历事件'),
        },
        events: [],
      }
    }
    const events = Array.isArray(res.events)
      ? (res.events as LocalCalendarEvent[])
      : []
    return {
      status: { available: true, permission, error: null },
      events,
    }
  } catch (error) {
    return {
      status: {
        available: false,
        permission: 'unavailable',
        error: error instanceof Error ? error.message : '无法读取本地日历事件',
      },
      events: [],
    }
  }
}

export const createLocalCalendarEvent = async (
  input: {
    title: string
    startAt: string | Date
    endAt: string | Date
    allDay?: boolean | null
    calendarId?: string | null
    location?: string | null
    notes?: string | null
  },
  runner: CalendarCommandRunner = defaultCalendarRunner
): Promise<LocalCalendarEvent> => {
  const title = String(input.title || '').trim()
  if (!title) throw new Error('日程标题不能为空')
  const { startIso, endIso } = assertEventTimeRange(input.startAt, input.endAt)
  const res = await runner(['create'], {
    stdinJson: {
      title,
      startAt: startIso,
      endAt: endIso,
      allDay: Boolean(input.allDay),
      calendarId: input.calendarId?.trim() || undefined,
      location: input.location?.trim() || undefined,
      notes: input.notes ?? undefined,
    },
  })
  if (!res.ok || !res.event) {
    throw new Error(String(res.error || '写入本地日历失败'))
  }
  return res.event as LocalCalendarEvent
}

export const updateLocalCalendarEvent = async (
  input: {
    id: string
    title?: string | null
    startAt?: string | Date | null
    endAt?: string | Date | null
    allDay?: boolean | null
    calendarId?: string | null
    location?: string | null
    notes?: string | null
  },
  runner: CalendarCommandRunner = defaultCalendarRunner
): Promise<LocalCalendarEvent> => {
  const id = String(input.id || '').trim()
  if (!id) throw new Error('缺少日程事件 ID')
  const payload: Record<string, unknown> = { id }
  if (input.title != null) payload.title = String(input.title).trim()
  if (input.startAt != null) {
    payload.startAt = assertSafeIsoDate(input.startAt, '开始时间')
  }
  if (input.endAt != null) {
    payload.endAt = assertSafeIsoDate(input.endAt, '结束时间')
  }
  if (
    typeof payload.startAt === 'string' &&
    typeof payload.endAt === 'string' &&
    Date.parse(payload.endAt) <= Date.parse(payload.startAt)
  ) {
    throw new Error('结束时间必须晚于开始时间')
  }
  if (input.allDay != null) payload.allDay = Boolean(input.allDay)
  if (input.calendarId != null) {
    payload.calendarId = String(input.calendarId).trim()
  }
  if (input.location != null) payload.location = String(input.location).trim()
  if (input.notes != null) payload.notes = String(input.notes)

  const res = await runner(['update'], { stdinJson: payload })
  if (!res.ok || !res.event) {
    throw new Error(String(res.error || '更新本地日历失败'))
  }
  return res.event as LocalCalendarEvent
}

export const deleteLocalCalendarEvent = async (
  id: string,
  runner: CalendarCommandRunner = defaultCalendarRunner
): Promise<string> => {
  const normalized = String(id || '').trim()
  if (!normalized) throw new Error('缺少要删除的日程事件 ID')
  const res = await runner(['delete', '--id', normalized])
  if (!res.ok) {
    throw new Error(String(res.error || '删除本地日历失败'))
  }
  return String(res.deletedId || normalized)
}

export const openMacCalendarPrivacySettings = (): Promise<void> =>
  new Promise((resolve, reject) => {
    if (process.platform !== 'darwin') {
      reject(new Error('仅 macOS 支持打开系统日历隐私设置'))
      return
    }
    execFile(
      'open',
      [
        'x-apple.systempreferences:com.apple.preference.security?Privacy_Calendars',
      ],
      { shell: false, timeout: 5000 },
      (error) => {
        if (error) {
          reject(new Error(error.message || '无法拉起系统设置'))
          return
        }
        resolve()
      }
    )
  })
