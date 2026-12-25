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
    const primary = parsed.cleaned || msgText
    return {
      isRunningPlaceholder: false,
      runningLabel: '',
      primaryMarkdown: primary,
      reportMarkdown: null,
      routingMeta: parsed.routingMeta,
      artifacts: parsed.artifacts,
      copyText: primary,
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
    const primary = fallbackParsed.cleaned || msgText
    return {
      isRunningPlaceholder: false,
      runningLabel: '',
      primaryMarkdown: primary,
      reportMarkdown: null,
      routingMeta: fallbackParsed.routingMeta,
      artifacts: fallbackParsed.artifacts,
      copyText: primary,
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
