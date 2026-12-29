import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, extname, join } from 'node:path'

export type LocalAutomationSource = 'codex' | 'antigravity' | 'deepseek-harness'

export type NormalizedScheduleKind =
  'DAILY' | 'WEEKLY' | 'INTERVAL_HOURS' | 'CRON' | 'UNKNOWN'

export type NormalizedScheduleSpec = {
  kind: NormalizedScheduleKind
  hour: number | null
  minute: number | null
  weekday: number | null
  weekdays: number[]
  intervalHours: number | null
  timezone: string | null
  rawExpression: string
  summary: string
}

export type LocalAutomationItem = {
  id: string
  externalId: string
  source: LocalAutomationSource
  name: string
  description: string
  tool: LocalAutomationSource
  prompt: string
  status: 'ACTIVE' | 'PAUSED' | 'MANAGED_EXTERNALLY'
  enabled: boolean
  schedule: NormalizedScheduleSpec
  targetThreadId: string | null
  involvedSessionIds: string[]
  lastDeliveredAt: string | null
  cwdPath: string | null
  configPath: string
  updatedAt: string | null
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const RRULE_DAY_MAP: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
}

export const codexAutomationsRoot = (): string =>
  process.env.CODEX_AUTOMATIONS_ROOT || join(homedir(), '.codex', 'automations')

export const antigravitySidecarsRoot = (): string =>
  process.env.ANTIGRAVITY_SIDECARS_ROOT ||
  join(homedir(), '.gemini', 'config', 'sidecars')

export const antigravitySidecarDataRoot = (): string =>
  process.env.ANTIGRAVITY_SIDECAR_DATA_ROOT ||
  join(homedir(), '.gemini', 'antigravity', 'sidecar_data')

export const antigravityConfigFile = (): string =>
  process.env.ANTIGRAVITY_CONFIG_FILE ||
  join(homedir(), '.gemini', 'config', 'config.json')

export const dshAutomationsRoots = (): string[] =>
  process.env.DSH_AUTOMATIONS_ROOT
    ? [process.env.DSH_AUTOMATIONS_ROOT]
    : ['automations', 'schedules', 'cron', 'task-board'].map((sub) =>
        join(homedir(), '.dsh', sub)
      )

export const dshScheduleFile = (): string =>
  process.env.DSH_SCHEDULE_FILE ||
  join(homedir(), '.dsh', 'storages', 'schedule.json')

const normalizeSessionId = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.replace(/^session-/i, '').trim() || null
}

const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0')

const formatClock = (hour: number | null, minute: number | null) =>
  hour === null ? '' : `${pad2(hour)}:${pad2(minute ?? 0)}`

const formatWeekdaysLabel = (weekdays: number[]): string => {
  const unique = [...new Set(weekdays)]
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    .sort((a, b) => a - b)
  if (unique.length === 0) return ''
  if (unique.length === 7) return '每天'
  if (unique.length === 5 && unique.join(',') === '1,2,3,4,5') {
    return '工作日'
  }
  if (unique.length === 2 && unique.join(',') === '0,6') return '周末'
  return `每${unique.map((d) => WEEKDAY_LABELS[d]).join('、')}`
}

const withTimezone = (text: string, tz: string | null) =>
  tz ? `${text} · ${tz}` : text

const toIsoTimestamp = (value: unknown): string | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value > 1e12 ? value : value * 1000
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : date.toISOString()
  }
  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim()
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed)
      if (Number.isFinite(num)) return toIsoTimestamp(num)
    }
    const date = new Date(trimmed)
    return Number.isNaN(date.getTime()) ? null : date.toISOString()
  }
  return null
}

const unescapeBasicTomlString = (value: string): string =>
  value.replace(/\\(["\\ntr])/g, (_match, ch: string) => {
    if (ch === 'n') return '\n'
    if (ch === 't') return '\t'
    if (ch === 'r') return '\r'
    return ch
  })

const parseTomlArray = (raw: string): string[] => {
  const inner = raw.trim().slice(1, -1).trim()
  if (!inner) return []
  const items: string[] = []
  let i = 0
  while (i < inner.length) {
    while (i < inner.length && /[\s,]/.test(inner[i])) i += 1
    if (i >= inner.length) break
    const quote = inner[i]
    if (quote === '"' || quote === "'") {
      i += 1
      let buf = ''
      while (i < inner.length) {
        const ch = inner[i]
        if (quote === '"' && ch === '\\' && i + 1 < inner.length) {
          buf += unescapeBasicTomlString(`\\${inner[i + 1]}`)
          i += 2
          continue
        }
        if (ch === quote) {
          i += 1
          break
        }
        buf += ch
        i += 1
      }
      items.push(buf)
    } else {
      let end = i
      while (end < inner.length && inner[end] !== ',') end += 1
      const token = inner.slice(i, end).trim()
      if (token) items.push(token)
      i = end + 1
    }
  }
  return items
}

const stripInlineComment = (line: string): string => {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '\\' && inDouble) {
      i += 1
      continue
    }
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i)
  }
  return line
}

