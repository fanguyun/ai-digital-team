import { UserInputError } from '@cedarjs/graphql-server'

export type ScenarioQuickAction = {
  id: string
  label: string
  prompt: string
  kind: string
}

export type ScenarioGuardrailMode = 'NONE' | 'READ_ONLY' | 'REQUIRE_CONFIRM'

export type ScenarioParameter = {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select'
  placeholder: string
  defaultValue: string
  options: string[]
  required: boolean
}

export type ScenarioChainStep = {
  agentSlug: string
  name: string
  goal: string
}

export type ScenarioScheduleFrequency = 'DAILY' | 'WEEKLY' | 'INTERVAL_HOURS'

export type ScenarioSchedule = {
  enabled: boolean
  frequency: ScenarioScheduleFrequency
  hour: number
  minute: number
  weekday: number
  weekdays?: number[]
  intervalHours: number
  skills?: string[]
  prompt: string
  fallbackTool?: string | null
  lastFallbackKey?: string | null
  lastRunAt: string | null
  lastRunKey: string | null
}

export type ScenarioTemplateConfig = {
  guardrailMode: ScenarioGuardrailMode
  confirmNotice: string
  parameters: ScenarioParameter[]
  agentChain: ScenarioChainStep[]
  schedule: ScenarioSchedule | null
}

export const ALLOWED_TOOLS = new Set([
  'codex',
  'deepseek-harness',
  'antigravity',
])
export const ALLOWED_KINDS = new Set([
  'CHAT_AGENT',
  'OPS_K8S',
  'WORKFLOW',
  'AUTOMATION',
])
export const ALLOWED_ICONS = new Set([
  'sparkles',
  'rocket',
  'briefcase',
  'code',
  'bot',
  'terminal',
  'file',
  'calendar',
])
export const ALLOWED_QUICK_ACTION_KINDS = new Set([
  'prompt',
  'k8s-deploy',
  'k8s-logs',
  'k8s-health',
])
export const ALLOWED_SCHEDULE_FREQUENCIES = new Set<ScenarioScheduleFrequency>([
  'DAILY',
  'WEEKLY',
  'INTERVAL_HOURS',
])
export const ALLOWED_GUARDRAIL_MODES = new Set<ScenarioGuardrailMode>([
  'NONE',
  'READ_ONLY',
  'REQUIRE_CONFIRM',
])
export const ALLOWED_PARAM_TYPES = new Set<'text' | 'textarea' | 'select'>([
  'text',
  'textarea',
  'select',
])

export const SCENARIO_KEY_RE = /^[a-z0-9][a-z0-9-]{1,47}$/
export const PARAM_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/
export const THREAD_SUB_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/

export const FALLBACK_RETRYABLE_RE =
  /RemainQuota|UnlimitedQuota|insufficient_quota|quota\s*(?:exceeded|exhausted)|额度已?用尽|余额不足|packy_api_error|\b401\b|\b403\b|\b429\b|unauthorized|invalid_api_key|rate[_ ]?limit|too many requests|timed?\s*out|ETIMEDOUT|ECONNRESET|ECONNREFUSED|fetch failed|\b50[234]\b|bad gateway|service unavailable/i

export const isFallbackRetryableFailure = (
  summary: string | null | undefined
): boolean => {
  const text = String(summary || '').trim()
  if (!text) return false
  return FALLBACK_RETRYABLE_RE.test(text)
}

export const clampInt = (
  value: unknown,
  min: number,
  max: number,
  fallback: number
) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(Math.max(Math.round(num), min), max)
}

export const safeTrim = (value: unknown, max: number) => {
  const raw = typeof value === 'string' ? value.trim() : ''
  return raw.slice(0, max)
}

export const defaultTemplateConfig = (): ScenarioTemplateConfig => ({
  guardrailMode: 'NONE',
  confirmNotice: '',
  parameters: [],
  agentChain: [],
  schedule: null,
})

