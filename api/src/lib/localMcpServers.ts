import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { UserInputError } from '@cedarjs/graphql-server'

export type LocalMcpAgent = 'codex' | 'dsh' | 'agy'
export type LocalMcpTransport = 'stdio' | 'http' | 'streamable-http' | 'sse'

export type InstalledMcpKeyValue = {
  key: string
  value: string
  secret: boolean
  maskedPreview: string
}

export type InstalledMcpServer = {
  id: string
  name: string
  entryId: string
  agent: LocalMcpAgent
  source: string
  editable: boolean
  enabled: boolean
  transport: LocalMcpTransport
  command: string
  args: string[]
  cwd: string
  url: string
  timeoutMs: number | null
  env: InstalledMcpKeyValue[]
  headers: InstalledMcpKeyValue[]
  configPath: string
  updatedAt: Date
}

export type McpKeyValueInput = {
  key: string
  value?: string | null
  keepExistingSecret?: boolean | null
}

export type SaveLocalMcpServerInput = {
  id?: string | null
  agent: string
  name: string
  enabled?: boolean | null
  transport: string
  command?: string | null
  args?: string[] | null
  cwd?: string | null
  url?: string | null
  timeoutMs?: number | null
  env?: McpKeyValueInput[] | null
  headers?: McpKeyValueInput[] | null
}

export type TestLocalMcpServerResult = {
  ok: boolean
  latencyMs: number
  summary: string
  detail: string
}

export type McpScanConfig = {
  codexConfigPath: string
  dshPatchPath: string
  agyMcpConfigPath: string
  agyAltMcpConfigPath: string
  agyPluginsRoot: string
}

const VALID_AGENTS = new Set<LocalMcpAgent>(['codex', 'dsh', 'agy'])
const VALID_TRANSPORTS = new Set<LocalMcpTransport>([
  'stdio',
  'http',
  'streamable-http',
  'sse',
])
const NAME_RE = /^[A-Za-z0-9._-]+$/
const SECRET_KEY_RE =
  /(?:token|key|secret|pass(?:word|wd)?|auth|bearer|cookie|credential|private)/i
const CREDENTIAL_URL_RE = /:\/\/[^/\s:@]+:[^/\s@]+@/

const AGENT_ORDER: Record<LocalMcpAgent, number> = {
  codex: 0,
  dsh: 1,
  agy: 2,
}

export const defaultMcpScanConfig = (
  homeDir = os.homedir()
): McpScanConfig => ({
  codexConfigPath:
    process.env.CODEX_CONFIG_PATH ||
    path.join(homeDir, '.codex', 'config.toml'),
  dshPatchPath:
    process.env.DSH_PATCH_PATH ||
    path.join(homeDir, '.dsh', 'profiles', 'desktop', 'cordis.patch.yml'),
  agyMcpConfigPath:
    process.env.ANTIGRAVITY_MCP_CONFIG_PATH ||
    path.join(homeDir, '.gemini', 'antigravity', 'mcp_config.json'),
  agyAltMcpConfigPath:
    process.env.ANTIGRAVITY_ALT_MCP_CONFIG_PATH ||
    path.join(homeDir, '.gemini', 'config', 'mcp_config.json'),
  agyPluginsRoot:
    process.env.ANTIGRAVITY_PLUGINS_DIR ||
    path.join(homeDir, '.gemini', 'config', 'plugins'),
})

const exists = (target: string) => {
  try {
    return fs.existsSync(target)
  } catch {
    return false
  }
}

const isDirectory = (target: string) => {
  try {
    return fs.statSync(target).isDirectory()
  } catch {
    return false
  }
}

const readText = (filePath: string): string => {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return ''
  }
}

const readMtime = (target: string): Date => {
  try {
    return fs.statSync(target).mtime
  } catch {
    return new Date(0)
  }
}

const writeFileWithBackup = (filePath: string, content: string) => {
  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true })
  if (exists(filePath)) {
    fs.copyFileSync(filePath, `${filePath}.pdt.bak`)
  }
  const tmpPath = `${filePath}.pdt.tmp-${process.pid}-${Date.now()}`
  fs.writeFileSync(tmpPath, content, 'utf8')
  fs.renameSync(tmpPath, filePath)
}

export const isSecretMcpEntry = (key: string, value: string) =>
  SECRET_KEY_RE.test(key) || CREDENTIAL_URL_RE.test(value)

export const maskSecretValue = (value: string) => {
  const raw = String(value || '')
  if (!raw) return '••••••'
  if (raw.length <= 6) return '••••••'
  const prefix = raw.startsWith('sk-') ? 'sk-' : raw.slice(0, 2)
  const suffix = raw.slice(-3)
  return `${prefix}•••${suffix}`
}

const toKeyValueList = (
  record: Record<string, string>
): InstalledMcpKeyValue[] =>
  Object.entries(record)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, rawValue]) => {
      const value = String(rawValue ?? '')
      const secret = isSecretMcpEntry(key, value)
      return {
        key,
        value: secret ? '' : value,
        secret,
        maskedPreview: secret ? maskSecretValue(value) : '',
      }
    })

const resolveKeyValueRecord = (
  inputs: McpKeyValueInput[] | null | undefined,
  existing: Record<string, string>
): Record<string, string> => {
  if (!inputs) return {}
  const result: Record<string, string> = {}
  for (const item of inputs) {
    const key = String(item?.key ?? '').trim()
    if (!key) continue
    const rawValue = item.value ?? ''
    if (
      item.keepExistingSecret &&
      !rawValue.trim() &&
      Object.prototype.hasOwnProperty.call(existing, key)
    ) {
      result[key] = existing[key]
      continue
    }
    result[key] = rawValue
  }
  return result
}

const sanitizeArgs = (args: string[] | null | undefined): string[] =>
  Array.isArray(args)
    ? args.map((arg) => String(arg ?? '')).filter((arg) => arg.length > 0)
    : []

const validateName = (raw: string): string => {
  const name = String(raw || '').trim()
  if (!name || name.length > 80 || !NAME_RE.test(name)) {
    throw new UserInputError(
      '服务名称仅允许字母、数字、点(.)、下划线(_)和短横线(-)，长度 1~80'
    )
  }
  return name
}

const validateAgent = (raw: string): LocalMcpAgent => {
  const agent = String(raw || '')
    .trim()
    .toLowerCase() as LocalMcpAgent
  if (!VALID_AGENTS.has(agent)) {
    throw new UserInputError(`不支持的本地 Agent：${raw}`)
  }
  return agent
}