/**
 * 轻量级无依赖 TOML 解析器，覆盖 Codex `automation.toml` 常见顶层字段：
 * 单行/多行基础与字面量字符串、数字、布尔与字符串数组。
 */
export const parseTomlFields = (raw: string): Record<string, unknown> => {
  const result: Record<string, unknown> = {}
  const lines = raw.replace(/\r\n/g, '\n').split('\n')

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx]
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    // 忽略节标题，仅保留顶层键值（避免覆盖同名顶层字段）
    if (trimmed.startsWith('[')) break

    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue

    const key = trimmed
      .slice(0, eqIndex)
      .trim()
      .replace(/^["']|["']$/g, '')
    const restRaw = trimmed.slice(eqIndex + 1).trimStart()

    if (restRaw.startsWith('"""') || restRaw.startsWith("'''")) {
      const delim = restRaw.slice(0, 3)
      const afterOpen = restRaw.slice(3)
      const closeSameLine = afterOpen.indexOf(delim)
      if (closeSameLine >= 0) {
        const inner = afterOpen.slice(0, closeSameLine)
        result[key] = delim === '"""' ? unescapeBasicTomlString(inner) : inner
        continue
      }
      const chunks: string[] = []
      if (afterOpen.length > 0) chunks.push(afterOpen)
      let foundClose = false
      while (idx + 1 < lines.length) {
        idx += 1
        const nextLine = lines[idx]
        const closePos = nextLine.indexOf(delim)
        if (closePos >= 0) {
          chunks.push(nextLine.slice(0, closePos))
          foundClose = true
          break
        }
        chunks.push(nextLine)
      }
      const joined = chunks.join('\n').replace(/^\n/, '')
      result[key] =
        foundClose && delim === '"""' ? unescapeBasicTomlString(joined) : joined
      continue
    }

    if (restRaw.startsWith('[')) {
      let buf = stripInlineComment(restRaw).trim()
      while (!buf.endsWith(']') && idx + 1 < lines.length) {
        idx += 1
        buf += `\n${stripInlineComment(lines[idx]).trim()}`
      }
      result[key] = parseTomlArray(buf)
      continue
    }

    const cleaned = stripInlineComment(restRaw).trim()
    if (
      cleaned.startsWith('"') &&
      cleaned.endsWith('"') &&
      cleaned.length >= 2
    ) {
      result[key] = unescapeBasicTomlString(cleaned.slice(1, -1))
    } else if (
      cleaned.startsWith("'") &&
      cleaned.endsWith("'") &&
      cleaned.length >= 2
    ) {
      result[key] = cleaned.slice(1, -1)
    } else if (cleaned === 'true') {
      result[key] = true
    } else if (cleaned === 'false') {
      result[key] = false
    } else if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
      result[key] = Number(cleaned)
    } else {
      result[key] = cleaned
    }
  }

  return result
}

const parseIntInRange = (
  value: string | undefined,
  min: number,
  max: number
): number | null => {
  if (!value || !/^\d+$/.test(value)) return null
  const num = Number(value)
  if (!Number.isInteger(num) || num < min || num > max) return null
  return num
}