export const BUILTIN_SCENARIOS: ReadonlyArray<{
  key: string
  name: string
  description: string
  greeting: string
  placeholder: string
  icon: string
  kind: string
  agentSlug: string
  defaultTool: string
  workflowTemplateKey: string | null
  systemPrompt: string
  quickActions: ScenarioQuickAction[]
  readOnly: boolean
  sortOrder: number
}> = [
  {
    key: 'main-chat',
    name: '主聊天',
    description: '数字总机 · 自由对话与跨岗位调度',
    greeting:
      '你好，直接告诉我你想推进的事，我会结合当前上下文并路由给合适的数字员工持续执行。',
    placeholder: '先帮我拆解今天最重要的两件事并给出行动计划',
    icon: 'sparkles',
    kind: 'CHAT_AGENT',
    agentSlug: 'main-agent',
    defaultTool: 'codex',
    workflowTemplateKey: null,
    systemPrompt:
      '作为数字团队总机（Main Agent），请结合上下文拆解目标、明确假设，优先给出可执行、可验证的结果。',
    quickActions: [
      {
        id: 'main-today',
        label: '梳理今日重点',
        prompt:
          '请结合当前工作区状态，帮我梳理今天最值得优先推进的 3 件事及执行顺序。',
        kind: 'prompt',
      },
      {
        id: 'main-plan',
        label: '跨岗位方案评估',
        prompt:
          '请从产品、工程与风险三个视角评估我接下来想推进的需求，先列出关键假设和最小可行方案。',
        kind: 'prompt',
      },
      {
        id: 'main-todo',
        label: '整理本周待办',
        prompt:
          '请帮我整理本周待办清单，区分高优先级、可延后项与需要人工确认的事项。',
        kind: 'prompt',
      },
    ],
    readOnly: false,
    sortOrder: 10,
  },
  {
    key: 'k8s-ops',
    name: '运维助手（K8s）',
    description: '镜像部署校验、只读日志分析与健康简报',
    greeting:
      '你好，可以直接在对话里排查集群与服务问题，或点击右侧快捷执行打开 K8s 镜像部署、只读日志分析与健康简报。',
    placeholder: '帮我分析线上服务最近异常重启的常见排查顺序',
    icon: 'rocket',
    kind: 'OPS_K8S',
    agentSlug: 'platform-operations-agent',
    defaultTool: 'codex',
    workflowTemplateKey: null,
    systemPrompt:
      '作为平台与运维工程师，请默认只做只读诊断与风险提示；涉及镜像更新、重启或配置变更时，必须输出目标环境、完整命令、影响范围与回滚方案，等待人工确认。',
    quickActions: [
      {
        id: 'ops-deploy',
        label: '镜像部署与校验',
        prompt: '',
        kind: 'k8s-deploy',
      },
      {
        id: 'ops-logs',
        label: '只读日志分析',
        prompt: '',
        kind: 'k8s-logs',
      },
      {
        id: 'ops-health',
        label: '应用健康简报',
        prompt: '',
        kind: 'k8s-health',
      },
    ],
    readOnly: true,
    sortOrder: 20,
  },
  {
    key: 'project-briefing',
    name: '项目简报',
    description: '跟进项目进展、风险与交付汇总',
    greeting: '你好，想先了解哪个项目的进展？',
    placeholder: '先帮我看下 ai-digital-team 这周的进展',
    icon: 'briefcase',
    kind: 'CHAT_AGENT',
    agentSlug: 'project-manager-agent',
    defaultTool: 'codex',
    workflowTemplateKey: null,
    systemPrompt:
      '作为项目管理专家，请基于真实工作区与提交/任务记录输出简洁的项目简报，包含已完成项、进行中项、风险阻塞与下一步建议。',
    quickActions: [
      {
        id: 'brief-weekly',
        label: '本周项目进展简报',
        prompt:
          '请汇总当前项目本周的关键进展、已完成交付与待处理事项，输出简洁 Markdown 简报。',
        kind: 'prompt',
      },
      {
        id: 'brief-risk',
        label: '梳理风险与阻塞事项',
        prompt:
          '请只读检查当前项目的未完成工作与潜在风险，列出阻塞点和建议处理顺序。',
        kind: 'prompt',
      },
      {
        id: 'brief-delivery',
        label: '汇总近期交付成果',
        prompt: '请梳理近期交付的功能或修复，按影响范围和验证状态汇总。',
        kind: 'prompt',
      },
    ],
    readOnly: true,
    sortOrder: 30,
  },
  {
    key: 'code-review',
    name: '代码审查',
    description: '只读改动审查、风险分级与修复建议',
    greeting:
      '你好，告诉我目标项目与需要审查的改动范围，我会按严重级别输出问题清单与修复建议。',
    placeholder: '审查当前工作区最近一次改动的安全与回归风险',
    icon: 'code',
    kind: 'WORKFLOW',
    agentSlug: 'qa-security-engineer-agent',
    defaultTool: 'codex',
    workflowTemplateKey: 'code-review',
    systemPrompt:
      '请执行只读代码审查，重点关注正确性、边界条件、安全隐患与回归风险，按严重级别输出依据与可执行修复建议。',
    quickActions: [
      {
        id: 'review-uncommitted',
        label: '审查当前未提交改动',
        prompt:
          '请只读审查当前工作区所有未提交改动，按严重级别输出问题清单、文件位置与修复建议。',
        kind: 'prompt',
      },
      {
        id: 'review-regression',
        label: '检查关键逻辑与回归风险',
        prompt:
          '请针对最近一次改动进行回归风险检查，指出可能受影响的模块和缺失测试。',
        kind: 'prompt',
      },
      {
        id: 'review-release',
        label: '生成发版前自检清单',
        prompt:
          '请基于当前项目改动生成一份发版前自检清单，涵盖数据迁移、权限、配置与回滚方案。',
        kind: 'prompt',
      },
    ],
    readOnly: true,
    sortOrder: 40,
  },
]

