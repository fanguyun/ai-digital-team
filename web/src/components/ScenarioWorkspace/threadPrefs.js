const PREFS_STORAGE_KEY = 'flock.scenario.threadPrefs.v1'

export const loadThreadPrefs = () => {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export const saveThreadPrefs = (prefs) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs || {}))
  } catch {
    // 忽略存储限制
  }
}

export const togglePinThread = (prefs, threadKey) => {
  if (!threadKey) return prefs || {}
  const base = prefs && typeof prefs === 'object' ? prefs : {}
  const current = base[threadKey] || {}
  const nextPinned = !current.pinned
  const updated = {
    ...current,
    pinned: nextPinned,
    pinnedAt: nextPinned ? Date.now() : 0,
  }
  return {
    ...base,
    [threadKey]: updated,
  }
}

export const renameThread = (prefs, threadKey, rawTitle) => {
  if (!threadKey) return prefs || {}
  const base = prefs && typeof prefs === 'object' ? prefs : {}
  const current = base[threadKey] || {}
  const trimmed = String(rawTitle || '')
    .trim()
    .slice(0, 80)
  const updated = {
    ...current,
    title: trimmed || undefined,
  }
  return {
    ...base,
    [threadKey]: updated,
  }
}

export const removeThreadPref = (prefs, threadKey) => {
  if (!threadKey || !prefs || typeof prefs !== 'object') return prefs || {}
  const next = { ...prefs }
  delete next[threadKey]
  return next
}

export const applyThreadPrefs = (threads = [], prefs = {}) => {
  const safePrefs = prefs && typeof prefs === 'object' ? prefs : {}
  const mapped = threads.map((item, idx) => {
    const pref = safePrefs[item.threadKey]
    return {
      ...item,
      title: pref?.title || item.title,
      pinned: Boolean(pref?.pinned),
      pinnedAt: pref?.pinnedAt || 0,
      _origIdx: idx,
    }
  })

  mapped.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    if (a.pinned && b.pinned && a.pinnedAt !== b.pinnedAt) {
      return b.pinnedAt - a.pinnedAt
    }
    return a._origIdx - b._origIdx
  })

  return mapped.map(({ _origIdx, ...rest }) => rest)
}
