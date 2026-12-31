export const COMPOSER_DRAFTS_STORAGE_KEY = 'pdt.composerDrafts.v1'
export const MAX_DRAFT_ENTRIES = 40
export const MAX_DRAFT_CHARS = 8000

const readDraftMap = () => {
  if (typeof window === 'undefined' || !window.localStorage) return {}
  try {
    const raw = window.localStorage.getItem(COMPOSER_DRAFTS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

const writeDraftMap = (map) => {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    const entries = Object.entries(map)
      .filter(
        ([key, entry]) =>
          key &&
          entry &&
          typeof entry.text === 'string' &&
          entry.text.trim().length > 0
      )
      .sort((a, b) => Number(b[1].updatedAt || 0) - Number(a[1].updatedAt || 0))
      .slice(0, MAX_DRAFT_ENTRIES)

    if (entries.length === 0) {
      window.localStorage.removeItem(COMPOSER_DRAFTS_STORAGE_KEY)
      return
    }
    window.localStorage.setItem(
      COMPOSER_DRAFTS_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    )
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

export const loadComposerDraft = (threadKey) => {
  if (!threadKey) return ''
  const map = readDraftMap()
  const entry = map[threadKey]
  return entry && typeof entry.text === 'string' ? entry.text : ''
}

export const saveComposerDraft = (threadKey, text, now = Date.now()) => {
  if (!threadKey) return
  const map = readDraftMap()
  const raw = typeof text === 'string' ? text : ''
  if (!raw.trim()) {
    if (threadKey in map) {
      delete map[threadKey]
      writeDraftMap(map)
    }
    return
  }
  map[threadKey] = {
    text: raw.slice(0, MAX_DRAFT_CHARS),
    updatedAt: now,
  }
  writeDraftMap(map)
}

export const clearComposerDraft = (threadKey) => {
  if (!threadKey) return
  const map = readDraftMap()
  if (!(threadKey in map)) return
  delete map[threadKey]
  writeDraftMap(map)
}