const validateTransport = (
  agent: LocalMcpAgent,
  raw: string
): LocalMcpTransport => {
  const t = String(raw || '')
    .trim()
    .toLowerCase() as LocalMcpTransport
  if (!VALID_TRANSPORTS.has(t)) {
    throw new UserInputError(`不支持的传输方式：${raw}`)
  }
  if (agent === 'codex' && t !== 'stdio') return 'http'
  return t
}

const validateEndpoint = ({
  transport,
  command,
  url,
}: {
  transport: LocalMcpTransport
  command: string
  url: string
}) => {
  if (transport === 'stdio') {
    if (!command.trim()) {
      throw new UserInputError('stdio 模式必须填写启动命令 (command)')
    }
    return
  }
  const trimmed = url.trim()
  if (!trimmed) {
    throw new UserInputError('HTTP / SSE 模式必须填写服务地址 (url)')
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new UserInputError('服务地址必须是合法的 http:// 或 https:// URL')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new UserInputError('服务地址仅支持 http:// 或 https:// 协议')
  }
}

const unquoteString = (raw: string): string => {
  const trimmed = raw.trim()
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed) as string
    } catch {
      return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')
    }
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'")
  }
  return trimmed
}

const stripInlineComment = (line: string): string => {
  let inSingle = false
  let inDouble = false
  let escaped = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (inDouble) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inDouble = false
      continue
    }
    if (inSingle) {
      if (ch === "'") inSingle = false
      continue
    }
    if (ch === '"') inDouble = true
    else if (ch === "'") inSingle = true
    else if (ch === '#') return line.slice(0, i).trimEnd()
  }
  return line
}

const splitTopLevelComma = (inner: string): string[] => {
  const parts: string[] = []
  let current = ''
  let inSingle = false
  let inDouble = false
  let escaped = false
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i]
    if (inDouble) {
      current += ch
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inDouble = false
      continue
    }
    if (inSingle) {
      current += ch
      if (ch === "'") inSingle = false
      continue
    }
    if (ch === '"') {
      inDouble = true
      current += ch
    } else if (ch === "'") {
      inSingle = true
      current += ch
    } else if (ch === ',') {
      if (current.trim()) parts.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

const parseStringArray = (raw: string): string[] => {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return []
  const inner = trimmed.slice(1, -1).trim()
  if (!inner) return []
  return splitTopLevelComma(inner)
    .map((item) => unquoteString(item))
    .filter((item) => item.length > 0)
}

const parseInlineTable = (raw: string): Record<string, string> => {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return {}
  const inner = trimmed.slice(1, -1).trim()
  if (!inner) return {}
  const record: Record<string, string> = {}
  for (const part of splitTopLevelComma(inner)) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    const key = unquoteString(part.slice(0, eq))
    const val = unquoteString(part.slice(eq + 1))
    if (key) record[key] = val
  }
  return record
}

const formatTomlKey = (key: string) =>
  /^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(key)

const formatTomlString = (value: string) => JSON.stringify(String(value))

const formatYamlString = (value: string) => JSON.stringify(String(value))

/* ========================= Codex (config.toml) ========================= */

type RawMcpEntry = {
  id: string
  name: string
  entryId: string
  agent: LocalMcpAgent
  source: string
  editable: boolean
  enabled: boolean
  transport: LocalMcpTransport
  command: string
  args: string[]
  cwd: string
  url: string
  timeoutMs: number | null
  env: Record<string, string>
  headers: Record<string, string>
  configPath: string
  updatedAt: Date
}

const parseCodexHeader = (
  headerBody: string
): { name: string; sub: '' | 'env' | 'http_headers' | 'headers' } | null => {
  const trimmed = headerBody.trim()
  if (!trimmed.startsWith('mcp_servers.')) return null
  const rest = trimmed.slice('mcp_servers.'.length).trim()
  if (!rest) return null

  const segments: string[] = []
  let i = 0
  while (i < rest.length) {
    while (i < rest.length && /\s/.test(rest[i])) i += 1
    if (i >= rest.length) break
    if (rest[i] === '"' || rest[i] === "'") {
      const quote = rest[i]
      let j = i + 1
      let val = ''
      while (j < rest.length) {
        if (quote === '"' && rest[j] === '\\' && j + 1 < rest.length) {
          val += rest[j + 1]
          j += 2
          continue
        }
        if (rest[j] === quote) break
        val += rest[j]
        j += 1
      }
      if (j >= rest.length) return null
      segments.push(val)
      i = j + 1
    } else {
      let j = i
      while (j < rest.length && rest[j] !== '.' && !/\s/.test(rest[j])) j += 1
      segments.push(rest.slice(i, j))
      i = j
    }
    while (i < rest.length && /\s/.test(rest[i])) i += 1
    if (i < rest.length) {
      if (rest[i] !== '.') return null
      i += 1
    }
  }

  if (segments.length === 1 && segments[0]) {
    return { name: segments[0], sub: '' }
  }
  if (
    segments.length === 2 &&
    segments[0] &&
    (segments[1] === 'env' ||
      segments[1] === 'http_headers' ||
      segments[1] === 'headers')
  ) {
    return { name: segments[0], sub: segments[1] }
  }
  return null
}