export const parseRruleSchedule = (
  rruleRaw: string | null | undefined,
  timezone: string | null = null
): NormalizedScheduleSpec => {
  const input = String(rruleRaw || '').trim()
  if (!input) {
    return {
      kind: 'UNKNOWN',
      hour: null,
      minute: null,
      weekday: null,
      weekdays: [],
      intervalHours: null,
      timezone,
      rawExpression: '',
      summary: '未配置周期',
    }
  }

  let resolvedTz: string | null = timezone
  let dtstartHour: number | null = null
  let dtstartMinute: number | null = null
  let dtstartWeekday: number | null = null
  let rruleLine = input

  const lines = input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > 1 || lines[0]?.toUpperCase().startsWith('DTSTART')) {
    for (const line of lines) {
      if (line.toUpperCase().startsWith('DTSTART')) {
        const tzMatch = line.match(/TZID=([^;:]+)/i)
        if (!resolvedTz && tzMatch?.[1]) {
          resolvedTz = tzMatch[1].trim()
        }
        const dtMatch = line.match(
          /:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(?:\d{2})?/
        )
        if (dtMatch) {
          const year = Number(dtMatch[1])
          const month = Number(dtMatch[2])
          const day = Number(dtMatch[3])
          const hh = Number(dtMatch[4])
          const mm = Number(dtMatch[5])
          if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
            dtstartHour = hh
            dtstartMinute = mm
          }
          const utcDate = new Date(Date.UTC(year, month - 1, day))
          if (!Number.isNaN(utcDate.getTime())) {
            dtstartWeekday = utcDate.getUTCDay()
          }
        }
      } else if (line.toUpperCase().startsWith('RRULE:')) {
        rruleLine = line
      } else if (line.toUpperCase().startsWith('FREQ=')) {
        rruleLine = line
      }
    }
  }

  const raw = rruleLine.trim().replace(/^RRULE:/i, '')
  if (!raw) {
    return {
      kind: 'UNKNOWN',
      hour: dtstartHour,
      minute: dtstartMinute,
      weekday: dtstartWeekday,
      weekdays: dtstartWeekday !== null ? [dtstartWeekday] : [],
      intervalHours: null,
      timezone: resolvedTz,
      rawExpression: input,
      summary: withTimezone(input, resolvedTz),
    }
  }

  const parts = new Map<string, string>()
  for (const segment of raw.split(';')) {
    const eq = segment.indexOf('=')
    if (eq <= 0) continue
    parts.set(
      segment.slice(0, eq).trim().toUpperCase(),
      segment
        .slice(eq + 1)
        .trim()
        .toUpperCase()
    )
  }

  const freq = parts.get('FREQ') || ''
  const interval = parseIntInRange(parts.get('INTERVAL'), 1, 168) ?? 1
  const hour = parseIntInRange(parts.get('BYHOUR'), 0, 23) ?? dtstartHour
  const minute =
    parseIntInRange(parts.get('BYMINUTE'), 0, 59) ?? dtstartMinute ?? 0
  const byDayRaw = parts.get('BYDAY') || ''
  const weekdays = byDayRaw
    ? [
        ...new Set(
          byDayRaw
            .split(',')
            .map((token) => RRULE_DAY_MAP[token.trim().slice(-2)])
            .filter((d): d is number => typeof d === 'number')
        ),
      ].sort((a, b) => a - b)
    : []

  if (freq === 'HOURLY') {
    return {
      kind: 'INTERVAL_HOURS',
      hour,
      minute,
      weekday: null,
      weekdays: [],
      intervalHours: interval,
      timezone: resolvedTz,
      rawExpression: input,
      summary: withTimezone(`每 ${interval} 小时`, resolvedTz),
    }
  }

  if (freq === 'DAILY') {
    const resolvedHour = hour ?? 9
    const clock = formatClock(resolvedHour, minute)
    const label = interval > 1 ? `每 ${interval} 天 ${clock}` : `每天 ${clock}`
    return {
      kind: 'DAILY',
      hour: resolvedHour,
      minute,
      weekday: null,
      weekdays: [],
      intervalHours: null,
      timezone: resolvedTz,
      rawExpression: input,
      summary: withTimezone(label, resolvedTz),
    }
  }

  if (freq === 'WEEKLY') {
    const days = weekdays.length
      ? weekdays
      : dtstartWeekday !== null
        ? [dtstartWeekday]
        : [1]
    const resolvedHour = hour ?? 9
    const clock = formatClock(resolvedHour, minute)
    const dayLabel = formatWeekdaysLabel(days)
    return {
      kind: 'WEEKLY',
      hour: resolvedHour,
      minute,
      weekday: days[0],
      weekdays: days,
      intervalHours: null,
      timezone: resolvedTz,
      rawExpression: input,
      summary: withTimezone(`${dayLabel} ${clock}`, resolvedTz),
    }
  }

  return {
    kind: 'UNKNOWN',
    hour,
    minute: hour === null ? null : minute,
    weekday: weekdays[0] ?? dtstartWeekday ?? null,
    weekdays,
    intervalHours: null,
    timezone: resolvedTz,
    rawExpression: input,
    summary: withTimezone(raw, resolvedTz),
  }
}

