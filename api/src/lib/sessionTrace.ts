import { readFile } from 'node:fs/promises'

import {
  extractAntigravityUserText,
  findAntigravityTranscriptFile,
  unquoteAntigravityArg,
} from './antigravitySessions'
import {
  findCodexSessionFile,
  findDshSessionFile,
  readThreadMessages,
  stripSystemReminders,
} from './roleEvaluationSessions'
import { readZstdText } from './zstdLines'

export { stripSystemReminders }

export type SessionTraceSource = 'dsh' | 'codex' | 'antigravity' | 'none'

export type SessionTraceMessage = {
  role: 'user' | 'assistant'
  content: string
  createdAt: Date
  step?: number
}

export type SessionTraceTool = {
  name: string
  detail: string
  result: string
  resultTruncated: boolean
  redacted: boolean
  createdAt: Date
  step?: number
}

export type SessionTurnTrace = {
  turn?: number
  source: SessionTraceSource
  messages: SessionTraceMessage[]
  tools: SessionTraceTool[]
  truncated: boolean
}

export type SessionReference = {
  sessionId: string
  turn?: number
  platform?: SessionTraceSource
}

export type TraceLimits = {
  messages?: number
  tools?: number
  messageChars?: number
  toolChars?: number
}

const MESSAGE_MAX = 8_000
const TOOL_TEXT_MAX = 200
const DEFAULT_MESSAGE_LIMIT = 40
const DEFAULT_TOOL_LIMIT = 80

const sliceTail = <T>(items: T[], limit: number) =>
  items.length > limit ? (limit > 0 ? items.slice(-limit) : []) : items

/** 命中这些词的参数/结果不回显，避免把密钥类内容渲染到页面上 */
const SENSITIVE_PATTERN =
  /(\.env\b|secret|token|password|passwd|credential|api[-_]?key)/i

/** 运行时注入的元信息会以 user/message 形式落进会话，展示时跳过 */
const HARNESS_META_MESSAGE = /^Time sampled while preparing turn/

/** Codex CLI / DSH 会把指令与环境块注入成用户消息，不是真实需求 */
const CODEX_INJECTED = /^#\s*AGENTS\.md instructions|<INSTRUCTIONS>/
const INJECTED_USER_PREFIX =
  /^(?:<environment_context>|<permissions\b|<collaboration_mode>|The following is the Codex agent history|Time sampled while preparing turn|<system-reminder>)/i