const parseCodexMcpEntries = (
  toml: string,
  configPath: string,
  updatedAt: Date
): RawMcpEntry[] => {
  const map = new Map<string, RawMcpEntry>()
  const ensure = (name: string) => {
    let entry = map.get(name)
    if (!entry) {
      entry = {
        id: `codex:${name}`,
        name,
        entryId: name,
        agent: 'codex',
        source: 'Codex 配置',
        editable: true,
        enabled: true,
        transport: 'stdio',
        command: '',
        args: [],
        cwd: '',
        url: '',
        timeoutMs: null,
        env: {},
        headers: {},
        configPath,
        updatedAt,
      }
      map.set(name, entry)
    }
    return entry
  }

  const lines = toml.split(/\r?\n/)
  let active: {
    name: string
    sub: '' | 'env' | 'http_headers' | 'headers'
  } | null = null

  for (let idx = 0; idx < lines.length; idx += 1) {
    const trimmed = lines[idx].trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const sectionMatch = /^\[([^\]]+)\]\s*(?:#.*)?$/.exec(trimmed)
    if (sectionMatch) {
      active = parseCodexHeader(sectionMatch[1])
      if (active) ensure(active.name)
      continue
    }
    if (!active) continue

    const cleaned = stripInlineComment(lines[idx]).trim()
    const eq = cleaned.indexOf('=')
    if (eq === -1) continue
    const key = unquoteString(cleaned.slice(0, eq))
    let rawVal = cleaned.slice(eq + 1).trim()

    if (rawVal.startsWith('[') && !rawVal.endsWith(']')) {
      const buf = [rawVal]
      while (idx + 1 < lines.length) {
        idx += 1
        const nextClean = stripInlineComment(lines[idx]).trim()
        if (!nextClean) continue
        buf.push(nextClean)
        if (nextClean.includes(']')) break
      }
      rawVal = buf.join(' ')
    }

    const entry = ensure(active.name)
    if (active.sub === 'env') {
      entry.env[key] = unquoteString(rawVal)
      continue
    }
    if (active.sub === 'http_headers' || active.sub === 'headers') {
      entry.headers[key] = unquoteString(rawVal)
      continue
    }

    if (key === 'command') {
      entry.command = unquoteString(rawVal)
    } else if (key === 'args') {
      entry.args = parseStringArray(rawVal)
    } else if (key === 'cwd') {
      entry.cwd = unquoteString(rawVal)
    } else if (key === 'url') {
      entry.url = unquoteString(rawVal)
      entry.transport = 'http'
    } else if (key === 'enabled') {
      entry.enabled = rawVal === 'true'
    } else if (key === 'startup_timeout_sec') {
      const num = Number(rawVal)
      if (Number.isFinite(num) && num > 0) {
        entry.timeoutMs = Math.round(num * 1000)
      }
    } else if (key === 'env' && rawVal.startsWith('{')) {
      Object.assign(entry.env, parseInlineTable(rawVal))
    } else if (
      (key === 'http_headers' || key === 'headers') &&
      rawVal.startsWith('{')
    ) {
      Object.assign(entry.headers, parseInlineTable(rawVal))
    }
  }

  for (const entry of map.values()) {
    if (entry.url && !entry.command) entry.transport = 'http'
    else entry.transport = 'stdio'
  }

  return [...map.values()]
}

const renderCodexMcpBlock = (entry: {
  name: string
  enabled: boolean
  transport: LocalMcpTransport
  command: string
  args: string[]
  cwd: string
  url: string
  timeoutMs: number | null
  env: Record<string, string>
  headers: Record<string, string>
}): string => {
  const headerName = formatTomlKey(entry.name)
  const lines: string[] = [`[mcp_servers.${headerName}]`]
  if (entry.transport === 'stdio') {
    lines.push(`command = ${formatTomlString(entry.command)}`)
    lines.push(`args = [${entry.args.map(formatTomlString).join(', ')}]`)
    if (entry.cwd.trim()) {
      lines.push(`cwd = ${formatTomlString(entry.cwd.trim())}`)
    }
  } else {
    lines.push(`url = ${formatTomlString(entry.url.trim())}`)
  }
  if (!entry.enabled) {
    lines.push('enabled = false')
  } else {
    lines.push('enabled = true')
  }
  if (entry.timeoutMs && entry.timeoutMs > 0) {
    const sec = Math.max(1, Math.round(entry.timeoutMs / 1000))
    lines.push(`startup_timeout_sec = ${sec}`)
  }

  const envEntries = Object.entries(entry.env)
  if (envEntries.length > 0) {
    lines.push('')
    lines.push(`[mcp_servers.${headerName}.env]`)
    for (const [k, v] of envEntries) {
      lines.push(`${formatTomlKey(k)} = ${formatTomlString(v)}`)
    }
  }

  const headerEntries = Object.entries(entry.headers)
  if (headerEntries.length > 0) {
    lines.push('')
    lines.push(`[mcp_servers.${headerName}.http_headers]`)
    for (const [k, v] of headerEntries) {
      lines.push(`${formatTomlKey(k)} = ${formatTomlString(v)}`)
    }
  }

  return lines.join('\n')
}

const rewriteCodexConfig = (
  toml: string,
  targetNames: Set<string>,
  replacementBlock: string | null
): string => {
  const lines = toml ? toml.split(/\r?\n/) : []
  const ranges: Array<{ start: number; end: number }> = []
  let inTarget = false
  let rangeStart = -1

  const flush = (endIdx: number) => {
    if (inTarget) {
      ranges.push({ start: rangeStart, end: endIdx })
      inTarget = false
      rangeStart = -1
    }
  }

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    const sectionMatch = /^\[([^\]]+)\]\s*(?:#.*)?$/.exec(trimmed)
    if (sectionMatch) {
      const parsed = parseCodexHeader(sectionMatch[1])
      const matches = Boolean(parsed && targetNames.has(parsed.name))
      if (matches && !inTarget) {
        inTarget = true
        rangeStart = i
      } else if (!matches && inTarget) {
        flush(i)
      }
    }
  }
  flush(lines.length)

  if (ranges.length === 0) {
    if (!replacementBlock) return toml
    const trimmedEnd = toml.replace(/\s*$/, '')
    return trimmedEnd
      ? `${trimmedEnd}\n\n${replacementBlock}\n`
      : `${replacementBlock}\n`
  }

  const insertAt = ranges[0].start
  const out: string[] = []
  let cursor = 0
  let inserted = false
  for (const r of ranges) {
    if (cursor < r.start) {
      out.push(...lines.slice(cursor, r.start))
    }
    if (!inserted && replacementBlock) {
      out.push(...replacementBlock.split('\n'), '')
      inserted = true
    }
    cursor = r.end
  }
  if (cursor < lines.length) {
    out.push(...lines.slice(cursor))
  }
  if (!inserted && replacementBlock) {
    out.push('', ...replacementBlock.split('\n'))
  }
  // Tidy trailing empty line at splice site without altering unrelated content
  if (!replacementBlock && insertAt > 0) {
    while (
      out.length > 0 &&
      insertAt < out.length &&
      out[insertAt].trim() === '' &&
      out[insertAt - 1].trim() === ''
    ) {
      out.splice(insertAt, 1)
    }
  }
  return `${out.join('\n').replace(/\n{3,}$/g, '\n')}\n`.replace(/^\n+$/, '')
}

/* ========================= DSH (cordis.patch.yml) ========================= */

type YamlSpan = {
  start: number
  end: number
  lines: string[]
}

const splitTopLevelYamlEntries = (lines: string[]): YamlSpan[] => {
  const spans: YamlSpan[] = []
  let currentStart = -1
  for (let i = 0; i < lines.length; i += 1) {
    if (/^-\s/.test(lines[i])) {
      if (currentStart !== -1) {
        spans.push({
          start: currentStart,
          end: i,
          lines: lines.slice(currentStart, i),
        })
      }
      currentStart = i
    }
  }
  if (currentStart !== -1) {
    spans.push({
      start: currentStart,
      end: lines.length,
      lines: lines.slice(currentStart),
    })
  }
  return spans
}