const parseCronDayList = (field: string): number[] | null => {
  const raw = field.trim()
  if (raw === '*') return []
  const days = new Set<number>()
  for (const part of raw.split(',')) {
    const segment = part.trim()
    const rangeMatch = segment.match(/^([0-7])-([0-7])$/)
    if (rangeMatch) {
      const start = Number(rangeMatch[1])
      const end = Number(rangeMatch[2])
      if (start > end) return null
      for (let d = start; d <= end; d += 1) days.add(d === 7 ? 0 : d)
      continue
    }
    if (/^[0-7]$/.test(segment)) {
      const num = Number(segment)
      days.add(num === 7 ? 0 : num)
      continue
    }
    return null
  }
  return [...days].sort((a, b) => a - b)
}

export const parseCronSchedule = (
  exprRaw: string | null | undefined
): NormalizedScheduleSpec => {
  const raw = String(exprRaw || '').trim()
  if (!raw) {
    return {
      kind: 'UNKNOWN',
      hour: null,
      minute: null,
      weekday: null,
      weekdays: [],
      intervalHours: null,
      timezone: null,
      rawExpression: '',
      summary: '未配置周期',
    }
  }

  let timezone: string | null = null
  let cronBody = raw
  const tzMatch = raw.match(/^(?:CRON_TZ|TZ)=([^\s]+)\s+([\s\S]+)$/)
  if (tzMatch) {
    timezone = tzMatch[1]
    cronBody = tzMatch[2].trim()
  }

  const fields = cronBody.split(/\s+/)
  if (fields.length !== 5) {
    return {
      kind: 'UNKNOWN',
      hour: null,
      minute: null,
      weekday: null,
      weekdays: [],
      intervalHours: null,
      timezone,
      rawExpression: raw,
      summary: withTimezone(raw, timezone),
    }
  }

  const [minField, hourField, domField, monthField, dowField] = fields
  const minute = parseIntInRange(minField, 0, 59)
  const hour = parseIntInRange(hourField, 0, 23)
  const hourStepMatch = hourField.match(/^\*\/(\d+)$/)

  if (domField === '*' && monthField === '*') {
    if (
      hourStepMatch &&
      (minute === 0 || minField === '0' || minField === '*')
    ) {
      const step = parseIntInRange(hourStepMatch[1], 1, 24)
      if (step !== null) {
        return {
          kind: 'INTERVAL_HOURS',
          hour: null,
          minute: minute ?? 0,
          weekday: null,
          weekdays: [],
          intervalHours: step,
          timezone,
          rawExpression: raw,
          summary: withTimezone(`每 ${step} 小时`, timezone),
        }
      }
    }

    if (hour !== null && minute !== null) {
      const weekdays = parseCronDayList(dowField)
      if (weekdays !== null && weekdays.length === 0) {
        return {
          kind: 'DAILY',
          hour,
          minute,
          weekday: null,
          weekdays: [],
          intervalHours: null,
          timezone,
          rawExpression: raw,
          summary: withTimezone(`每天 ${formatClock(hour, minute)}`, timezone),
        }
      }
      if (weekdays !== null && weekdays.length > 0) {
        const dayLabel = formatWeekdaysLabel(weekdays)
        return {
          kind: 'WEEKLY',
          hour,
          minute,
          weekday: weekdays[0],
          weekdays,
          intervalHours: null,
          timezone,
          rawExpression: raw,
          summary: withTimezone(
            `${dayLabel} ${formatClock(hour, minute)}`,
            timezone
          ),
        }
      }
    }
  }

  return {
    kind: 'CRON',
    hour,
    minute,
    weekday: null,
    weekdays: [],
    intervalHours: null,
    timezone,
    rawExpression: raw,
    summary: withTimezone(cronBody, timezone),
  }
}

const isIgnorableFsError = (error: unknown): boolean => {
  const code = (error as { code?: string } | null)?.code
  return code === 'ENOENT' || code === 'EACCES' || code === 'EPERM'
}

