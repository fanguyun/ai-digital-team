export const ACTION_REGISTRY_STORAGE_KEY = 'pdt.actionRegistry.v1'
export const ACTION_REGISTRY_EVENT = 'pdt:action-registry-changed'

export const BUILTIN_ACTIONS = [
  {
    id: 'fix',
    alias: '修',
    extraAliases: [],
    label: '修复问题闭环',
    description: '方案确认 → Worktree 实现自测 → 验收合并',
    kind: 'dispatch',
    agentSlug: 'software-engineer-agent',
    mode: 'plan',
    readOnly: false,
    pinned: true,
    defaultTitle: '修复当前项目问题',
    acceptance:
      '先确认方案，隔离实现并运行目标测试与 Lint，交付 Diff 与风险说明。',
  },
  {
    id: 'review',
    alias: '审',
    extraAliases: [],
    label: '代码变更审查',
    description: '只读审查改动与风险，输出分级问题清单',
    kind: 'dispatch',
    agentSlug: 'qa-security-engineer-agent',
    mode: 'auto',
    readOnly: true,
    pinned: true,
    defaultTitle: '审查当前项目改动并输出分级问题清单',
    acceptance: '按严重性分级列出问题、依据与修复建议，无越界写入。',
  },
  {
    id: 'research',
    alias: '研',
    extraAliases: [],
    label: '资料研究简报',
    description: '只读检索核验来源，输出结构化简报',
    kind: 'dispatch',
    agentSlug: 'research-knowledge-agent',
    mode: 'auto',
    readOnly: true,
    pinned: true,
    defaultTitle: '开展资料调研并输出结构化简报',
    acceptance: '区分事实与推断，附来源依据，无越界写入。',
  },
  {
    id: 'write',
    alias: '写',
    extraAliases: [],
    label: '内容起稿',
    description: '基于已确认事实输出发布或文档草稿',
    kind: 'dispatch',
    agentSlug: 'content-brand-agent',
    mode: 'auto',
    readOnly: true,
    pinned: false,
    defaultTitle: '起草内容初稿',
    acceptance: '结构清晰、符合既定事实，无未经确认的对外发布。',
  },
  {
    id: 'deploy-image',
    alias: '部署',
    extraAliases: ['deploy', '发版'],
    label: 'K8s 镜像部署与校验',
    description: '选预设集群/命名空间/应用 → 二次确认 → 仅更新镜像并校验简报',
    kind: 'runbook',
    runbookKey: 'k8s-deploy-image',
    agentSlug: 'platform-operations-agent',
    mode: 'auto',
    readOnly: false,
    pinned: true,
    defaultTitle: '镜像部署与校验',
    acceptance: '仅更新目标容器镜像，二次确认后校验 rollout 并保留回退镜像。',
  },
  {
    id: 'log-analysis',
    alias: '日志',
    extraAliases: ['logs', '查日志'],
    label: '只读日志分析',
    description: '选预设集群/命名空间/应用，只读采集日志与事件做错误聚类',
    kind: 'runbook',
    runbookKey: 'k8s-log-analysis',
    agentSlug: 'platform-operations-agent',
    mode: 'auto',
    readOnly: true,
    pinned: true,
    defaultTitle: '应用只读日志分析',
    acceptance: '纯只读采集并输出异常聚类与排查建议简报。',
  },
  {
    id: 'health-report',
    alias: '健康',
    extraAliases: ['health', '体检'],
    label: '应用健康简报',
    description: '选预设集群/命名空间/应用，只读巡检副本、重启、资源与事件',
    kind: 'runbook',
    runbookKey: 'k8s-health-report',
    agentSlug: 'platform-operations-agent',
    mode: 'auto',
    readOnly: true,
    pinned: true,
    defaultTitle: '应用健康巡检简报',
    acceptance: '纯只读巡检并输出红/黄/绿健康简报。',
  },
  {
    id: 'actions',
    alias: '待确认',
    extraAliases: ['待处理', '审批', 'actions'],
    label: '待处理收件箱',
    description: '查看并处理待批准、待验收与阻塞事项',
    kind: 'open-actions',
    agentSlug: 'main-agent',
    mode: 'auto',
    readOnly: true,
    pinned: true,
    defaultTitle: '查看待处理收件箱',
    acceptance: '',
  },
]

const emptyPrefs = () => ({ overrides: {}, custom: [] })

const emitChanged = () => {
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function'
  ) {
    window.dispatchEvent(new CustomEvent(ACTION_REGISTRY_EVENT))
  }
}

const normalizeAlias = (value) =>
  String(value || '')
    .trim()
    .replace(/\s+/g, ' ')

export const loadActionRegistryPrefs = () => {
  if (typeof window === 'undefined') return emptyPrefs()
  try {
    const raw = window.localStorage.getItem(ACTION_REGISTRY_STORAGE_KEY)
    if (!raw) return emptyPrefs()
    const parsed = JSON.parse(raw)
    return {
      overrides:
        parsed && typeof parsed.overrides === 'object' && parsed.overrides
          ? parsed.overrides
          : {},
      custom: Array.isArray(parsed?.custom) ? parsed.custom : [],
    }
  } catch {
    return emptyPrefs()
  }
}

