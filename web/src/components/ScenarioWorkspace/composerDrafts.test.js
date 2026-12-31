import {
  COMPOSER_DRAFTS_STORAGE_KEY,
  MAX_DRAFT_CHARS,
  MAX_DRAFT_ENTRIES,
  clearComposerDraft,
  loadComposerDraft,
  saveComposerDraft,
} from './composerDrafts'

describe('composerDrafts', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('saves, loads, trims blank drafts, and clears by thread key', () => {
    expect(loadComposerDraft('scenario:main-chat')).toBe('')
    saveComposerDraft('scenario:main-chat', '草稿内容', 100)
    expect(loadComposerDraft('scenario:main-chat')).toBe('草稿内容')

    saveComposerDraft('scenario:main-chat', '   \n  ', 200)
    expect(loadComposerDraft('scenario:main-chat')).toBe('')
    expect(window.localStorage.getItem(COMPOSER_DRAFTS_STORAGE_KEY)).toBeNull()

    saveComposerDraft('thread:t1', '待发消息', 300)
    clearComposerDraft('thread:t1')
    expect(loadComposerDraft('thread:t1')).toBe('')
  })

  it('truncates long drafts and keeps only the most recent MAX_DRAFT_ENTRIES', () => {
    const huge = 'a'.repeat(MAX_DRAFT_CHARS + 500)
    saveComposerDraft('thread:huge', huge, 1)
    expect(loadComposerDraft('thread:huge')).toHaveLength(MAX_DRAFT_CHARS)

    for (let i = 0; i < MAX_DRAFT_ENTRIES + 5; i += 1) {
      saveComposerDraft(`thread:${i}`, `draft-${i}`, 100 + i)
    }
    const stored = JSON.parse(
      window.localStorage.getItem(COMPOSER_DRAFTS_STORAGE_KEY)
    )
    expect(Object.keys(stored)).toHaveLength(MAX_DRAFT_ENTRIES)
    expect(stored['thread:huge']).toBeUndefined()
    expect(stored[`thread:${MAX_DRAFT_ENTRIES + 4}`].text).toBe(
      `draft-${MAX_DRAFT_ENTRIES + 4}`
    )
  })
})