const discoverCodexAutomations = async (
  root: string
): Promise<LocalAutomationItem[]> => {
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch (error) {
    if (isIgnorableFsError(error)) return []
    return []
  }

  const items: LocalAutomationItem[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const configPath = join(root, entry.name, 'automation.toml')
    let raw: string
    let mtimeIso: string | null = null
    try {
      raw = await readFile(configPath, 'utf8')
      const st = await stat(configPath)
      mtimeIso = st.mtime.toISOString()
    } catch {
      continue
    }

    const fields = parseTomlFields(raw)
    const externalId =
      typeof fields.id === 'string' && fields.id.trim()
        ? fields.id.trim()
        : entry.name
    const name =
      typeof fields.name === 'string' && fields.name.trim()
        ? fields.name.trim()
        : externalId
    const prompt = typeof fields.prompt === 'string' ? fields.prompt.trim() : ''
    const rawStatus =
      typeof fields.status === 'string'
        ? fields.status.trim().toUpperCase()
        : 'ACTIVE'
    const enabled = rawStatus === 'ACTIVE'
    const rrule = typeof fields.rrule === 'string' ? fields.rrule.trim() : ''
    const targetThreadId =
      typeof fields.target_thread_id === 'string' &&
      fields.target_thread_id.trim()
        ? fields.target_thread_id.trim()
        : null
    const cwds = Array.isArray(fields.cwds) ? fields.cwds : []
    const cwdPath =
      typeof cwds[0] === 'string' && cwds[0].trim() ? cwds[0].trim() : null
    const updatedAt =
      toIsoTimestamp(fields.updated_at) ||
      toIsoTimestamp(fields.created_at) ||
      mtimeIso

    items.push({
      id: `codex:${externalId}`,
      externalId,
      source: 'codex',
      name,
      description:
        typeof fields.description === 'string' ? fields.description.trim() : '',
      tool: 'codex',
      prompt,
      status: enabled ? 'ACTIVE' : 'PAUSED',
      enabled,
      schedule: parseRruleSchedule(rrule),
      targetThreadId,
      involvedSessionIds: targetThreadId ? [targetThreadId] : [],
      lastDeliveredAt: null,
      cwdPath,
      configPath,
      updatedAt,
    })
  }
  return items
}

const looksLikeCronExpression = (value: string): boolean => {
  const cleaned = value.trim().replace(/^(?:CRON_TZ|TZ)=[^\s]+\s+/, '')
  return cleaned.split(/\s+/).length === 5
}

const readAntigravitySidecarEnabledMap = async (
  configFile: string
): Promise<Map<string, boolean>> => {
  const result = new Map<string, boolean>()
  try {
    const raw = await readFile(configFile, 'utf8')
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const sidecars =
      parsed &&
      typeof parsed === 'object' &&
      parsed.sidecars &&
      typeof parsed.sidecars === 'object'
        ? (parsed.sidecars as Record<string, unknown>)
        : null
    if (!sidecars) return result
    for (const [name, entry] of Object.entries(sidecars)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as Record<string, unknown>).enabled === 'boolean'
      ) {
        result.set(name, (entry as Record<string, unknown>).enabled as boolean)
      }
    }
  } catch {
    // 配置文件不存在或损坏时静默回退
  }
  return result
}

const readAntigravitySidecarRuntime = async (
  dataRoot: string,
  sidecarName: string
): Promise<{
  targetThreadId: string | null
  involvedSessionIds: string[]
  lastDeliveredAt: string | null
}> => {
  const eventsDir = join(dataRoot, sidecarName, 'events')
  let entries: string[]
  try {
    entries = (await readdir(eventsDir))
      .filter((name) => name.endsWith('.json'))
      .sort()
  } catch {
    return {
      targetThreadId: null,
      involvedSessionIds: [],
      lastDeliveredAt: null,
    }
  }

  let latestTs = 0
  let latestIso: string | null = null
  const orderedIds: string[] = []
  const seenIds = new Set<string>()

  for (let idx = entries.length - 1; idx >= 0; idx -= 1) {
    const filePath = join(eventsDir, entries[idx])
    try {
      const raw = await readFile(filePath, 'utf8')
      const parsed = JSON.parse(raw) as Record<string, unknown>
      if (!parsed || typeof parsed !== 'object') continue

      let tsIso = toIsoTimestamp(parsed.timestampMs)
      if (!tsIso) {
        const st = await stat(filePath)
        tsIso = st.mtime.toISOString()
      }
      const tsMs = tsIso ? Date.parse(tsIso) : 0
      if (Number.isFinite(tsMs) && tsMs >= latestTs) {
        latestTs = tsMs
        latestIso = tsIso
      }

      const payload =
        parsed.payload && typeof parsed.payload === 'object'
          ? (parsed.payload as Record<string, unknown>)
          : null
      const sendMessage =
        payload?.sendMessage && typeof payload.sendMessage === 'object'
          ? (payload.sendMessage as Record<string, unknown>)
          : null
      const newConversation =
        payload?.newConversation && typeof payload.newConversation === 'object'
          ? (payload.newConversation as Record<string, unknown>)
          : null
      const rawConvId =
        (typeof sendMessage?.recipientId === 'string' &&
          sendMessage.recipientId.trim()) ||
        (typeof newConversation?.conversationId === 'string' &&
          newConversation.conversationId.trim()) ||
        null
      if (rawConvId && !seenIds.has(rawConvId)) {
        seenIds.add(rawConvId)
        orderedIds.push(rawConvId)
      }
    } catch {
      continue
    }
  }

  return {
    targetThreadId: orderedIds[0] || null,
    involvedSessionIds: orderedIds,
    lastDeliveredAt: latestIso,
  }
}