export const parseQuickActions = (
  raw: string | null | undefined
): ScenarioQuickAction[] => {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item) =>
          item && typeof item === 'object' && typeof item.label === 'string'
      )
      .map((item, idx) => ({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim()
            : `action-${idx + 1}`,
        label: String(item.label).trim().slice(0, 60),
        prompt:
          typeof item.prompt === 'string'
            ? item.prompt.trim().slice(0, 1500)
            : '',
        kind:
          typeof item.kind === 'string' &&
          ALLOWED_QUICK_ACTION_KINDS.has(item.kind.trim())
            ? item.kind.trim()
            : 'prompt',
      }))
      .filter((item) => item.label.length > 0)
  } catch {
    return []
  }
}

export const parseThreadKey = (threadKey: string) => {
  const key = String(threadKey || '').trim()
  if (key.startsWith('scenario:')) {
    const scenarioKey = key.slice('scenario:'.length).trim()
    if (!scenarioKey) {
      throw new UserInputError('场景标识不能为空')
    }
    return { kind: 'scenario' as const, threadKey: key, scenarioKey }
  }
  if (key.startsWith('project:')) {
    const rest = key.slice('project:'.length).trim()
    if (!rest) {
      throw new UserInputError('项目会话标识不能为空')
    }
    const colonIdx = rest.startsWith('local:')
      ? rest.indexOf(':', 'local:'.length)
      : rest.indexOf(':')
    if (colonIdx === -1) {
      return {
        kind: 'project' as const,
        threadKey: key,
        projectId: rest,
        subId: null as string | null,
      }
    }
    const projectId = rest.slice(0, colonIdx).trim()
    const subId = rest.slice(colonIdx + 1).trim()
    if (!projectId || !THREAD_SUB_ID_RE.test(subId)) {
      throw new UserInputError('项目线程标识格式无效')
    }
    return {
      kind: 'project' as const,
      threadKey: key,
      projectId,
      subId,
    }
  }
  if (key.startsWith('thread:')) {
    const subId = key.slice('thread:'.length).trim()
    if (!THREAD_SUB_ID_RE.test(subId)) {
      throw new UserInputError('独立线程标识格式无效')
    }
    return {
      kind: 'thread' as const,
      threadKey: key,
      subId,
    }
  }
  throw new UserInputError(
    '会话标识无效，需以 scenario:、project: 或 thread: 开头'
  )
}

