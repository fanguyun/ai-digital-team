import {
  clearPinnedMessages,
  filterThreadMessageIds,
  findPrecedingUserPrompt,
  loadPinnedMessages,
  togglePinnedMessage,
} from './threadMessageTools'

describe('threadMessageTools', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('finds the closest preceding non-empty user prompt', () => {
    const messages = [
      { id: 'u1', role: 'user', content: '第一个问题' },
      { id: 'a1', role: 'assistant', content: '回答1' },
      { id: 'u2', role: 'user', content: '   ' },
      { id: 'a2', role: 'assistant', content: '回答2' },
    ]
    expect(findPrecedingUserPrompt(messages, 1)).toBe('第一个问题')
    expect(findPrecedingUserPrompt(messages, 3)).toBe('第一个问题')
    expect(findPrecedingUserPrompt(messages, 0)).toBe('')
  })

  it('filters message ids case-insensitively across content and task metadata', () => {
    const messages = [
      { id: 'm1', content: 'Check Redis latency' },
      { id: 'm2', content: '其他内容', task: { title: '部署 Nginx' } },
    ]
    expect(filterThreadMessageIds(messages, '')).toBeNull()
    expect([...filterThreadMessageIds(messages, 'redis')]).toEqual(['m1'])
    expect([...filterThreadMessageIds(messages, 'nginx')]).toEqual(['m2'])
    expect([...filterThreadMessageIds(messages, 'nope')]).toEqual([])
  })

  it('toggles, persists, and clears pinned messages per thread', () => {
    expect(loadPinnedMessages('scenario:main')).toEqual([])
    const added = togglePinnedMessage('scenario:main', {
      id: 'a1',
      preview: '关键结论\n包含换行',
      createdAt: '2026-12-31T08:00:00Z',
    })
    expect(added).toHaveLength(1)
    expect(added[0].preview).toBe('关键结论 包含换行')
    expect(loadPinnedMessages('scenario:main')).toEqual(added)

    const removed = togglePinnedMessage('scenario:main', { id: 'a1' })
    expect(removed).toEqual([])
    expect(loadPinnedMessages('scenario:main')).toEqual([])

    togglePinnedMessage('scenario:main', { id: 'a2', preview: '备忘' })
    clearPinnedMessages('scenario:main')
    expect(loadPinnedMessages('scenario:main')).toEqual([])
  })
})