const discoverAntigravityAutomations = async (
  root: string,
  sidecarDataRoot: string,
  configFile: string
): Promise<LocalAutomationItem[]> => {
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch (error) {
    if (isIgnorableFsError(error)) return []
    return []
  }

  const enabledMap = await readAntigravitySidecarEnabledMap(configFile)
  const items: LocalAutomationItem[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const configPath = join(root, entry.name, 'sidecar.json')
    let parsed: Record<string, unknown>
    let mtimeIso: string | null = null
    try {
      const raw = await readFile(configPath, 'utf8')
      parsed = JSON.parse(raw) as Record<string, unknown>
      if (!parsed || typeof parsed !== 'object') continue
      const st = await stat(configPath)
      mtimeIso = st.mtime.toISOString()
    } catch {
      continue
    }

    const args = Array.isArray(parsed.args)
      ? parsed.args.filter((arg): arg is string => typeof arg === 'string')
      : []
    const firstArg = args[0] || ''
    if (parsed.builtin !== 'schedule' && !looksLikeCronExpression(firstArg)) {
      continue
    }

    const sepIdx = args.indexOf('--')
    const prompt =
      sepIdx >= 0
        ? args
            .slice(sepIdx + 1)
            .join(' ')
            .trim()
        : ''
    const displayName =
      typeof parsed.display_name === 'string' && parsed.display_name.trim()
        ? parsed.display_name.trim()
        : typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim()
          : entry.name
    const description =
      typeof parsed.description === 'string' ? parsed.description.trim() : ''

    const hasJsonEnabled = typeof parsed.enabled === 'boolean'
    const hasConfigEnabled = enabledMap.has(entry.name)
    const hasExplicitEnabled = hasJsonEnabled || hasConfigEnabled
    const enabled = hasJsonEnabled
      ? (parsed.enabled as boolean)
      : hasConfigEnabled
        ? (enabledMap.get(entry.name) as boolean)
        : true
    const status: LocalAutomationItem['status'] = hasExplicitEnabled
      ? enabled
        ? 'ACTIVE'
        : 'PAUSED'
      : 'MANAGED_EXTERNALLY'

    const runtime = await readAntigravitySidecarRuntime(
      sidecarDataRoot,
      entry.name
    )

    items.push({
      id: `antigravity:${entry.name}`,
      externalId: entry.name,
      source: 'antigravity',
      name: displayName,
      description,
      tool: 'antigravity',
      prompt,
      status,
      enabled,
      schedule: parseCronSchedule(firstArg),
      targetThreadId: runtime.targetThreadId,
      involvedSessionIds: runtime.involvedSessionIds,
      lastDeliveredAt: runtime.lastDeliveredAt,
      cwdPath:
        typeof parsed.cwd === 'string' && parsed.cwd.trim()
          ? parsed.cwd.trim()
          : null,
      configPath,
      updatedAt: runtime.lastDeliveredAt || mtimeIso,
    })
  }
  return items
}