export const parseTemplateConfig = (
  raw: string | null | undefined
): ScenarioTemplateConfig => {
  if (!raw) return defaultTemplateConfig()
  try {
    const parsed = JSON.parse(raw) as Partial<ScenarioTemplateConfig>
    if (!parsed || typeof parsed !== 'object') return defaultTemplateConfig()
    const guardrailMode = ALLOWED_GUARDRAIL_MODES.has(
      parsed.guardrailMode as ScenarioGuardrailMode
    )
      ? (parsed.guardrailMode as ScenarioGuardrailMode)
      : 'NONE'
    const confirmNotice = safeTrim(parsed.confirmNotice, 400)
    const parameters: ScenarioParameter[] = Array.isArray(parsed.parameters)
      ? parsed.parameters
          .filter(
            (item) =>
              item &&
              typeof item === 'object' &&
              typeof item.key === 'string' &&
              PARAM_KEY_RE.test(item.key.trim())
          )
          .slice(0, 6)
          .map((item) => ({
            key: safeTrim(item.key, 32),
            label: safeTrim(item.label, 40) || safeTrim(item.key, 32),
            type: ALLOWED_PARAM_TYPES.has(item.type) ? item.type : 'text',
            placeholder: safeTrim(item.placeholder, 120),
            defaultValue: safeTrim(item.defaultValue, 400),
            options: Array.isArray(item.options)
              ? item.options
                  .map((opt) => safeTrim(opt, 60))
                  .filter(Boolean)
                  .slice(0, 12)
              : [],
            required: Boolean(item.required),
          }))
      : []
    const agentChain: ScenarioChainStep[] = Array.isArray(parsed.agentChain)
      ? parsed.agentChain
          .filter(
            (step) =>
              step &&
              typeof step === 'object' &&
              typeof step.agentSlug === 'string' &&
              step.agentSlug.trim().length > 0
          )
          .slice(0, 3)
          .map((step, idx) => ({
            agentSlug: safeTrim(step.agentSlug, 120),
            name: safeTrim(step.name, 40) || `步骤 ${idx + 1}`,
            goal: safeTrim(step.goal, 800),
          }))
      : []
    const schedule =
      parsed.schedule && typeof parsed.schedule === 'object'
        ? (() => {
            const weekday = clampInt(parsed.schedule.weekday, 0, 6, 1)
            const weekdays = Array.isArray(parsed.schedule.weekdays)
              ? [
                  ...new Set(
                    parsed.schedule.weekdays
                      .map((d) => Number(d))
                      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
                  ),
                ].sort((a, b) => a - b)
              : []
            const skills = Array.isArray(parsed.schedule.skills)
              ? [
                  ...new Set(
                    parsed.schedule.skills
                      .map((s) => safeTrim(s, 80))
                      .filter(Boolean)
                  ),
                ].slice(0, 10)
              : []
            const rawFallback =
              typeof parsed.schedule.fallbackTool === 'string'
                ? parsed.schedule.fallbackTool.trim()
                : ''
            return {
              enabled: Boolean(parsed.schedule.enabled),
              frequency: ALLOWED_SCHEDULE_FREQUENCIES.has(
                parsed.schedule.frequency as ScenarioScheduleFrequency
              )
                ? (parsed.schedule.frequency as ScenarioScheduleFrequency)
                : 'DAILY',
              hour: clampInt(parsed.schedule.hour, 0, 23, 9),
              minute: clampInt(parsed.schedule.minute, 0, 59, 0),
              weekday,
              weekdays,
              intervalHours: clampInt(parsed.schedule.intervalHours, 1, 24, 6),
              skills,
              prompt: safeTrim(parsed.schedule.prompt, 1500),
              fallbackTool: ALLOWED_TOOLS.has(rawFallback) ? rawFallback : null,
              lastFallbackKey:
                typeof parsed.schedule.lastFallbackKey === 'string' &&
                parsed.schedule.lastFallbackKey.trim()
                  ? parsed.schedule.lastFallbackKey.trim()
                  : null,
              lastRunAt:
                typeof parsed.schedule.lastRunAt === 'string' &&
                parsed.schedule.lastRunAt.trim()
                  ? parsed.schedule.lastRunAt.trim()
                  : null,
              lastRunKey:
                typeof parsed.schedule.lastRunKey === 'string' &&
                parsed.schedule.lastRunKey.trim()
                  ? parsed.schedule.lastRunKey.trim()
                  : null,
            }
          })()
        : null
    return { guardrailMode, confirmNotice, parameters, agentChain, schedule }
  } catch {
    return defaultTemplateConfig()
  }
}