const splitInsertItems = (entryLines: string[]): YamlSpan[] => {
  const insertLineIdx = entryLines.findIndex((line) =>
    /^-\s+insert:\s*$/.test(line)
  )
  if (insertLineIdx === -1) return []
  const items: YamlSpan[] = []
  let itemIndent = -1
  let start = -1

  for (let i = insertLineIdx + 1; i < entryLines.length; i += 1) {
    const line = entryLines[i]
    const match = /^( +)-\s+/.exec(line)
    if (!match) continue
    const indent = match[1].length
    if (itemIndent === -1) itemIndent = indent
    if (indent === itemIndent) {
      if (start !== -1) {
        items.push({ start, end: i, lines: entryLines.slice(start, i) })
      }
      start = i
    }
  }
  if (start !== -1) {
    items.push({
      start,
      end: entryLines.length,
      lines: entryLines.slice(start),
    })
  }
  return items
}

const parseYamlArgs = (lines: string[], startIdx: number, rawVal: string) => {
  const trimmed = rawVal.trim()
  if (trimmed.startsWith('[')) {
    return { args: parseStringArray(trimmed), nextIdx: startIdx }
  }
  if (trimmed) {
    return { args: [unquoteString(trimmed)], nextIdx: startIdx }
  }
  const baseIndent = lines[startIdx].match(/^\s*/)?.[0].length ?? 0
  const args: string[] = []
  let idx = startIdx
  while (idx + 1 < lines.length) {
    const nextLine = lines[idx + 1]
    if (!nextLine.trim() || nextLine.trim().startsWith('#')) {
      idx += 1
      continue
    }
    const nextIndent = nextLine.match(/^\s*/)?.[0].length ?? 0
    if (nextIndent < baseIndent) break
    const m = /^\s*-\s+(.*)$/.exec(nextLine)
    if (!m) break
    args.push(unquoteString(m[1].trim()))
    idx += 1
  }
  return { args, nextIdx: idx }
}