const parseDshEntry = (
  obj: Record<string, unknown>,
  configPath: string,
  fallbackId: string,
  mtimeIso: string | null
): LocalAutomationItem | null => {
  const cronExpr =
    typeof obj.cron === 'string' && obj.cron.trim()
      ? obj.cron.trim()
      : typeof obj.schedule === 'string' && obj.schedule.trim()
        ? obj.schedule.trim()
        : ''
  const rruleExpr =
    typeof obj.rrule === 'string' && obj.rrule.trim() ? obj.rrule.trim() : ''
  if (!cronExpr && !rruleExpr) return null

  const externalId =
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : fallbackId
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim()
        : externalId
  const prompt =
    typeof obj.prompt === 'string'
      ? obj.prompt.trim()
      : typeof obj.instructions === 'string'
        ? obj.instructions.trim()
        : ''
  const description =
    typeof obj.description === 'string' ? obj.description.trim() : ''

  const rawStatus =
    typeof obj.status === 'string' ? obj.status.trim().toUpperCase() : ''
  const hasExplicitEnabled = typeof obj.enabled === 'boolean'
  const enabled = hasExplicitEnabled
    ? (obj.enabled as boolean)
    : rawStatus
      ? rawStatus === 'ACTIVE' || rawStatus === 'ENABLED'
      : true
  const status: LocalAutomationItem['status'] =
    hasExplicitEnabled || rawStatus
      ? enabled
        ? 'ACTIVE'
        : 'PAUSED'
      : 'MANAGED_EXTERNALLY'

  const schedule = rruleExpr
    ? parseRruleSchedule(rruleExpr)
    : parseCronSchedule(cronExpr)

  const rawTargetId =
    typeof obj.target_thread_id === 'string' && obj.target_thread_id.trim()
      ? obj.target_thread_id.trim()
      : typeof obj.sessionId === 'string' && obj.sessionId.trim()
        ? obj.sessionId.trim()
        : null
  const normalizedTarget = normalizeSessionId(rawTargetId)

  return {
    id: `deepseek-harness:${externalId}`,
    externalId,
    source: 'deepseek-harness',
    name,
    description,
    tool: 'deepseek-harness',
    prompt,
    status,
    enabled,
    schedule,
    targetThreadId: normalizedTarget,
    involvedSessionIds: normalizedTarget ? [normalizedTarget] : [],
    lastDeliveredAt: null,
    cwdPath:
      typeof obj.cwd === 'string' && obj.cwd.trim() ? obj.cwd.trim() : null,
    configPath,
    updatedAt:
      toIsoTimestamp(obj.updatedAt) ||
      toIsoTimestamp(obj.updated_at) ||
      mtimeIso,
  }
}

const discoverDshAutomations = async (
  roots: string[]
): Promise<LocalAutomationItem[]> => {
  const items: LocalAutomationItem[] = []
  const seenIds = new Set<string>()

  const visitFile = async (filePath: string) => {
    const ext = extname(filePath).toLowerCase()
    if (ext !== '.json' && ext !== '.toml') return
    try {
      const raw = await readFile(filePath, 'utf8')
      const st = await stat(filePath)
      const mtimeIso = st.mtime.toISOString()
      const base = basename(filePath, ext)
      if (ext === '.toml') {
        const parsed = parseTomlFields(raw)
        const item = parseDshEntry(parsed, filePath, base, mtimeIso)
        if (item && !seenIds.has(item.id)) {
          seenIds.add(item.id)
          items.push(item)
        }
        return
      }
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        parsed.forEach((entry, index) => {
          if (!entry || typeof entry !== 'object') return
          const item = parseDshEntry(
            entry as Record<string, unknown>,
            filePath,
            `${base}-${index + 1}`,
            mtimeIso
          )
          if (item && !seenIds.has(item.id)) {
            seenIds.add(item.id)
            items.push(item)
          }
        })
      } else if (parsed && typeof parsed === 'object') {
        const item = parseDshEntry(
          parsed as Record<string, unknown>,
          filePath,
          base,
          mtimeIso
        )
        if (item && !seenIds.has(item.id)) {
          seenIds.add(item.id)
          items.push(item)
        }
      }
    } catch {
      // 忽略单个损坏或无权限文件
    }
  }

  for (const root of roots) {
    let entries
    try {
      entries = await readdir(root, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const fullPath = join(root, entry.name)
      if (entry.isFile()) {
        await visitFile(fullPath)
      } else if (entry.isDirectory()) {
        let subEntries
        try {
          subEntries = await readdir(fullPath, { withFileTypes: true })
        } catch {
          continue
        }
        for (const sub of subEntries) {
          if (sub.isFile()) await visitFile(join(fullPath, sub.name))
        }
      }
    }
  }

  return items
}