export const normalizeTemplateConfig = (
  input:
    | {
        guardrailMode?: string | null
        confirmNotice?: string | null
        parameters?: Array<{
          key: string
          label: string
          type?: string | null
          placeholder?: string | null
          defaultValue?: string | null
          options?: string[] | null
          required?: boolean | null
        }> | null
        agentChain?: Array<{
          agentSlug: string
          name?: string | null
          goal?: string | null
        }> | null
        schedule?: {
          enabled?: boolean | null
          frequency?: string | null
          hour?: number | null
          minute?: number | null
          weekday?: number | null
          weekdays?: number[] | null
          intervalHours?: number | null
          skills?: string[] | null
          prompt?: string | null
          fallbackTool?: string | null
        } | null
      }
    | null
    | undefined,
  existingSchedule?: ScenarioSchedule | null,
  onValidateAgent?: (slug: string) => void
): ScenarioTemplateConfig => {
  if (!input || typeof input !== 'object') return defaultTemplateConfig()
  const rawMode =
    typeof input.guardrailMode === 'string'
      ? input.guardrailMode.trim().toUpperCase()
      : 'NONE'
  if (!ALLOWED_GUARDRAIL_MODES.has(rawMode as ScenarioGuardrailMode)) {
    throw new UserInputError(`不支持的执行护栏模式：${rawMode}`)
  }
  const guardrailMode = rawMode as ScenarioGuardrailMode
  const confirmNotice = safeTrim(input.confirmNotice, 400)

  const seenKeys = new Set<string>()
  const parameters: ScenarioParameter[] = []
  if (Array.isArray(input.parameters)) {
    if (input.parameters.length > 6) {
      throw new UserInputError('单个场景最多支持 6 个参数变量')
    }
    for (const rawParam of input.parameters) {
      const key = safeTrim(rawParam?.key, 32)
      if (!key) continue
      if (!PARAM_KEY_RE.test(key)) {
        throw new UserInputError(
          `参数标识「${key}」格式无效，需以字母开头，仅含字母/数字/_/-`
        )
      }
      if (seenKeys.has(key)) {
        throw new UserInputError(`参数标识「${key}」重复`)
      }
      seenKeys.add(key)
      const label = safeTrim(rawParam?.label, 40) || key
      const rawType = safeTrim(rawParam?.type, 16) || 'text'
      if (!ALLOWED_PARAM_TYPES.has(rawType as 'text' | 'textarea' | 'select')) {
        throw new UserInputError(`参数「${label}」类型无效：${rawType}`)
      }
      const options = Array.isArray(rawParam?.options)
        ? rawParam.options
            .map((opt) => safeTrim(opt, 60))
            .filter(Boolean)
            .slice(0, 12)
        : []
      parameters.push({
        key,
        label,
        type: rawType as 'text' | 'textarea' | 'select',
        placeholder: safeTrim(rawParam?.placeholder, 120),
        defaultValue: safeTrim(rawParam?.defaultValue, 400),
        options,
        required: Boolean(rawParam?.required),
      })
    }
  }

  const agentChain: ScenarioChainStep[] = []
  if (Array.isArray(input.agentChain)) {
    if (input.agentChain.length > 3) {
      throw new UserInputError('多岗位串联最多支持 3 个步骤')
    }
    if (input.agentChain.length === 1) {
      throw new UserInputError('多岗位串联至少需要 2 个步骤，单岗位请直接清空')
    }
    input.agentChain.forEach((rawStep, idx) => {
      const stepSlug = safeTrim(rawStep?.agentSlug, 120)
      if (!stepSlug) {
        throw new UserInputError(`串联步骤 ${idx + 1} 必须选择岗位`)
      }
      onValidateAgent?.(stepSlug)
      agentChain.push({
        agentSlug: stepSlug,
        name: safeTrim(rawStep?.name, 40) || `步骤 ${idx + 1}`,
        goal: safeTrim(rawStep?.goal, 800),
      })
    })
  }

  let schedule: ScenarioSchedule | null = existingSchedule ?? null
  if (input.schedule !== undefined) {
    if (input.schedule === null) {
      schedule = null
    } else {
      const rawFreq =
        typeof input.schedule.frequency === 'string'
          ? input.schedule.frequency.trim().toUpperCase()
          : 'DAILY'
      const frequency = ALLOWED_SCHEDULE_FREQUENCIES.has(
        rawFreq as ScenarioScheduleFrequency
      )
        ? (rawFreq as ScenarioScheduleFrequency)
        : 'DAILY'
      const enabled = Boolean(input.schedule.enabled)
      const prompt = safeTrim(input.schedule.prompt, 1500)
      if (enabled && !prompt) {
        throw new UserInputError('开启定时巡检时必须填写巡检指令')
      }
      const weekday = clampInt(input.schedule.weekday, 0, 6, 1)
      const weekdays = Array.isArray(input.schedule.weekdays)
        ? [
            ...new Set(
              input.schedule.weekdays
                .map((d) => Number(d))
                .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
            ),
          ].sort((a, b) => a - b)
        : (existingSchedule?.weekdays ?? [])
      const skills = Array.isArray(input.schedule.skills)
        ? [
            ...new Set(
              input.schedule.skills.map((s) => safeTrim(s, 80)).filter(Boolean)
            ),
          ].slice(0, 10)
        : (existingSchedule?.skills ?? [])
      const fallbackTool =
        input.schedule.fallbackTool !== undefined
          ? input.schedule.fallbackTool &&
            ALLOWED_TOOLS.has(input.schedule.fallbackTool.trim())
            ? input.schedule.fallbackTool.trim()
            : null
          : (existingSchedule?.fallbackTool ?? null)
      schedule = {
        enabled,
        frequency,
        hour: clampInt(input.schedule.hour, 0, 23, 9),
        minute: clampInt(input.schedule.minute, 0, 59, 0),
        weekday: weekdays[0] ?? weekday,
        weekdays,
        intervalHours: clampInt(input.schedule.intervalHours, 1, 24, 6),
        skills,
        prompt,
        fallbackTool,
        lastFallbackKey: existingSchedule?.lastFallbackKey ?? null,
        lastRunAt: existingSchedule?.lastRunAt ?? null,
        lastRunKey: existingSchedule?.lastRunKey ?? null,
      }
    }
  }

  return { guardrailMode, confirmNotice, parameters, agentChain, schedule }
}

