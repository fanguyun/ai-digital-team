import { getActionRegistry } from 'src/lib/actionRegistry'

export const LAUNCHER_ENGINES = [
  { id: 'codex', label: 'Codex' },
  { id: 'deepseek-harness', label: 'DeepSeek Harness' },
  { id: 'antigravity', label: 'Antigravity' },
]

const ENGINE_ALIASES = {
  codex: 'codex',
  dsh: 'deepseek-harness',
  deepseek: 'deepseek-harness',
  'deepseek-harness': 'deepseek-harness',
  antigravity: 'antigravity',
  agy: 'antigravity',
}

const MENTION_PATTERN = /@([^\s@]+)/g

const escapeRegExp = (value) =>
  String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const engineLabelFor = (id) =>
  LAUNCHER_ENGINES.find((item) => item.id === id)?.label || id

export const nextLauncherEngine = (currentId, availableIds) => {
  const list =
    Array.isArray(availableIds) && availableIds.length
      ? availableIds
      : LAUNCHER_ENGINES.map((item) => item.id)
  const index = list.indexOf(currentId)
  return list[(index + 1 + list.length) % list.length]
}

const matchAgentByToken = (token, agents = []) => {
  const lower = token.toLowerCase()
  return (
    agents.find((agent) => agent.slug?.toLowerCase() === lower) ||
    agents.find((agent) => agent.id?.toLowerCase() === lower) ||
    agents.find((agent) => agent.name?.toLowerCase() === lower) ||
    agents.find(
      (agent) =>
        agent.name?.toLowerCase().includes(lower) ||
        agent.en?.toLowerCase().includes(lower) ||
        agent.slug?.toLowerCase().includes(lower)
    ) ||
    null
  )
}

const buildTitle = (text, fallback) => {
  const firstLine = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean)
  if (!firstLine) return fallback
  return firstLine.length > 48 ? `${firstLine.slice(0, 47)}…` : firstLine
}

const matchesExactActionAlias = (input, action) => {
  const lower = input.toLowerCase()
  const aliases = [action.alias, ...(action.extraAliases || [])]
  return aliases.some((alias) => String(alias || '').toLowerCase() === lower)
}

const findPrefixAction = (text, actions) => {
  const candidates = actions
    .filter(
      (action) =>
        (action.kind === 'dispatch' ||
          action.kind === 'workflow' ||
          action.kind === 'runbook') &&
        action.alias
    )
    .flatMap((action) =>
      [action.alias, ...(action.extraAliases || [])]
        .filter(Boolean)
        .map((alias) => ({ action, alias }))
    )
    .sort((a, b) => b.alias.length - a.alias.length)

  for (const { action, alias } of candidates) {
    const pattern = new RegExp(`^${escapeRegExp(alias)}(?:\\s+|$)`, 'i')
    if (pattern.test(text)) {
      return { action, pattern }
    }
  }
  return null
}