const parseYamlStringMap = (
  lines: string[],
  startIdx: number
): { map: Record<string, string>; nextIdx: number } => {
  const baseIndent = lines[startIdx].match(/^\s*/)?.[0].length ?? 0
  const map: Record<string, string> = {}
  let idx = startIdx
  while (idx + 1 < lines.length) {
    const nextLine = lines[idx + 1]
    if (!nextLine.trim() || nextLine.trim().startsWith('#')) {
      idx += 1
      continue
    }
    const nextIndent = nextLine.match(/^\s*/)?.[0].length ?? 0
    if (nextIndent <= baseIndent) break
    const kv = /^\s*([^:#][^:]*):\s*(.*)$/.exec(nextLine)
    if (kv) {
      map[unquoteString(kv[1].trim())] = unquoteString(
        stripInlineComment(kv[2]).trim()
      )
    }
    idx += 1
  }
  return { map, nextIdx: idx }
}

const parseDshInsertItem = (
  itemLines: string[],
  configPath: string,
  updatedAt: Date,
  disabledOverrides: Map<string, boolean>
): RawMcpEntry | null => {
  const joined = itemLines.join('\n')
  if (!joined.includes('@deepseek-ai/dsh-mcp-client')) return null

  let entryId = ''
  let disabled = false
  let hasExplicitDisabled = false
  let serverName = ''
  let transport: LocalMcpTransport = 'stdio'
  let command = ''
  let args: string[] = []
  let cwd = ''
  let url = ''
  let timeoutMs: number | null = null
  let env: Record<string, string> = {}
  let headers: Record<string, string> = {}

  let inConfig = false
  let configIndent = 0

  for (let i = 0; i < itemLines.length; i += 1) {
    const raw = itemLines[i]
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const indent = raw.match(/^\s*/)?.[0].length ?? 0
    if (inConfig && indent <= configIndent && !/^config:/.test(trimmed)) {
      inConfig = false
    }

    if (!inConfig) {
      const idMatch = /^(?:-\s+)?id:\s*(.+)$/.exec(trimmed)
      if (idMatch && !entryId) {
        entryId = unquoteString(stripInlineComment(idMatch[1]).trim())
        continue
      }
      const disMatch = /^disabled:\s*(true|false)\b/.exec(trimmed)
      if (disMatch) {
        disabled = disMatch[1] === 'true'
        hasExplicitDisabled = true
        continue
      }
      const cfgMatch = /^config:\s*$/.exec(trimmed)
      if (cfgMatch) {
        inConfig = true
        configIndent = indent
        continue
      }
      continue
    }

    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(trimmed)
    if (!kv) continue
    const key = kv[1]
    const val = stripInlineComment(kv[2]).trim()

    if (key === 'serverName') {
      serverName = unquoteString(val)
    } else if (key === 'transport') {
      const t = unquoteString(val).toLowerCase()
      if (VALID_TRANSPORTS.has(t as LocalMcpTransport)) {
        transport = t as LocalMcpTransport
      }
    } else if (key === 'command') {
      command = unquoteString(val)
    } else if (key === 'args') {
      const parsed = parseYamlArgs(itemLines, i, val)
      args = parsed.args
      i = parsed.nextIdx
    } else if (key === 'cwd') {
      cwd = unquoteString(val)
    } else if (key === 'url') {
      url = unquoteString(val)
    } else if (key === 'toolCallTimeoutMs') {
      const num = Number(val)
      if (Number.isFinite(num) && num > 0) timeoutMs = Math.round(num)
    } else if (key === 'env') {
      if (val && val.startsWith('{')) {
        env = parseInlineTable(val.replace(/:/g, '='))
      } else {
        const parsed = parseYamlStringMap(itemLines, i)
        env = parsed.map
        i = parsed.nextIdx
      }
    } else if (key === 'headers') {
      const parsed = parseYamlStringMap(itemLines, i)
      headers = parsed.map
      i = parsed.nextIdx
    }
  }

  if (!entryId) return null
  const overrideDisabled = disabledOverrides.get(entryId)
  const effectiveDisabled =
    overrideDisabled !== undefined
      ? overrideDisabled
      : hasExplicitDisabled
        ? disabled
        : false

  const name = serverName || entryId.replace(/^mcp-/, '')
  if (url && !command && transport === 'stdio') {
    transport = 'streamable-http'
  }

  return {
    id: `dsh:${entryId}`,
    name,
    entryId,
    agent: 'dsh',
    source: 'DSH desktop 配置',
    editable: true,
    enabled: !effectiveDisabled,
    transport,
    command,
    args,
    cwd,
    url,
    timeoutMs,
    env,
    headers,
    configPath,
    updatedAt,
  }
}

const collectDshDisabledOverrides = (spans: YamlSpan[]) => {
  const overrides = new Map<string, boolean>()
  const overrideIndices = new Map<string, number[]>()

  spans.forEach((span, idx) => {
    if (/^-\s+insert:\s*$/.test(span.lines[0].trim())) return
    const nonComment = span.lines
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
    const idLine = /^-\s+id:\s*(.+)$/.exec(nonComment[0] || '')
    if (!idLine) return
    const entryId = unquoteString(stripInlineComment(idLine[1]).trim())
    const disLine = nonComment.find((l) =>
      /^disabled:\s*(true|false)\b/.test(l)
    )
    if (!disLine) return
    const val = /^disabled:\s*(true|false)\b/.exec(disLine)?.[1] === 'true'
    overrides.set(entryId, val)
    if (nonComment.length === 2) {
      const list = overrideIndices.get(entryId) || []
      list.push(idx)
      overrideIndices.set(entryId, list)
    }
  })

  return { overrides, overrideIndices }
}

const parseDshMcpEntries = (
  yml: string,
  configPath: string,
  updatedAt: Date
): RawMcpEntry[] => {
  if (!yml.trim()) return []
  const lines = yml.split(/\r?\n/)
  const spans = splitTopLevelYamlEntries(lines)
  const { overrides } = collectDshDisabledOverrides(spans)
  const entries: RawMcpEntry[] = []

  for (const span of spans) {
    if (!/^-\s+insert:\s*$/.test(span.lines[0].trim())) continue
    const items = splitInsertItems(span.lines)
    for (const item of items) {
      const parsed = parseDshInsertItem(
        item.lines,
        configPath,
        updatedAt,
        overrides
      )
      if (parsed) entries.push(parsed)
    }
  }

  return entries
}

const renderDshInsertItem = (entry: {
  entryId: string
  name: string
  enabled: boolean
  transport: LocalMcpTransport
  command: string
  args: string[]
  cwd: string
  url: string
  timeoutMs: number | null
  env: Record<string, string>
  headers: Record<string, string>
}): string[] => {
  const lines = [
    `    - id: ${entry.entryId}`,
    `      name: '@deepseek-ai/dsh-mcp-client'`,
  ]
  if (!entry.enabled) {
    lines.push('      disabled: true')
  }
  lines.push('      config:')
  lines.push(`        serverName: ${formatYamlString(entry.name)}`)
  const dshTransport =
    entry.transport === 'http' ? 'streamable-http' : entry.transport
  lines.push(`        transport: ${formatYamlString(dshTransport)}`)
  if (dshTransport === 'stdio') {
    lines.push(`        command: ${formatYamlString(entry.command)}`)
    lines.push(
      `        args: [ ${entry.args.map(formatYamlString).join(', ')} ]`
    )
    if (entry.cwd.trim()) {
      lines.push(`        cwd: ${formatYamlString(entry.cwd.trim())}`)
    }
  } else {
    lines.push(`        url: ${formatYamlString(entry.url.trim())}`)
  }
  if (entry.timeoutMs && entry.timeoutMs > 0) {
    lines.push(`        toolCallTimeoutMs: ${Math.round(entry.timeoutMs)}`)
  }
  const envEntries = Object.entries(entry.env)
  if (envEntries.length > 0) {
    lines.push('        env:')
    for (const [k, v] of envEntries) {
      lines.push(`          ${k}: ${formatYamlString(v)}`)
    }
  }
  const headerEntries = Object.entries(entry.headers)
  if (headerEntries.length > 0) {
    lines.push('        headers:')
    for (const [k, v] of headerEntries) {
      lines.push(`          ${k}: ${formatYamlString(v)}`)
    }
  }
  return lines
}

const rewriteDshPatch = (
  yml: string,
  targetEntryId: string,
  replacementItemLines: string[] | null
): string => {
  const lines = yml ? yml.split(/\r?\n/) : []
  const spans = splitTopLevelYamlEntries(lines)
  const { overrideIndices } = collectDshDisabledOverrides(spans)
  const dropSpanIndices = new Set(overrideIndices.get(targetEntryId) || [])

  let found = false
  const out: string[] = []
  if (spans.length > 0 && spans[0].start > 0) {
    out.push(...lines.slice(0, spans[0].start))
  } else if (spans.length === 0 && lines.length > 0) {
    out.push(...lines)
  }

  spans.forEach((span, idx) => {
    if (dropSpanIndices.has(idx)) return

    if (!/^-\s+insert:\s*$/.test(span.lines[0].trim())) {
      out.push(...span.lines)
      return
    }

    const items = splitInsertItems(span.lines)
    const matchIdx = items.findIndex((item) => {
      const idLine = item.lines.find((l) => /^\s*(?:-\s+)?id:\s*/.test(l))
      if (!idLine) return false
      const parsedId = unquoteString(
        stripInlineComment(idLine.replace(/^\s*(?:-\s+)?id:\s*/, '')).trim()
      )
      return parsedId === targetEntryId
    })

    if (matchIdx === -1) {
      out.push(...span.lines)
      return
    }

    found = true
    if (items.length === 1 && !replacementItemLines) {
      // Remove the entire `- insert:` block when deleting its sole MCP item
      return
    }

    const targetItem = items[matchIdx]
    out.push(...span.lines.slice(0, targetItem.start))
    if (replacementItemLines) {
      out.push(...replacementItemLines)
    }
    out.push(...span.lines.slice(targetItem.end))
  })

  if (!found && replacementItemLines) {
    while (out.length > 0 && out[out.length - 1].trim() === '') out.pop()
    if (out.length > 0) out.push('')
    out.push('- insert:', ...replacementItemLines)
  }

  return `${out.join('\n').replace(/\n+$/g, '')}\n`
}

/* ========================= AGY (mcp_config.json) ========================= */

const readJsonObject = (filePath: string): Record<string, unknown> => {
  const raw = readText(filePath)
  if (!raw.trim()) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

const toStringMap = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined || v === null) continue
    out[k] = String(v)
  }
  return out
}

