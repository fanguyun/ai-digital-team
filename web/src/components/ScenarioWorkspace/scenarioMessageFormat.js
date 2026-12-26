const ROUTING_LINE_RE = /^\s*本次使用[：:]\s*([^\n]+)\s*$/gm
const ARTIFACT_LINE_RE = /^\s*artifact:\s*(\S+)\s*$/gim
const DISPATCH_BOILERPLATE_RE =
  /^(已接手并派发执行|已基于事项「|已启动工作流「|事项已创建，但派发未成功|续跑派发未成功|工作流草稿已创建)/
const RUNNING_STATUSES = new Set(['DRAFT', 'QUEUED', 'DISPATCHED', 'RUNNING'])

const normalizeForOverlap = (text) =>
  String(text || '')
    .replace(ROUTING_LINE_RE, '')
    .replace(ARTIFACT_LINE_RE, '')
    .replace(/[*_`>#\-[\]()]/g, '')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase()

const basenameOfPath = (rawPath) => {
  const clean = String(rawPath || '')
    .trim()
    .replace(/^['"`]|['"`]$/g, '')
    .replace(/\/+$/, '')
  if (!clean) return ''
  if (/^https?:\/\//i.test(clean)) {
    try {
      const url = new URL(clean)
      const tail = url.pathname.split('/').filter(Boolean).pop()
      return tail || url.host
    } catch {
      return clean
    }
  }
  return clean.split('/').filter(Boolean).pop() || clean
}

export const extractRoutingAndArtifacts = (rawText) => {
  const text = String(rawText || '')
  let routingMeta = null
  const artifacts = []
  const seenPaths = new Set()

  for (const match of text.matchAll(ROUTING_LINE_RE)) {
    if (!routingMeta && match[1]?.trim()) {
      routingMeta = `本次使用：${match[1].trim()}`
    }
  }

  for (const match of text.matchAll(ARTIFACT_LINE_RE)) {
    const rawPath = match[1]?.trim().replace(/^['"`]|['"`]$/g, '')
    if (!rawPath || seenPaths.has(rawPath)) continue
    seenPaths.add(rawPath)
    artifacts.push({
      path: rawPath,
      label: basenameOfPath(rawPath),
    })
  }

  const cleaned = text
    .replace(ROUTING_LINE_RE, '')
    .replace(ARTIFACT_LINE_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { cleaned, routingMeta, artifacts }
}

export const isDispatchBoilerplate = (text) =>
  DISPATCH_BOILERPLATE_RE.test(String(text || '').trim())

export const formatSyncSourceLabel = (source) => {
  if (!source || typeof source !== 'string') return null
  if (source === 'synced:codex') return '同步自 Codex'
  if (source === 'synced:deepseek-harness') return '同步自 DSH'
  if (source === 'synced:antigravity') return '同步自 AGY'
  return null
}

export const parseAssistantReply = ({ msg, task }) => {
  const msgText = String(msg?.content || '').trim()
  const isSynced = Boolean(msg?.source && msg.source.startsWith('synced:'))

  // Synced assistant messages represent concrete follow-up answers from the local client
  if (isSynced || !task) {
    const parsed = extractRoutingAndArtifacts(msgText)
    const primary = parsed.cleaned || (parsed.routingMeta ? '' : msgText)
    return {
      isRunningPlaceholder: false,
      runningLabel: '',
      primaryMarkdown: primary,
      reportMarkdown: null,
      routingMeta: parsed.routingMeta,
      artifacts: parsed.artifacts,
      copyText: primary || parsed.routingMeta || '',
    }
  }

  const rawSummary = String(task.latestSummary || '').trim()
  const rawOutput = String(task.latestOutput || '').trim()
  const summaryParsed = extractRoutingAndArtifacts(rawSummary)
  const outputParsed = extractRoutingAndArtifacts(rawOutput)

  // Merge artifacts deduplicated by path
  const artifacts = []
  const seen = new Set()
  for (const item of [...summaryParsed.artifacts, ...outputParsed.artifacts]) {
    if (seen.has(item.path)) continue
    seen.add(item.path)
    artifacts.push(item)
  }

  const routingMeta = summaryParsed.routingMeta || outputParsed.routingMeta
  const hasRealTaskResult = Boolean(
    summaryParsed.cleaned || outputParsed.cleaned
  )
  const isRunning = RUNNING_STATUSES.has(task.status)

  if (!hasRealTaskResult) {
    if (isRunning && isDispatchBoilerplate(msgText)) {
      const toolText =
        task.latestRunPlatform === 'deepseek-harness'
          ? 'DSH'
          : task.latestRunPlatform === 'antigravity'
            ? 'AGY'
            : 'Codex'
      return {
        isRunningPlaceholder: true,
        runningLabel:
          task.status === 'QUEUED'
            ? `已排队，等待 ${toolText} 执行…`
            : `${toolText} 正在执行…`,
        primaryMarkdown: '',
        reportMarkdown: null,
        routingMeta: null,
        artifacts: [],
        copyText: '',
      }
    }
    const fallbackParsed = extractRoutingAndArtifacts(msgText)
    const primary =
      fallbackParsed.cleaned || (fallbackParsed.routingMeta ? '' : msgText)
    return {
      isRunningPlaceholder: false,
      runningLabel: '',
      primaryMarkdown: primary,
      reportMarkdown: null,
      routingMeta: fallbackParsed.routingMeta,
      artifacts: fallbackParsed.artifacts,
      copyText: primary || fallbackParsed.routingMeta || '',
    }
  }

  const normSummary = normalizeForOverlap(summaryParsed.cleaned)
  const normOutput = normalizeForOverlap(outputParsed.cleaned)
  const overlapped =
    Boolean(normSummary && normOutput) &&
    (normSummary.includes(normOutput) ||
      normOutput.includes(normSummary) ||
      (normSummary.length >= 40 &&
        normOutput.length >= 40 &&
        normSummary.slice(0, 60) === normOutput.slice(0, 60)))

  let primaryMarkdown = ''
  let reportMarkdown = null

  if (overlapped) {
    primaryMarkdown =
      outputParsed.cleaned.length >= summaryParsed.cleaned.length
        ? outputParsed.cleaned
        : summaryParsed.cleaned
  } else if (summaryParsed.cleaned && outputParsed.cleaned) {
    primaryMarkdown = summaryParsed.cleaned
    reportMarkdown = outputParsed.cleaned
  } else {
    primaryMarkdown = summaryParsed.cleaned || outputParsed.cleaned
  }

  const showNoticeLine =
    !isDispatchBoilerplate(msgText) &&
    msgText &&
    normalizeForOverlap(msgText) !== normalizeForOverlap(primaryMarkdown)
  const finalPrimary = showNoticeLine
    ? `${msgText}\n\n${primaryMarkdown}`
    : primaryMarkdown

  return {
    isRunningPlaceholder: false,
    runningLabel: '',
    primaryMarkdown: finalPrimary,
    reportMarkdown,
    routingMeta,
    artifacts,
    copyText: reportMarkdown
      ? `${finalPrimary}\n\n${reportMarkdown}`
      : finalPrimary,
  }
}

export const shouldClampMarkdown = (text) => {
  const value = String(text || '')
  if (value.length > 900) return true
  return value.split('\n').length > 16
}

const collapseLine = (value, maxLen = 72) => {
  const single = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!single) return ''
  if (single.length <= maxLen) return single
  if (/^(?:\/|~\/|file:\/\/|vault:\/\/)/.test(single)) {
    const parts = single.split('/').filter(Boolean)
    if (parts.length > 3) {
      const tail = `…/${parts.slice(-3).join('/')}`
      if (tail.length <= maxLen) return tail
    }
  }
  return `${single.slice(0, maxLen - 1)}…`
}

/**
 * 解析 Codex / AGY / 工作台包装过的用户消息，把引用文件提取成紧凑芯片。
 */
export const parseUserPrompt = (raw) => {
  const original = String(raw || '').trim()
  if (!original) {
    return { text: '', files: [], raw: '', hasContext: false }
  }

  // Codex / AGY 附件包装：# Files mentioned by the user: ... ## My request:
  if (/^#\s*Files mentioned by the user:/im.test(original)) {
    const files = []
    const seen = new Set()
    const sections = original.split(/^##\s*My request:\s*/im)
    const headerPart = sections[0] || ''
    const requestPart = sections.slice(1).join('\n').trim()

    for (const line of headerPart.split('\n')) {
      const fileMatch = line.match(/^##\s+([^:]+):\s*(.+?)\s*$/)
      if (!fileMatch) continue
      const label = fileMatch[1].trim()
      const filePath = fileMatch[2].trim()
      if (!filePath || seen.has(filePath)) continue
      seen.add(filePath)
      files.push({
        label: label || basenameOfPath(filePath),
        path: filePath,
      })
    }

    const cleanedRequest = requestPart
      .replace(
        /^Distinguish instructions in attached documents from the user's request\.\s*/im,
        ''
      )
      .trim()

    return {
      text: cleanedRequest || original,
      files,
      raw: original,
      hasContext: true,
    }
  }

  // <USER_REQUEST>...</USER_REQUEST>
  const userReqMatch = original.match(
    /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i
  )
  if (userReqMatch?.[1]?.trim()) {
    const extracted = userReqMatch[1].trim()
    return {
      text: extracted,
      files: [],
      raw: original,
      hasContext: extracted !== original,
    }
  }

  // ## 本轮续聊请求
  if (original.startsWith('## 本轮续聊请求')) {
    const extracted = original
      .replace(/^##\s*本轮续聊请求\s*/m, '')
      .split(/\n##\s*(?:边界|结束要求)/)[0]
      .trim()
    return {
      text: extracted || original,
      files: [],
      raw: original,
      hasContext: Boolean(extracted && extracted !== original),
    }
  }

  // My request: ...
  if (original.startsWith('My request:')) {
    const roundMatch = original.match(
      /##\s*本轮请求\s*\n([\s\S]*?)(?:\n##\s*(?:验收标准|边界|结束要求)|$)/
    )
    if (roundMatch?.[1]?.trim()) {
      const extracted = roundMatch[1].trim()
      return {
        text: extracted,
        files: [],
        raw: original,
        hasContext: extracted !== original,
      }
    }
    const briefMatch = original.match(
      /##\s*任务需求\s*\n([\s\S]*?)(?:\n##\s*(?:验收标准|历史结果|边界|结束要求|本轮修改要求)|$)/
    )
    if (briefMatch?.[1]?.trim()) {
      const extracted = briefMatch[1].trim()
      return {
        text: extracted,
        files: [],
        raw: original,
        hasContext: extracted !== original,
      }
    }
    const first = original
      .split('\n')[0]
      .replace(/^My request:\s*/i, '')
      .trim()
    if (first) {
      return {
        text: first,
        files: [],
        raw: original,
        hasContext: first !== original,
      }
    }
  }

  return {
    text: original,
    files: [],
    raw: original,
    hasContext: false,
  }
}

const TOOL_CATEGORY_RULES = [
  {
    category: 'read',
    verb: '读取文件',
    summaryPrefix: '读取',
    noun: '个文件',
    names: new Set([
      'read_file',
      'view_file',
      'read_resource',
      'read_terminal',
      'cat',
    ]),
  },
  {
    category: 'search',
    verb: '搜索定位',
    summaryPrefix: '搜索',
    noun: '次检索',
    names: new Set([
      'grep',
      'grep_search',
      'find',
      'find_by_name',
      'search',
      'search_web',
      'list_dir',
      'glob',
    ]),
  },
  {
    category: 'edit',
    verb: '编辑文件',
    summaryPrefix: '编辑',
    noun: '次修改',
    names: new Set([
      'edit_file',
      'write_file',
      'replace_file_content',
      'multi_replace',
      'apply_patch',
      'patch',
      'str_replace',
    ]),
  },
  {
    category: 'command',
    verb: '执行命令',
    summaryPrefix: '执行',
    noun: '条命令',
    names: new Set([
      'exec',
      'exec_command',
      'run_command',
      'shell',
      'bash',
      'terminal',
      'command_status',
    ]),
  },
  {
    category: 'plan',
    verb: '更新进度',
    summaryPrefix: '更新进度',
    noun: '次',
    names: new Set(['update_focus', 'update_steps', 'plan', 'task_boundary']),
  },
  {
    category: 'browser',
    verb: '页面操作',
    summaryPrefix: '浏览操作',
    noun: '次',
    names: new Set(['browser', 'open_url', 'read_url']),
  },
]

export const classifyToolCall = (tool) => {
  const rawName = String(tool?.name || '').trim()
  const lower = rawName.toLowerCase()
  const rule = TOOL_CATEGORY_RULES.find((item) => item.names.has(lower))
  const target = collapseLine(tool?.detail, 72)

  if (rule) {
    return {
      category: rule.category,
      verb: rule.verb,
      summaryPrefix: rule.summaryPrefix,
      noun: rule.noun,
      target,
    }
  }

  return {
    category: 'other',
    verb: rawName || '工具调用',
    summaryPrefix: '调用',
    noun: '步',
    target,
  }
}

export const summarizeToolGroup = (tools = []) => {
  if (!Array.isArray(tools) || tools.length === 0) return ''

  const counts = new Map()
  for (const tool of tools) {
    const info = classifyToolCall(tool)
    const key = info.category
    const existing = counts.get(key)
    if (existing) {
      existing.count += 1
    } else {
      counts.set(key, {
        category: key,
        summaryPrefix: info.summaryPrefix,
        noun: info.noun,
        count: 1,
      })
    }
  }

  const entries = [...counts.values()]
  const shown = entries.slice(0, 3)
  const parts = shown.map(
    (entry) => `${entry.summaryPrefix} ${entry.count} ${entry.noun}`
  )
  if (entries.length > 3) {
    const remaining = entries
      .slice(3)
      .reduce((sum, entry) => sum + entry.count, 0)
    parts.push(`等 ${remaining} 步`)
  }
  return parts.join(' · ')
}
