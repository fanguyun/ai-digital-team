import {
  collectReplyThreads,
  computeUnreadThreadKeys,
  markThreadReplySeen,
  reconcileSeenReplies,
} from './threadUnread'

describe('threadUnread', () => {
  const replyAt = (iso) => new Date(iso)

  it('收集场景、独立线程与项目线程的最近回复时间', () => {
    const items = collectReplyThreads({
      scenarios: [{ key: 'main-chat', lastReplyAt: '2026-12-31T09:00:00.000Z' }],
      standaloneThreads: [
        { threadKey: 'thread:a', lastReplyAt: '2026-12-31T09:01:00.000Z' },
      ],
      projectThreads: [
        {
          threads: [
            {
              threadKey: 'project:p:1',
              lastReplyAt: replyAt('2026-12-31T09:02:00.000Z'),
            },
            { threadKey: 'project:p:2', lastReplyAt: null },
          ],
        },
      ],
    })
    expect(items).toEqual([
      {
        threadKey: 'scenario:main-chat',
        lastReplyAt: Date.parse('2026-12-31T09:00:00.000Z'),
      },
      {
        threadKey: 'thread:a',
        lastReplyAt: Date.parse('2026-12-31T09:01:00.000Z'),
      },
      {
        threadKey: 'project:p:1',
        lastReplyAt: Date.parse('2026-12-31T09:02:00.000Z'),
      },
      { threadKey: 'project:p:2', lastReplyAt: 0 },
    ])
  })

  it('首次登记的已有回复视为已读，不误闪旧回复', () => {
    const items = [
      { threadKey: 'thread:old', lastReplyAt: 1000 },
      { threadKey: 'thread:running', lastReplyAt: 0 },
    ]
    const { seen, changed } = reconcileSeenReplies({}, items)
    expect(changed).toBe(true)
    expect(seen).toEqual({ 'thread:old': 1000, 'thread:running': 0 })
    expect(computeUnreadThreadKeys(items, seen, 'scenario:main-chat')).toEqual(
      new Set()
    )
  })

  it('后台线程完成新回复时标记未读，当前线程与已读线程不标记', () => {
    const items = [
      { threadKey: 'thread:running', lastReplyAt: 5000 },
      { threadKey: 'thread:active', lastReplyAt: 5000 },
      { threadKey: 'thread:read', lastReplyAt: 3000 },
    ]
    const seen = {
      'thread:running': 0,
      'thread:active': 0,
      'thread:read': 3000,
    }
    const unread = computeUnreadThreadKeys(items, seen, 'thread:active')
    expect([...unread]).toEqual(['thread:running'])
  })

  it('打开线程后清除未读，且不会把已读时间回退', () => {
    const first = markThreadReplySeen({ 'thread:a': 0 }, 'thread:a', 5000)
    expect(first.changed).toBe(true)
    expect(first.seen['thread:a']).toBe(5000)
    expect(
      computeUnreadThreadKeys(
        [{ threadKey: 'thread:a', lastReplyAt: 5000 }],
        first.seen,
        'other'
      ).size
    ).toBe(0)

    const second = markThreadReplySeen(first.seen, 'thread:a', 4000)
    expect(second.changed).toBe(false)
    expect(second.seen['thread:a']).toBe(5000)
  })
})