const parseAgyMcpFile = ({
  filePath,
  idPrefix,
  source,
  editable,
}: {
  filePath: string
  idPrefix: string
  source: string
  editable: boolean
}): RawMcpEntry[] => {
  if (!exists(filePath)) return []
  const root = readJsonObject(filePath)
  const servers =
    root.mcpServers &&
    typeof root.mcpServers === 'object' &&
    !Array.isArray(root.mcpServers)
      ? (root.mcpServers as Record<string, unknown>)
      : null
  if (!servers) return []

  const updatedAt = readMtime(filePath)
  const entries: RawMcpEntry[] = []
  for (const [name, rawDef] of Object.entries(servers)) {
    if (!rawDef || typeof rawDef !== 'object' || Array.isArray(rawDef)) continue
    const def = rawDef as Record<string, unknown>
    const url = String(def.serverUrl ?? def.url ?? def.httpUrl ?? '').trim()
    const command = String(def.command ?? '').trim()
    const rawType = String(def.type ?? '')
      .trim()
      .toLowerCase()
    const transport: LocalMcpTransport = url
      ? rawType === 'sse'
        ? 'sse'
        : 'streamable-http'
      : 'stdio'
    const args = Array.isArray(def.args)
      ? def.args.map((a) => String(a ?? ''))
      : []
    const timeoutRaw = Number(def.timeout)
    entries.push({
      id: `${idPrefix}:${name}`,
      name,
      entryId: name,
      agent: 'agy',
      source,
      editable,
      enabled: def.disabled !== true && def.enabled !== false,
      transport,
      command,
      args,
      cwd: String(def.cwd ?? '').trim(),
      url,
      timeoutMs:
        Number.isFinite(timeoutRaw) && timeoutRaw > 0
          ? Math.round(timeoutRaw)
          : null,
      env: toStringMap(def.env),
      headers: toStringMap(def.headers ?? def.httpHeaders),
      configPath: filePath,
      updatedAt,
    })
  }

  return entries
}

const collectAgyRawEntries = (config: McpScanConfig): RawMcpEntry[] => {
  const entries = [
    ...parseAgyMcpFile({
      filePath: config.agyMcpConfigPath,
      idPrefix: 'agy:user',
      source: 'AGY 用户配置',
      editable: true,
    }),
  ]

  if (
    path.resolve(config.agyAltMcpConfigPath) !==
    path.resolve(config.agyMcpConfigPath)
  ) {
    entries.push(
      ...parseAgyMcpFile({
        filePath: config.agyAltMcpConfigPath,
        idPrefix: 'agy:config',
        source: 'AGY 全局配置',
        editable: true,
      })
    )
  }

  if (isDirectory(config.agyPluginsRoot)) {
    let pluginDirs: fs.Dirent[] = []
    try {
      pluginDirs = fs.readdirSync(config.agyPluginsRoot, {
        withFileTypes: true,
      })
    } catch {
      pluginDirs = []
    }
    for (const dirent of pluginDirs) {
      if (dirent.name.startsWith('.')) continue
      if (!dirent.isDirectory() && !dirent.isSymbolicLink()) continue
      const pluginMcpPath = path.join(
        config.agyPluginsRoot,
        dirent.name,
        'mcp_config.json'
      )
      entries.push(
        ...parseAgyMcpFile({
          filePath: pluginMcpPath,
          idPrefix: `agy:plugin:${dirent.name}`,
          source: `插件内置（${dirent.name}）`,
          editable: false,
        })
      )
    }
  }

  return entries
}

const buildAgyServerObject = (entry: {
  enabled: boolean
  transport: LocalMcpTransport
  command: string
  args: string[]
  cwd: string
  url: string
  timeoutMs: number | null
  env: Record<string, string>
  headers: Record<string, string>
}) => {
  const obj: Record<string, unknown> = {}
  if (entry.transport === 'stdio') {
    obj.command = entry.command
    obj.args = entry.args
    if (entry.cwd.trim()) obj.cwd = entry.cwd.trim()
  } else {
    obj.serverUrl = entry.url.trim()
    if (entry.transport === 'sse') obj.type = 'sse'
  }
  if (!entry.enabled) obj.disabled = true
  if (entry.timeoutMs && entry.timeoutMs > 0) {
    obj.timeout = Math.round(entry.timeoutMs)
  }
  if (Object.keys(entry.env).length > 0) obj.env = entry.env
  if (Object.keys(entry.headers).length > 0) obj.headers = entry.headers
  return obj
}

/* ========================= Public API ========================= */

const collectRawEntries = (config: McpScanConfig): RawMcpEntry[] => {
  const codexToml = readText(config.codexConfigPath)
  const codexEntries = codexToml
    ? parseCodexMcpEntries(
        codexToml,
        config.codexConfigPath,
        readMtime(config.codexConfigPath)
      )
    : []

  const dshYml = readText(config.dshPatchPath)
  const dshEntries = dshYml
    ? parseDshMcpEntries(
        dshYml,
        config.dshPatchPath,
        readMtime(config.dshPatchPath)
      )
    : []

  const agyEntries = collectAgyRawEntries(config)

  return [...codexEntries, ...dshEntries, ...agyEntries].sort((a, b) => {
    const order = AGENT_ORDER[a.agent] - AGENT_ORDER[b.agent]
    if (order !== 0) return order
    if (a.editable !== b.editable) return a.editable ? -1 : 1
    return a.name.localeCompare(b.name)
  })
}

const toPublicServer = (entry: RawMcpEntry): InstalledMcpServer => ({
  id: entry.id,
  name: entry.name,
  entryId: entry.entryId,
  agent: entry.agent,
  source: entry.source,
  editable: entry.editable,
  enabled: entry.enabled,
  transport: entry.transport,
  command: entry.command,
  args: entry.args,
  cwd: entry.cwd,
  url: entry.url,
  timeoutMs: entry.timeoutMs,
  env: toKeyValueList(entry.env),
  headers: toKeyValueList(entry.headers),
  configPath: entry.configPath,
  updatedAt: entry.updatedAt,
})

export const collectInstalledMcpServers = (
  config: McpScanConfig = defaultMcpScanConfig()
): InstalledMcpServer[] => collectRawEntries(config).map(toPublicServer)