export const saveActionRegistryPrefs = (prefs) => {
  const safe = {
    overrides:
      prefs && typeof prefs.overrides === 'object' && prefs.overrides
        ? prefs.overrides
        : {},
    custom: Array.isArray(prefs?.custom) ? prefs.custom : [],
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        ACTION_REGISTRY_STORAGE_KEY,
        JSON.stringify(safe)
      )
    } catch {
      // Ignore storage failures in private browsing.
    }
    emitChanged()
  }
  return safe
}

export const resetActionRegistryPrefs = () => {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(ACTION_REGISTRY_STORAGE_KEY)
    } catch {
      // Ignore storage failures in private browsing.
    }
    emitChanged()
  }
  return emptyPrefs()
}

export const getActionRegistry = (prefs = loadActionRegistryPrefs()) => {
  const overrides = prefs?.overrides || {}
  const builtins = BUILTIN_ACTIONS.map((action) => {
    const override = overrides[action.id] || {}
    const alias = normalizeAlias(override.alias) || action.alias
    return {
      ...action,
      alias,
      pinned:
        typeof override.pinned === 'boolean' ? override.pinned : action.pinned,
      builtin: true,
    }
  })

  const custom = (prefs?.custom || [])
    .filter((item) => item && item.id && normalizeAlias(item.alias))
    .map((item) => ({
      id: String(item.id),
      alias: normalizeAlias(item.alias),
      extraAliases: Array.isArray(item.extraAliases) ? item.extraAliases : [],
      label: String(item.label || item.alias).trim(),
      description: String(item.description || '').trim(),
      kind: 'dispatch',
      agentSlug: String(item.agentSlug || 'main-agent'),
      mode: item.readOnly ? 'auto' : item.mode === 'auto' ? 'auto' : 'plan',
      readOnly: Boolean(item.readOnly),
      pinned: Boolean(item.pinned),
      defaultTitle: String(
        item.defaultTitle || item.label || item.alias
      ).trim(),
      acceptance: String(
        item.acceptance ||
          (item.readOnly
            ? '输出清晰结论与依据，无越界写入。'
            : '先确认方案，改动聚焦目标问题并附自测说明。')
      ).trim(),
      builtin: false,
    }))

  return [...builtins, ...custom]
}

export const getPinnedActions = (prefs = loadActionRegistryPrefs()) =>
  getActionRegistry(prefs).filter((action) => action.pinned)

export const updateActionOverride = (id, patch) => {
  const prefs = loadActionRegistryPrefs()
  const isCustom = prefs.custom.some((item) => item.id === id)
  if (isCustom) {
    return saveActionRegistryPrefs({
      ...prefs,
      custom: prefs.custom.map((item) =>
        item.id === id
          ? {
              ...item,
              ...(patch.alias !== undefined
                ? { alias: normalizeAlias(patch.alias) || item.alias }
                : {}),
              ...(patch.pinned !== undefined
                ? { pinned: Boolean(patch.pinned) }
                : {}),
            }
          : item
      ),
    })
  }
  const previous = prefs.overrides[id] || {}
  return saveActionRegistryPrefs({
    ...prefs,
    overrides: {
      ...prefs.overrides,
      [id]: {
        ...previous,
        ...(patch.alias !== undefined
          ? { alias: normalizeAlias(patch.alias) }
          : {}),
        ...(patch.pinned !== undefined
          ? { pinned: Boolean(patch.pinned) }
          : {}),
      },
    },
  })
}

export const addCustomAction = ({
  alias,
  label,
  description = '',
  agentSlug = 'main-agent',
  readOnly = true,
  pinned = true,
  defaultTitle = '',
  acceptance = '',
}) => {
  const cleanedAlias = normalizeAlias(alias)
  if (!cleanedAlias) throw new Error('请填写短别名')
  const cleanedLabel = String(label || cleanedAlias).trim()
  const prefs = loadActionRegistryPrefs()
  const id = `custom:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const next = {
    id,
    alias: cleanedAlias,
    label: cleanedLabel,
    description: description.trim() || `路由至 ${agentSlug}`,
    agentSlug,
    mode: readOnly ? 'auto' : 'plan',
    readOnly: Boolean(readOnly),
    pinned: Boolean(pinned),
    defaultTitle: defaultTitle.trim() || cleanedLabel,
    acceptance: acceptance.trim(),
  }
  return saveActionRegistryPrefs({
    ...prefs,
    custom: [...prefs.custom, next],
  })
}

export const removeCustomAction = (id) => {
  const prefs = loadActionRegistryPrefs()
  return saveActionRegistryPrefs({
    ...prefs,
    custom: prefs.custom.filter((item) => item.id !== id),
  })
}
