export const DEFAULT_START_VIEW_STORAGE_KEY = 'pdt.defaultStartView.v1'
export const DEFAULT_START_VIEW = 'overview'

export const START_VIEW_OPTIONS = [
  {
    value: 'today',
    label: '今日简报',
    description: '一屏看今日日程待办、异常与巡检产出',
  },
  {
    value: 'overview',
    label: '团队总览',
    description: '查看数字办公室与 27 个岗位状态',
  },
  {
    value: 'runbooks',
    label: '场景工作台',
    description: '直接进入对话式场景执行工作台',
  },
]

const VALID_START_VIEWS = new Set(START_VIEW_OPTIONS.map((item) => item.value))

export const isValidStartView = (view) =>
  typeof view === 'string' && VALID_START_VIEWS.has(view)

export const loadDefaultStartView = () => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_START_VIEW
  }
  try {
    const saved = window.localStorage.getItem(DEFAULT_START_VIEW_STORAGE_KEY)
    return isValidStartView(saved) ? saved : DEFAULT_START_VIEW
  } catch {
    return DEFAULT_START_VIEW
  }
}

export const saveDefaultStartView = (view) => {
  const normalized = isValidStartView(view) ? view : DEFAULT_START_VIEW
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DEFAULT_START_VIEW_STORAGE_KEY, normalized)
    } catch {
      // Ignore storage quota or private mode failures.
    }
  }
  return normalized
}

export const resetDefaultStartView = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(DEFAULT_START_VIEW_STORAGE_KEY)
    } catch {
      // Ignore storage errors.
    }
  }
  return DEFAULT_START_VIEW
}