export const saveLocalMcpServer = (
  input: SaveLocalMcpServerInput,
  config: McpScanConfig = defaultMcpScanConfig()
): { server: InstalledMcpServer; message: string } => {
  const existingAll = collectRawEntries(config)
  const editingId = String(input.id || '').trim() || null
  const existing = editingId
    ? existingAll.find((item) => item.id === editingId)
    : null

  if (editingId && !existing) {
    throw new UserInputError('未找到要编辑的 MCP 服务')
  }
  if (existing && !existing.editable) {
    throw new UserInputError('插件内置 MCP 为只读配置，请通过对应插件管理')
  }

  const agent = existing ? existing.agent : validateAgent(input.agent)
  const name = validateName(input.name)
  const transport = validateTransport(agent, input.transport)
  const command = String(input.command ?? '').trim()
  const args = sanitizeArgs(input.args)
  const cwd = String(input.cwd ?? '').trim()
  const url = String(input.url ?? '').trim()
  const enabled = input.enabled !== false
  const timeoutMs =
    typeof input.timeoutMs === 'number' &&
    Number.isFinite(input.timeoutMs) &&
    input.timeoutMs > 0
      ? Math.round(input.timeoutMs)
      : null

  validateEndpoint({ transport, command, url })

  const env = resolveKeyValueRecord(input.env, existing?.env || {})
  const headers = resolveKeyValueRecord(input.headers, existing?.headers || {})

  if (agent === 'codex') {
    const duplicate = existingAll.find(
      (item) =>
        item.agent === 'codex' && item.name === name && item.id !== existing?.id
    )
    if (duplicate) {
      throw new UserInputError(`Codex 中已存在同名 MCP：${name}`)
    }
    const toml = readText(config.codexConfigPath)
    const block = renderCodexMcpBlock({
      name,
      enabled,
      transport,
      command,
      args,
      cwd,
      url,
      timeoutMs,
      env,
      headers,
    })
    const targets = new Set<string>([name])
    if (existing) targets.add(existing.name)
    writeFileWithBackup(
      config.codexConfigPath,
      rewriteCodexConfig(toml, targets, block)
    )
    const refreshed = collectInstalledMcpServers(config).find(
      (item) => item.id === `codex:${name}`
    )
    if (!refreshed) {
      throw new UserInputError('写入 Codex MCP 配置后未能回读校验')
    }
    return {
      server: refreshed,
      message: existing
        ? `已更新 Codex MCP「${name}」（已自动备份原配置）`
        : `已新增 Codex MCP「${name}」（已自动备份原配置）`,
    }
  }

  if (agent === 'dsh') {
    const entryId = existing ? existing.entryId : `mcp-${name}`
    if (!existing) {
      const duplicate = existingAll.find(
        (item) =>
          item.agent === 'dsh' &&
          (item.entryId === entryId || item.name === name)
      )
      if (duplicate) {
        throw new UserInputError(`DSH 中已存在同名 MCP：${name}`)
      }
    }
    const yml = readText(config.dshPatchPath)
    const itemLines = renderDshInsertItem({
      entryId,
      name,
      enabled,
      transport,
      command,
      args,
      cwd,
      url,
      timeoutMs,
      env,
      headers,
    })
    writeFileWithBackup(
      config.dshPatchPath,
      rewriteDshPatch(yml, entryId, itemLines)
    )
    const refreshed = collectInstalledMcpServers(config).find(
      (item) => item.id === `dsh:${entryId}`
    )
    if (!refreshed) {
      throw new UserInputError('写入 DSH MCP 配置后未能回读校验')
    }
    return {
      server: refreshed,
      message: existing
        ? `已更新 DSH MCP「${name}」（已自动备份原配置）`
        : `已新增 DSH MCP「${name}」（已自动备份原配置）`,
    }
  }

  // AGY JSON
  const targetFile = existing ? existing.configPath : config.agyMcpConfigPath
  const idPrefix = existing
    ? existing.id.slice(0, existing.id.lastIndexOf(':'))
    : 'agy:user'
  const duplicate = existingAll.find(
    (item) =>
      item.agent === 'agy' &&
      item.configPath === targetFile &&
      item.name === name &&
      item.id !== existing?.id
  )
  if (duplicate) {
    throw new UserInputError(`AGY 中已存在同名 MCP：${name}`)
  }

  const root = readJsonObject(targetFile)
  const servers =
    root.mcpServers &&
    typeof root.mcpServers === 'object' &&
    !Array.isArray(root.mcpServers)
      ? { ...(root.mcpServers as Record<string, unknown>) }
      : {}
  if (existing && existing.name !== name) {
    delete servers[existing.name]
  }
  servers[name] = buildAgyServerObject({
    enabled,
    transport,
    command,
    args,
    cwd,
    url,
    timeoutMs,
    env,
    headers,
  })
  const nextJson = `${JSON.stringify({ ...root, mcpServers: servers }, null, 2)}\n`
  writeFileWithBackup(targetFile, nextJson)

  const refreshed = collectInstalledMcpServers(config).find(
    (item) => item.id === `${idPrefix}:${name}`
  )
  if (!refreshed) {
    throw new UserInputError('写入 AGY MCP 配置后未能回读校验')
  }
  return {
    server: refreshed,
    message: existing
      ? `已更新 AGY MCP「${name}」（已自动备份原配置）`
      : `已新增 AGY MCP「${name}」（已自动备份原配置）`,
  }
}

export const toggleLocalMcpServer = (
  { id, enabled }: { id: string; enabled: boolean },
  config: McpScanConfig = defaultMcpScanConfig()
): { server: InstalledMcpServer; message: string } => {
  const existing = collectRawEntries(config).find((item) => item.id === id)
  if (!existing) throw new UserInputError('MCP 服务不存在')
  if (!existing.editable) {
    throw new UserInputError('插件内置 MCP 为只读配置，无法直接启停')
  }

  return saveLocalMcpServer(
    {
      id: existing.id,
      agent: existing.agent,
      name: existing.name,
      enabled,
      transport: existing.transport,
      command: existing.command,
      args: existing.args,
      cwd: existing.cwd,
      url: existing.url,
      timeoutMs: existing.timeoutMs,
      env: Object.entries(existing.env).map(([key, value]) => ({
        key,
        value: isSecretMcpEntry(key, value) ? '' : value,
        keepExistingSecret: isSecretMcpEntry(key, value),
      })),
      headers: Object.entries(existing.headers).map(([key, value]) => ({
        key,
        value: isSecretMcpEntry(key, value) ? '' : value,
        keepExistingSecret: isSecretMcpEntry(key, value),
      })),
    },
    config
  )
}

