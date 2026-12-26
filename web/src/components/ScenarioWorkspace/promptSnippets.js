const SNIPPETS_STORAGE_KEY = 'flock.promptSnippets.v1'

export const DEFAULT_PROMPT_SNIPPETS = [
  {
    id: 'builtin-review',
    slug: 'review',
    label: '审代码',
    prompt:
      '请审查当前工作区改动，重点排查 Bug、边界条件、安全风险与可简化之处。',
  },
  {
    id: 'builtin-test',
    slug: 'test',
    label: '写单测',
    prompt: '请为本次改动补充精准的单元测试并运行验证，确保现有测试零回归。',
  },
  {
    id: 'builtin-debug',
    slug: 'debug',
    label: '查报错',
    prompt: '请根据以下报错与上下文定位根因，先说明原因再给出最小修复方案：\n',
  },
  {
    id: 'builtin-commit',
    slug: 'commit',
    label: '拟提交',
    prompt:
      '请基于当前 git diff 按 Conventional Commits 规范拟定简洁准确的中文 commit message。',
  },
  {
    id: 'builtin-recap',
    slug: 'recap',
    label: '做复盘',
    prompt: '请总结当前线程的关键结论、涉及文件、未决风险与下一步行动清单。',
  },
]

export const loadPromptSnippets = () => {
  if (typeof window === 'undefined') return [...DEFAULT_PROMPT_SNIPPETS]
  try {
    const raw = window.localStorage.getItem(SNIPPETS_STORAGE_KEY)
    if (!raw) return [...DEFAULT_PROMPT_SNIPPETS]
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...DEFAULT_PROMPT_SNIPPETS]
    }
    return parsed.filter(
      (item) =>
        item &&
        typeof item.slug === 'string' &&
        typeof item.label === 'string' &&
        typeof item.prompt === 'string'
    )
  } catch {
    return [...DEFAULT_PROMPT_SNIPPETS]
  }
}

export const savePromptSnippets = (list) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      SNIPPETS_STORAGE_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    )
  } catch {
    // 忽略存储限制
  }
}

export const upsertPromptSnippet = (list = [], draft = {}) => {
  const slug = String(draft.slug || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\s+/g, '-')
    .slice(0, 32)
  const label = String(draft.label || '')
    .trim()
    .slice(0, 40)
  const prompt = String(draft.prompt || '')
    .trim()
    .slice(0, 2000)
  if (!slug || !label || !prompt) return list

  if (draft.id) {
    return list.map((item) =>
      item.id === draft.id ? { ...item, slug, label, prompt } : item
    )
  }
  const newItem = {
    id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    slug,
    label,
    prompt,
  }
  return [...list, newItem]
}

export const deletePromptSnippet = (list = [], id) =>
  list.filter((item) => item.id !== id)

export const filterPromptSnippets = (list = [], query = '') => {
  const q = String(query || '')
    .trim()
    .toLowerCase()
  if (!q) return list
  return list.filter(
    (item) =>
      item.slug.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.prompt.toLowerCase().includes(q)
  )
}