export const parseQuickCommand = (
  rawInput,
  {
    agents = [],
    actions = null,
    defaultTool = 'codex',
    overrideTool = null,
  } = {}
) => {
  const trimmed = String(rawInput || '').trim()
  const fallbackTool = overrideTool || defaultTool || 'codex'
  const registry = Array.isArray(actions) ? actions : getActionRegistry()

  if (!trimmed) {
    return {
      kind: 'empty',
      tool: fallbackTool,
      toolLabel: engineLabelFor(fallbackTool),
      agentSlug: 'main-agent',
      agentName: '数字总经理',
      mode: 'plan',
      readOnly: false,
      title: '',
      brief: '',
      acceptance: '',
      reason: '输入指令或点选下方置顶快捷动作',
    }
  }

  const openAction = registry.find(
    (action) =>
      action.kind === 'open-actions' && matchesExactActionAlias(trimmed, action)
  )
  if (openAction) {
    return {
      kind: 'open-actions',
      actionId: openAction.id,
      matchedAlias: openAction.alias,
      label: openAction.label || '打开待处理收件箱',
      reason: `命中「${openAction.alias}」快捷指令`,
      tool: fallbackTool,
      toolLabel: engineLabelFor(fallbackTool),
    }
  }

  let explicitEngine = null
  let matchedAgent = null
  const remaining = trimmed
    .replace(MENTION_PATTERN, (full, token) => {
      const lower = token.toLowerCase()
      if (ENGINE_ALIASES[lower]) {
        explicitEngine = ENGINE_ALIASES[lower]
        return ' '
      }
      const agent = matchAgentByToken(token, agents)
      if (agent) {
        matchedAgent = agent
        return ' '
      }
      return full
    })
    .replace(/\s+/g, ' ')
    .trim()

  const prefixMatch = findPrefixAction(remaining, registry)
  const matchedAction = prefixMatch?.action || null
  const body = prefixMatch
    ? remaining.replace(prefixMatch.pattern, '').trim()
    : remaining

  if (matchedAction?.kind === 'runbook') {
    return {
      kind: 'runbook',
      actionId: matchedAction.id,
      runbookKey: matchedAction.runbookKey,
      label: matchedAction.label,
      matchedAlias: matchedAction.alias,
      readOnly: Boolean(matchedAction.readOnly),
      rawArgs: body,
      agentSlug: matchedAction.agentSlug || 'platform-operations-agent',
      agentName: matchedAction.label,
      tool: fallbackTool,
      toolLabel: engineLabelFor(fallbackTool),
      reason: `命中运维场景「${matchedAction.label}」· ${matchedAction.readOnly ? '只读检查' : '预检后二次确认'}`,
    }
  }

  if (matchedAction?.kind === 'workflow') {
    const wfTool =
      explicitEngine ||
      overrideTool ||
      matchedAction.defaultTool ||
      defaultTool ||
      'codex'
    const wfToolLabel = engineLabelFor(wfTool)
    const wfDefaultTitle = matchedAction.defaultTitle || matchedAction.label
    const stepCount = Number(matchedAction.stepCount || 0)
    return {
      kind: 'workflow',
      actionId: matchedAction.id,
      templateKey: matchedAction.templateKey,
      templateName: matchedAction.label,
      stepCount,
      matchedAlias: matchedAction.alias,
      explicitEngine,
      tool: wfTool,
      toolLabel: wfToolLabel,
      agentSlug: matchedAction.agentSlug || 'main-agent',
      agentName: matchedAction.label,
      mode: 'workflow',
      readOnly: true,
      title: buildTitle(body, wfDefaultTitle),
      brief: body || wfDefaultTitle,
      acceptance: `完成「${matchedAction.label}」全部步骤并输出结构化结果。`,
      reason: `命中自定义工作流「${matchedAction.label}」${stepCount ? `（共 ${stepCount} 步）` : ''}`,
    }
  }

  const agentSlug = matchedAgent
    ? matchedAgent.slug
    : matchedAction
      ? matchedAction.agentSlug
      : 'main-agent'
  const agentFromManifest = agents.find((agent) => agent.slug === agentSlug)
  const agentName = matchedAgent?.name || agentFromManifest?.name || agentSlug
  const mode = matchedAction ? matchedAction.mode : 'plan'
  const readOnly = matchedAction ? Boolean(matchedAction.readOnly) : false
  const tool = explicitEngine || fallbackTool
  const toolLabel = engineLabelFor(tool)
  const defaultTitle = matchedAction
    ? matchedAction.defaultTitle
    : '协助处理当前任务'
  const title = buildTitle(body, defaultTitle)
  const brief = body || defaultTitle
  const acceptance =
    matchedAction?.acceptance ||
    (readOnly
      ? '输出清晰结论与依据，无越界写入。'
      : '改动聚焦目标问题，附自测结果与回滚说明。')

  const reasons = []
  if (matchedAgent) reasons.push(`显式指定岗位「${agentName}」`)
  else if (matchedAction)
    reasons.push(
      `命中「${matchedAction.alias}」· ${matchedAction.readOnly ? '只读分析' : '先出方案确认后写入'}`
    )
  else reasons.push('默认由数字总经理先出方案')
  if (explicitEngine) reasons.push(`显式指定引擎 ${toolLabel}`)

  return {
    kind: 'dispatch',
    actionId: matchedAction?.id || null,
    matchedAlias: matchedAction?.alias || null,
    explicitEngine,
    tool,
    toolLabel,
    agentSlug,
    agentName,
    mode,
    readOnly,
    title,
    brief,
    acceptance,
    reason: reasons.join(' · '),
  }
}
