export const ENGINE_ORDER = ['codex', 'deepseek-harness', 'antigravity']

export const ENGINE_SHORT_LABELS = {
  codex: 'Codex',
  'deepseek-harness': 'DSH',
  antigravity: 'AGY',
}

export const fallbackToolsFor = (currentTool) =>
  ENGINE_ORDER.filter((tool) => tool !== currentTool).map((value) => ({
    value,
    label: ENGINE_SHORT_LABELS[value] || value,
  }))

const FAILURE_RULES = [
  {
    category: 'quota',
    pattern:
      /RemainQuota|UnlimitedQuota|insufficient_quota|quota\s*(?:exceeded|exhausted)|额度已?用尽|余额不足|packy_api_error/i,
    label: '额度已用尽',
    tone: 'error',
    hint: '当前引擎令牌额度不足，建议切换备用引擎重试或充值令牌。',
    recommendSwitchEngine: true,
  },
  {
    category: 'auth',
    pattern:
      /\b401\b|\b403\b|unauthorized|invalid_api_key|authentication\s+failed|forbidden|鉴权失败|未授权/i,
    label: '鉴权失败',
    tone: 'error',
    hint: '凭证失效或无访问权限，可先切备用引擎运行并核对 API Key。',
    recommendSwitchEngine: true,
  },
  {
    category: 'rate_limit',
    pattern: /\b429\b|rate[_ ]?limit|too many requests|触发限流|请求过于频繁/i,
    label: '触发限流',
    tone: 'warning',
    hint: '上游接口触发频率限制，可稍后重试或切换备用引擎。',
    recommendSwitchEngine: true,
  },
  {
    category: 'timeout',
    pattern: /timed?\s*out|ETIMEDOUT|deadline exceeded|执行超时|超时/i,
    label: '执行超时',
    tone: 'warning',
    hint: '任务运行超过时限，建议缩小范围或切换备用引擎重试。',
    recommendSwitchEngine: true,
  },
  {
    category: 'network',
    pattern:
      /ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|fetch failed|socket hang up|\b50[234]\b|bad gateway|service unavailable|网络异常/i,
    label: '网络/上游异常',
    tone: 'warning',
    hint: '上游服务或网络连接异常，建议重试或切换备用引擎。',
    recommendSwitchEngine: true,
  },
  {
    category: 'env',
    pattern:
      /ENOENT|command not found|not installed|环境预检|sandbox|permission denied|EACCES/i,
    label: '本地环境异常',
    tone: 'error',
    hint: '请检查本机 CLI 安装与目录权限，或改用其他已就绪引擎。',
    recommendSwitchEngine: true,
  },
]

export const diagnoseFailure = (message) => {
  const text = typeof message === 'string' ? message.trim() : ''
  if (!text) return null
  const rule = FAILURE_RULES.find((item) => item.pattern.test(text))
  if (!rule) return null
  return {
    category: rule.category,
    label: rule.label,
    tone: rule.tone,
    hint: rule.hint,
    recommendSwitchEngine: rule.recommendSwitchEngine,
  }
}