export const deleteLocalMcpServer = (
  { id }: { id: string },
  config: McpScanConfig = defaultMcpScanConfig()
): { id: string; message: string } => {
  const existing = collectRawEntries(config).find((item) => item.id === id)
  if (!existing) throw new UserInputError('MCP 服务不存在')
  if (!existing.editable) {
    throw new UserInputError('插件内置 MCP 为只读配置，无法删除')
  }

  if (existing.agent === 'codex') {
    const toml = readText(config.codexConfigPath)
    writeFileWithBackup(
      config.codexConfigPath,
      rewriteCodexConfig(toml, new Set([existing.name]), null)
    )
    return {
      id: existing.id,
      message: `已删除 Codex MCP「${existing.name}」（已自动备份原配置）`,
    }
  }

  if (existing.agent === 'dsh') {
    const yml = readText(config.dshPatchPath)
    writeFileWithBackup(
      config.dshPatchPath,
      rewriteDshPatch(yml, existing.entryId, null)
    )
    return {
      id: existing.id,
      message: `已删除 DSH MCP「${existing.name}」（已自动备份原配置）`,
    }
  }

  const root = readJsonObject(existing.configPath)
  const servers =
    root.mcpServers &&
    typeof root.mcpServers === 'object' &&
    !Array.isArray(root.mcpServers)
      ? { ...(root.mcpServers as Record<string, unknown>) }
      : {}
  delete servers[existing.name]
  writeFileWithBackup(
    existing.configPath,
    `${JSON.stringify({ ...root, mcpServers: servers }, null, 2)}\n`
  )
  return {
    id: existing.id,
    message: `已删除 AGY MCP「${existing.name}」（已自动备份原配置）`,
  }
}

const AGENT_SHORT_LABELS: Record<LocalMcpAgent, string> = {
  codex: 'Codex',
  dsh: 'DSH',
  agy: 'AGY',
}

export const syncLocalMcpServer = (
  {
    id,
    targetAgent,
    targetName,
  }: {
    id: string
    targetAgent: string
    targetName?: string | null
  },
  config: McpScanConfig = defaultMcpScanConfig()
): { server: InstalledMcpServer; message: string } => {
  const source = collectRawEntries(config).find((item) => item.id === id)
  if (!source) throw new UserInputError('未找到要同步的源 MCP 服务')

  const destAgent = validateAgent(targetAgent)
  const destName = validateName(targetName || source.name)
  if (source.agent === destAgent && source.name === destName) {
    throw new UserInputError('目标 Agent 与名称与源配置相同，无需同步')
  }

  const destTransport: LocalMcpTransport =
    source.transport === 'stdio'
      ? 'stdio'
      : destAgent === 'codex'
        ? 'http'
        : source.transport === 'http'
          ? 'streamable-http'
          : source.transport

  const saved = saveLocalMcpServer(
    {
      agent: destAgent,
      name: destName,
      enabled: source.enabled,
      transport: destTransport,
      command: source.command,
      args: source.args,
      cwd: source.cwd,
      url: source.url,
      timeoutMs: source.timeoutMs,
      env: Object.entries(source.env).map(([key, value]) => ({ key, value })),
      headers: Object.entries(source.headers).map(([key, value]) => ({
        key,
        value,
      })),
    },
    config
  )

  return {
    server: saved.server,
    message: `已将「${source.name}」同步到 ${AGENT_SHORT_LABELS[destAgent]}（${destName}，已自动备份原配置）`,
  }
}

const findExecutableInPath = (command: string, cwd?: string): string | null => {
  const trimmed = command.trim()
  if (!trimmed) return null

  const isPathLike =
    path.isAbsolute(trimmed) || trimmed.includes('/') || trimmed.includes('\\')
  if (isPathLike) {
    const candidate =
      path.isAbsolute(trimmed) || !cwd ? trimmed : path.resolve(cwd, trimmed)
    try {
      fs.accessSync(candidate, fs.constants.X_OK)
      return candidate
    } catch {
      return null
    }
  }

  const envPath = process.env.PATH || ''
  for (const dir of envPath.split(path.delimiter)) {
    if (!dir) continue
    const candidate = path.join(dir, trimmed)
    try {
      fs.accessSync(candidate, fs.constants.X_OK)
      return candidate
    } catch {
      // continue scanning PATH
    }
  }
  return null
}

const PROBE_TIMEOUT_MS = 5_000

export const testLocalMcpServer = async (
  { id }: { id: string },
  config: McpScanConfig = defaultMcpScanConfig()
): Promise<TestLocalMcpServerResult> => {
  const entry = collectRawEntries(config).find((item) => item.id === id)
  if (!entry) throw new UserInputError('MCP 服务不存在')

  const startedAt = Date.now()
  if (entry.transport === 'stdio') {
    if (entry.cwd && !isDirectory(entry.cwd)) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        summary: '工作目录不存在',
        detail: `目录不可访问：${entry.cwd}`,
      }
    }
    const resolved = findExecutableInPath(entry.command, entry.cwd)
    if (!resolved) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        summary: '未找到可执行命令',
        detail: `无法在 PATH 或指定路径找到可执行文件：${entry.command}`,
      }
    }
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
      summary: '启动命令可执行',
      detail: `已定位可执行文件：${resolved}`,
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS)
  try {
    const response = await fetch(entry.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...entry.headers,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'flock-mcp-probe', version: '1.0.0' },
        },
      }),
      signal: controller.signal,
    })
    const latencyMs = Date.now() - startedAt
    if (response.status >= 200 && response.status < 300) {
      return {
        ok: true,
        latencyMs,
        summary: `连接成功（HTTP ${response.status}）`,
        detail: '端点已响应 MCP initialize 探测请求',
      }
    }
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        latencyMs,
        summary: `鉴权失败（HTTP ${response.status}）`,
        detail: '请检查请求头中的 Token / API Key 是否有效',
      }
    }
    if ([400, 405, 406, 415].includes(response.status)) {
      return {
        ok: true,
        latencyMs,
        summary: `端点可达（HTTP ${response.status}）`,
        detail: '服务在线响应，可能需通过客户端特定传输协议或会话参数握手',
      }
    }
    return {
      ok: false,
      latencyMs,
      summary: `服务返回异常（HTTP ${response.status}）`,
      detail: response.statusText || '请检查远程 MCP 服务运行状态',
    }
  } catch (error) {
    const latencyMs = Date.now() - startedAt
    const aborted =
      error instanceof Error &&
      (error.name === 'AbortError' || /abort/i.test(error.message))
    return {
      ok: false,
      latencyMs,
      summary: aborted ? '连接超时（5s）' : '网络或连接异常',
      detail: aborted
        ? '在 5 秒内未收到目标 MCP 端点响应'
        : error instanceof Error
          ? error.message
          : '请检查地址、代理或本机网络',
    }
  } finally {
    clearTimeout(timer)
  }
}