export const isInjectedUserMessage = (role: string, content: string) => {
  if (role !== 'user') return false
  const trimmed = content.trim()
  if (!trimmed) return false
  const cleaned = stripSystemReminders(trimmed)
  if (!cleaned) return true
  return CODEX_INJECTED.test(cleaned) || INJECTED_USER_PREFIX.test(cleaned)
}

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}…` : text

const numeric = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

const turnOf = (value: unknown) => {
  if (typeof value === 'number' && Number.isInteger(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value)
  return undefined
}

/**
 * 运行记录的 externalReference 有四种形态：
 * - `task:<runId>:<sessionId>`        团队任务派发（captureSession 补写会话 id）
 * - `dsh-task:<uuid>:<turn>`          DeepSeek Harness 会话同步，按轮次一条运行
 * - `codex-task:<id>:<turnKey>`       Codex 会话同步
 * - `agy-task:<conversationId>:<turn>` Antigravity 会话同步，按轮次一条运行
 * 解析不出来时返回空 sessionId，调用方按「没有会话记录」处理。
 */
export const parseSessionReference = (
  reference: string | null | undefined
): SessionReference => {
  const raw = (reference || '').trim()
  if (!raw) return { sessionId: '' }

  const parts = raw.split(':')
  const prefix = parts[0]

  if (prefix === 'task' && parts.length >= 3) {
    return { sessionId: parts.slice(2).join(':'), turn: turnOf(parts[1]) }
  }
  if (prefix === 'dsh-task' && parts.length >= 2 && parts[1]) {
    return { sessionId: parts[1], turn: turnOf(parts[2]), platform: 'dsh' }
  }
  if (prefix === 'codex-task' && parts.length >= 2 && parts[1]) {
    return { sessionId: parts[1], turn: turnOf(parts[2]), platform: 'codex' }
  }
  if (prefix === 'agy-task' && parts.length >= 2 && parts[1]) {
    return {
      sessionId: parts[1],
      turn: turnOf(parts[2]),
      platform: 'antigravity',
    }
  }
  return { sessionId: '' }
}

const textBlocks = (content: unknown, types: string[]) => {
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  return content
    .filter(
      (block): block is { type?: string; text: string } =>
        Boolean(block) && typeof block === 'object' && 'text' in block
    )
    .filter((block) => typeof block.text === 'string')
    .filter((block) => !block.type || types.includes(block.type))
    .map((block) => block.text)
    .join('\n')
    .trim()
}

const firstLine = (text: string) =>
  text
    .split(/\r?\n/)
    .find((line) => line.trim())
    ?.trim() ?? ''

const parseArguments = (raw: unknown): Record<string, unknown> | null => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  if (typeof raw !== 'string') return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

const ARGUMENT_KEYS: Record<string, string[]> = {
  bash: ['command', 'description'],
  read: ['path', 'file_path'],
  write: ['path', 'file_path'],
  edit: ['path', 'file_path'],
  read_file: ['Path', 'path'],
  write_file: ['Path', 'path'],
  edit_file: ['Path', 'path'],
  run_command: ['toolSummary', 'CommandLine', 'command'],
}

/** 工具调用只留一行「在做什么」，不搬运完整参数 */
export const describeToolCall = (name: string, rawArguments: unknown) => {
  const args = parseArguments(rawArguments)
  if (!args) return ''
  const preferred = ARGUMENT_KEYS[name] ?? [
    'command',
    'CommandLine',
    'path',
    'Path',
    'file_path',
    'query',
    'url',
    'pattern',
    'description',
    'toolSummary',
  ]
  for (const key of [...preferred, ...Object.keys(args)]) {
    const value = unquoteAntigravityArg(args[key])
    if (value) return firstLine(value)
  }
  return ''
}

const looksSensitive = (...values: string[]) =>
  values.some((value) => Boolean(value) && SENSITIVE_PATTERN.test(value))

const recordTime = (record: Record<string, unknown>) => {
  const raw = record.time ?? record.timestamp ?? record.created_at
  const stamp =
    typeof raw === 'number'
      ? new Date(raw)
      : typeof raw === 'string'
        ? new Date(raw)
        : new Date()
  return Number.isNaN(stamp.getTime()) ? new Date() : stamp
}

type DshRecord = {
  type?: unknown
  time?: unknown
  timestamp?: unknown
  data?: Record<string, unknown>
}

/**
 * 解析 DeepSeek Harness 会话记录，按轮次取出「这一轮发生了什么」：
 * 用户的纯文本需求、助手的可见文本（丢弃 reasoning 块）、工具调用与结果摘要。
 */
export const parseDshTrace = (
  lines: Iterable<string>,
  turn?: number,
  limits: TraceLimits = {}
): SessionTurnTrace => {
  const messageLimit = limits.messages ?? DEFAULT_MESSAGE_LIMIT
  const toolLimit = limits.tools ?? DEFAULT_TOOL_LIMIT
  const messageChars = limits.messageChars ?? MESSAGE_MAX
  const toolChars = limits.toolChars ?? TOOL_TEXT_MAX

  const messages: SessionTraceMessage[] = []
  const tools: SessionTraceTool[] = []
  const calls = new Map<string, SessionTraceTool>()
  let currentTurn: number | undefined

  const inTurn = (recordTurn: number | undefined) => {
    if (turn === undefined) return true
    return recordTurn === turn
  }

  for (const line of lines) {
    if (!line.trim()) continue
    let record: DshRecord
    try {
      record = JSON.parse(line) as DshRecord
    } catch {
      continue
    }
    if (!record || typeof record !== 'object') continue

    const data = (record.data || {}) as Record<string, unknown>
    const explicitTurn = numeric(data.turn)
    if (record.type === 'turn/start' && explicitTurn !== undefined) {
      currentTurn = explicitTurn
    }
    if (!inTurn(explicitTurn ?? currentTurn)) continue

    const createdAt = recordTime(record as Record<string, unknown>)
    const step = numeric(data.step)

    if (record.type === 'user/message') {
      const text = stripSystemReminders(textBlocks(data.content, ['text']))
      if (!text || HARNESS_META_MESSAGE.test(text)) continue
      messages.push({
        role: 'user',
        content: clip(text, messageChars),
        createdAt,
        step,
      })
      continue
    }

    if (record.type === 'assistant/message') {
      const message = (data.message || {}) as Record<string, unknown>
      // 只取可见文本：reasoning 块是模型内部推理，不进执行过程
      const text = textBlocks(message.content, ['text'])
      if (!text) continue
      messages.push({
        role: 'assistant',
        content: clip(text, messageChars),
        createdAt,
        step,
      })
      continue
    }

    if (record.type === 'tool/call') {
      const name =
        typeof data.name === 'string' && data.name.trim() ? data.name : 'tool'
      const rawArguments =
        typeof data.arguments === 'string'
          ? data.arguments
          : JSON.stringify(data.arguments ?? '')
      const redacted = looksSensitive(name, rawArguments)
      const tool: SessionTraceTool = {
        name,
        detail: redacted
          ? '已隐藏内容'
          : clip(describeToolCall(name, data.arguments), toolChars),
        result: '',
        resultTruncated: false,
        redacted,
        createdAt,
        step,
      }
      tools.push(tool)
      const callId = data.callId
      if (typeof callId === 'string') calls.set(callId, tool)
      continue
    }

    if (record.type === 'tool/result') {
      const message = (data.message || {}) as Record<string, unknown>
      const callId =
        (typeof data.callId === 'string' && data.callId) ||
        (typeof message.toolCallId === 'string' && message.toolCallId) ||
        (typeof data.toolCallId === 'string' && data.toolCallId)
      const tool = callId ? calls.get(callId) : undefined
      if (!tool) continue
      const text = textBlocks(message.content, ['text'])
      if (!text) continue
      // 只看调用参数判断敏感性：结果里出现 .env 之类的文件名是正常输出
      tool.result =
        tool.redacted === true ? '已隐藏内容' : clip(firstLine(text), toolChars)
      tool.resultTruncated = text.length > toolChars
    }
  }

  const truncated = messages.length > messageLimit || tools.length > toolLimit
  return {
    turn,
    source: 'dsh',
    messages: sliceTail(messages, messageLimit),
    tools: sliceTail(tools, toolLimit),
    truncated,
  }
}

const firstMeaningfulLine = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(
      (line) =>
        Boolean(line) &&
        !line.startsWith('Created At:') &&
        !line.startsWith('Completed At:')
    ) ?? ''

/**
 * 解析 Antigravity transcript.jsonl，按轮次取出用户需求、助手可见文本（丢弃 thinking）与脱敏工具调用。
 */
export const parseAntigravityTrace = (
  lines: Iterable<string>,
  turn?: number,
  limits: TraceLimits = {}
): SessionTurnTrace => {
  const messageLimit = limits.messages ?? DEFAULT_MESSAGE_LIMIT
  const toolLimit = limits.tools ?? DEFAULT_TOOL_LIMIT
  const messageChars = limits.messageChars ?? MESSAGE_MAX
  const toolChars = limits.toolChars ?? TOOL_TEXT_MAX

  const messages: SessionTraceMessage[] = []
  const tools: SessionTraceTool[] = []
  const pendingTools: SessionTraceTool[] = []
  let currentTurn = 0

  const inTurn = () => turn === undefined || currentTurn === turn

  for (const line of lines) {
    if (!line.trim()) continue
    let record: Record<string, unknown>
    try {
      record = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    if (!record || typeof record !== 'object') continue

    const createdAt = recordTime(record)
    const step = numeric(record.step_index)

    if (record.type === 'USER_INPUT') {
      currentTurn += 1
      pendingTools.length = 0
      if (!inTurn()) continue
      const text = extractAntigravityUserText(record.content)
      if (!text) continue
      messages.push({
        role: 'user',
        content: clip(text, messageChars),
        createdAt,
        step,
      })
      continue
    }

    if (!inTurn()) continue

    if (record.type === 'PLANNER_RESPONSE') {
      if (Array.isArray(record.tool_calls)) {
        for (const rawCall of record.tool_calls) {
          if (!rawCall || typeof rawCall !== 'object') continue
          const call = rawCall as { name?: unknown; args?: unknown }
          const name =
            typeof call.name === 'string' && call.name.trim()
              ? call.name.trim()
              : 'tool'
          const rawArgs =
            typeof call.args === 'string'
              ? call.args
              : JSON.stringify(call.args ?? '')
          const redacted = looksSensitive(name, rawArgs)
          const tool: SessionTraceTool = {
            name,
            detail: redacted
              ? '已隐藏内容'
              : clip(describeToolCall(name, call.args), toolChars),
            result: '',
            resultTruncated: false,
            redacted,
            createdAt,
            step,
          }
          tools.push(tool)
          pendingTools.push(tool)
        }
      }

      const content =
        typeof record.content === 'string' ? record.content.trim() : ''
      if (content) {
        messages.push({
          role: 'assistant',
          content: clip(content, messageChars),
          createdAt,
          step,
        })
      }
      continue
    }

    if (record.type === 'GENERIC' && pendingTools.length > 0) {
      const tool = pendingTools.shift()
      if (!tool) continue
      const text = typeof record.content === 'string' ? record.content : ''
      const lineText = firstMeaningfulLine(text)
      if (!lineText) continue
      tool.result = tool.redacted ? '已隐藏内容' : clip(lineText, toolChars)
      tool.resultTruncated = lineText.length > toolChars
    }
  }

  const truncated = messages.length > messageLimit || tools.length > toolLimit
  return {
    turn,
    source: 'antigravity',
    messages: sliceTail(messages, messageLimit),
    tools: sliceTail(tools, toolLimit),
    truncated,
  }
}

const emptyTrace = (source: SessionTraceSource): SessionTurnTrace => ({
  source,
  messages: [],
  tools: [],
  truncated: false,
})

const traceSource = (tool: string | null | undefined): SessionTraceSource =>
  tool === 'deepseek-harness'
    ? 'dsh'
    : tool === 'codex'
      ? 'codex'
      : tool === 'antigravity'
        ? 'antigravity'
        : 'none'

const FULL_THREAD_MESSAGE_LIMIT = 120
const FULL_THREAD_TOOL_LIMIT = 160

/**
 * 解析 Codex `rollout-*.jsonl` 会话记录：消息 + 工具调用与结果摘要。
 */
export const parseCodexTrace = (
  lines: Iterable<string>,
  limits: TraceLimits = {}
): SessionTurnTrace => {
  const messageLimit = limits.messages ?? FULL_THREAD_MESSAGE_LIMIT
  const toolLimit = limits.tools ?? FULL_THREAD_TOOL_LIMIT
  const messageChars = limits.messageChars ?? MESSAGE_MAX
  const toolChars = limits.toolChars ?? TOOL_TEXT_MAX

  const messages: SessionTraceMessage[] = []
  const tools: SessionTraceTool[] = []
  const calls = new Map<string, SessionTraceTool>()

  for (const line of lines) {
    if (!line.trim()) continue
    let record: Record<string, unknown>
    try {
      record = JSON.parse(line) as Record<string, unknown>
    } catch {
      continue
    }
    if (!record || record.type !== 'response_item') continue
    const payload = (record.payload || {}) as Record<string, unknown>
    const payloadType = typeof payload.type === 'string' ? payload.type : ''
    const createdAt = recordTime(record)

    if (payloadType === 'message') {
      const role = payload.role
      if (role !== 'user' && role !== 'assistant') continue
      const content = stripSystemReminders(
        textBlocks(payload.content, ['input_text', 'output_text', 'text'])
      )
      if (!content || isInjectedUserMessage(role, content)) continue
      messages.push({
        role,
        content: clip(content, messageChars),
        createdAt,
      })
      continue
    }

    if (payloadType === 'function_call' || payloadType === 'custom_tool_call') {
      const name = typeof payload.name === 'string' ? payload.name : 'tool'
      const rawArgs = payload.arguments ?? payload.input
      const detail = describeToolCall(name, rawArgs)
      const redacted = looksSensitive(
        typeof rawArgs === 'string' ? rawArgs : JSON.stringify(rawArgs ?? '')
      )
      const entry: SessionTraceTool = {
        name,
        detail: redacted ? '已隐藏内容' : clip(detail, toolChars),
        result: '',
        resultTruncated: false,
        redacted,
        createdAt,
      }
      tools.push(entry)
      const callId =
        typeof payload.call_id === 'string' ? payload.call_id : undefined
      if (callId) calls.set(callId, entry)
      continue
    }

    if (
      payloadType === 'function_call_output' ||
      payloadType === 'custom_tool_call_output'
    ) {
      const callId =
        typeof payload.call_id === 'string' ? payload.call_id : undefined
      const entry = callId ? calls.get(callId) : undefined
      if (!entry) continue
      const output =
        typeof payload.output === 'string'
          ? payload.output
          : textBlocks(payload.output, ['output_text', 'text'])
      const summary = firstLine(output)
      if (!summary) continue
      entry.result = entry.redacted ? '已隐藏内容' : clip(summary, toolChars)
      entry.resultTruncated = summary.length > toolChars
    }
  }

  const truncated = messages.length > messageLimit || tools.length > toolLimit
  return {
    source: 'codex',
    messages: sliceTail(messages, messageLimit),
    tools: sliceTail(tools, toolLimit),
    truncated,
  }
}

/** 按一条运行记录读取它所属轮次（或全线程）的会话轨迹（读不到时返回空轨迹，不抛错） */
export const readSessionTurnTrace = async ({
  tool,
  sessionId,
  turn,
  projectRoot,
  limits,
  preferFull = false,
}: {
  tool: string | null | undefined
  sessionId: string
  turn?: number
  projectRoot: string
  limits?: TraceLimits
  preferFull?: boolean
}): Promise<SessionTurnTrace> => {
  const source = traceSource(tool)
  if (!sessionId || source === 'none') return emptyTrace(source)

  const resolvedLimits: TraceLimits | undefined =
    limits ??
    (turn === undefined
      ? {
          messages: FULL_THREAD_MESSAGE_LIMIT,
          tools: FULL_THREAD_TOOL_LIMIT,
        }
      : undefined)

  try {
    if (source === 'dsh') {
      const filePath = await findDshSessionFile(sessionId)
      if (!filePath) return emptyTrace('dsh')
      const text = await readZstdText(filePath)
      return parseDshTrace(text.split(/\r?\n/), turn, resolvedLimits)
    }

    if (source === 'antigravity') {
      const filePath = findAntigravityTranscriptFile(sessionId, undefined, {
        preferFull,
      })
      if (!filePath) return emptyTrace('antigravity')
      const text = await readFile(filePath, 'utf8')
      return parseAntigravityTrace(text.split(/\r?\n/), turn, resolvedLimits)
    }

    const codexFile = await findCodexSessionFile(sessionId)
    if (codexFile) {
      const text = await readFile(codexFile, 'utf8')
      return parseCodexTrace(text.split(/\r?\n/), resolvedLimits)
    }

    // Fallback when rollout file cannot be located directly
    const messages = await readThreadMessages({
      tool: 'codex',
      sessionId,
      projectRoot,
      messageChars: resolvedLimits?.messageChars,
    })
    return {
      turn,
      source: 'codex',
      messages: messages
        .filter(
          (message) => !isInjectedUserMessage(message.role, message.content)
        )
        .map((message) => ({
          role: message.role,
          content: clip(
            message.content,
            resolvedLimits?.messageChars ?? MESSAGE_MAX
          ),
          createdAt: message.createdAt,
        })),
      tools: [],
      truncated: false,
    }
  } catch {
    return emptyTrace(source)
  }
}