const discoverDshScheduleStorage = async (
  filePath: string
): Promise<LocalAutomationItem[]> => {
  let parsed: Record<string, unknown>
  let mtimeIso: string | null = null
  try {
    const raw = await readFile(filePath, 'utf8')
    parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return []
    const st = await stat(filePath)
    mtimeIso = st.mtime.toISOString()
  } catch (error) {
    if (isIgnorableFsError(error)) return []
    return []
  }

  const tables =
    parsed.tables && typeof parsed.tables === 'object'
      ? (parsed.tables as Record<string, unknown>)
      : null
  const tasks =
    tables?.tasks && typeof tables.tasks === 'object'
      ? (tables.tasks as Record<string, unknown>)
      : null
  if (!tasks) return []

  const items: LocalAutomationItem[] = []
  for (const [taskKey, taskRaw] of Object.entries(tasks)) {
    if (!taskRaw || typeof taskRaw !== 'object') continue
    const task = taskRaw as Record<string, unknown>
    const rec =
      task.record && typeof task.record === 'object'
        ? (task.record as Record<string, unknown>)
        : {}

    const externalId =
      typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : taskKey
    const name =
      typeof rec.title === 'string' && rec.title.trim()
        ? rec.title.trim()
        : typeof rec.name === 'string' && rec.name.trim()
          ? rec.name.trim()
          : externalId
    const prompt = typeof rec.prompt === 'string' ? rec.prompt.trim() : ''
    const rawStatus =
      typeof task.status === 'string' ? task.status.trim().toLowerCase() : ''
    const enabled = rawStatus === 'active'
    const status: LocalAutomationItem['status'] = enabled ? 'ACTIVE' : 'PAUSED'

    const rrule = typeof rec.rrule === 'string' ? rec.rrule.trim() : ''
    const cron =
      typeof rec.cron === 'string' && rec.cron.trim()
        ? rec.cron.trim()
        : typeof rec.schedule === 'string'
          ? rec.schedule.trim()
          : ''
    const schedule = rrule ? parseRruleSchedule(rrule) : parseCronSchedule(cron)

    const target =
      task.target && typeof task.target === 'object'
        ? (task.target as Record<string, unknown>)
        : null
    const lastDelivery =
      task.lastDelivery && typeof task.lastDelivery === 'object'
        ? (task.lastDelivery as Record<string, unknown>)
        : null
    const deliveryHistory =
      task.deliveryHistory && typeof task.deliveryHistory === 'object'
        ? (task.deliveryHistory as Record<string, unknown>)
        : null
    const historyRecords = Array.isArray(deliveryHistory?.records)
      ? deliveryHistory.records
      : []

    const sessionSet = new Set<string>()
    const addSession = (val: unknown) => {
      const normalized = normalizeSessionId(val)
      if (normalized) sessionSet.add(normalized)
    }
    addSession(target?.sessionId)
    addSession(lastDelivery?.targetSessionId)
    if (Array.isArray(task.involvedSessionIds)) {
      for (const sid of task.involvedSessionIds) addSession(sid)
    }
    for (const h of historyRecords) {
      if (h && typeof h === 'object') {
        addSession((h as Record<string, unknown>).targetSessionId)
      }
    }
    const involvedSessionIds = [...sessionSet]
    const targetThreadId = involvedSessionIds[0] || null
    const lastDeliveredAt = toIsoTimestamp(lastDelivery?.deliveredAt)
    const updatedAt =
      toIsoTimestamp(task.updatedAt) ||
      lastDeliveredAt ||
      toIsoTimestamp(task.createdAt) ||
      mtimeIso

    items.push({
      id: `deepseek-harness:${externalId}`,
      externalId,
      source: 'deepseek-harness',
      name,
      description:
        typeof rec.description === 'string' ? rec.description.trim() : '',
      tool: 'deepseek-harness',
      prompt,
      status,
      enabled,
      schedule,
      targetThreadId,
      involvedSessionIds,
      lastDeliveredAt,
      cwdPath:
        typeof rec.cwd === 'string' && rec.cwd.trim() ? rec.cwd.trim() : null,
      configPath: filePath,
      updatedAt,
    })
  }

  return items
}

export const discoverLocalAutomations = async (options?: {
  codexRoot?: string
  antigravityRoot?: string
  antigravitySidecarDataRoot?: string
  antigravityConfigFile?: string
  dshRoots?: string[]
  dshScheduleFile?: string
}): Promise<LocalAutomationItem[]> => {
  const [codexItems, agyItems, dshStorageItems, dshDirItems] =
    await Promise.all([
      discoverCodexAutomations(options?.codexRoot ?? codexAutomationsRoot()),
      discoverAntigravityAutomations(
        options?.antigravityRoot ?? antigravitySidecarsRoot(),
        options?.antigravitySidecarDataRoot ?? antigravitySidecarDataRoot(),
        options?.antigravityConfigFile ?? antigravityConfigFile()
      ),
      discoverDshScheduleStorage(options?.dshScheduleFile ?? dshScheduleFile()),
      discoverDshAutomations(options?.dshRoots ?? dshAutomationsRoots()),
    ])
  const dshById = new Map<string, LocalAutomationItem>()
  for (const item of [...dshStorageItems, ...dshDirItems]) {
    if (!dshById.has(item.id)) dshById.set(item.id, item)
  }
  return [...codexItems, ...agyItems, ...dshById.values()]
}