export const renderTemplatePrompt = (
  content: string,
  parameters: ScenarioParameter[],
  rawValues?: unknown
): string => {
  if (!parameters.length) return content
  const valuesObj =
    rawValues && typeof rawValues === 'object' && !Array.isArray(rawValues)
      ? (rawValues as Record<string, unknown>)
      : null
  const hasPlaceholders = /\{\{\s*[a-zA-Z][a-zA-Z0-9_-]{0,31}\s*\}\}/.test(
    content
  )
  // 普通自由聊天未传参数且指令中没有占位符时，直接原样放行，不阻塞对话
  if (!valuesObj && !hasPlaceholders) return content

  const resolvedMap = new Map<string, string>()
  const missingRequired: string[] = []
  for (const param of parameters) {
    const raw = valuesObj?.[param.key]
    const value =
      typeof raw === 'string'
        ? raw.trim()
        : raw == null
          ? param.defaultValue.trim()
          : String(raw).trim()
    if (param.required && !value) {
      missingRequired.push(param.label)
    }
    resolvedMap.set(param.key, value)
  }

  if (missingRequired.length > 0) {
    throw new UserInputError(`请先填写必填参数：${missingRequired.join('、')}`)
  }

  const referenced = new Set<string>()
  const replaced = content.replace(
    /\{\{\s*([a-zA-Z][a-zA-Z0-9_-]{0,31})\s*\}\}/g,
    (match, key: string) => {
      if (!resolvedMap.has(key)) return match
      referenced.add(key)
      return resolvedMap.get(key) ?? ''
    }
  )

  const extraLines: string[] = []
  for (const param of parameters) {
    if (referenced.has(param.key)) continue
    const val = resolvedMap.get(param.key)
    if (!val) continue
    extraLines.push(`- ${param.label}：${val}`)
  }

  if (!extraLines.length) return replaced.trim()
  return `${replaced.trim()}\n\n## 参数输入\n${extraLines.join('\n')}`.trim()
}

const localDateKey = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const computeScheduleBucket = (
  schedule: ScenarioSchedule | null | undefined,
  now: Date
): string | null => {
  if (!schedule?.enabled || !schedule.prompt.trim()) return null
  const hh = schedule.hour
  const mm = schedule.minute
  if (schedule.frequency === 'DAILY') {
    const due =
      now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)
    return due ? `daily:${localDateKey(now)}:${hh}:${mm}` : null
  }
  if (schedule.frequency === 'WEEKLY') {
    const days =
      Array.isArray(schedule.weekdays) && schedule.weekdays.length > 0
        ? schedule.weekdays
        : [schedule.weekday]
    if (!days.includes(now.getDay())) return null
    const due =
      now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)
    return due ? `weekly:${localDateKey(now)}:${hh}:${mm}` : null
  }
  const intervalMs = Math.max(1, schedule.intervalHours) * 3_600_000
  if (schedule.lastRunAt) {
    const elapsed = now.getTime() - Date.parse(schedule.lastRunAt)
    if (Number.isFinite(elapsed) && elapsed < intervalMs) return null
  }
  const bucketIndex = Math.floor(now.getTime() / intervalMs)
  return `interval:${schedule.intervalHours}:${bucketIndex}`
}

export const composeScheduledPrompt = (
  prompt: string,
  skills?: string[] | null
): string => {
  const cleanSkills = Array.isArray(skills)
    ? skills.map((s) => safeTrim(s, 80)).filter(Boolean)
    : []
  if (!cleanSkills.length) return prompt
  const skillLines = cleanSkills.map((name) => `- ${name}`).join('\n')
  return `请优先使用以下本地 Skill（如可用）：\n${skillLines}\n\n${prompt}`
}
