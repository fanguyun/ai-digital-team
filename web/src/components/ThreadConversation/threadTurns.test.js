import { formatDurationShort, groupTimelineIntoTurns } from './threadTurns'

describe('threadTurns', () => {
  it('formats short durations cleanly', () => {
    expect(formatDurationShort(null)).toBe('')
    expect(formatDurationShort(0)).toBe('0s')
    expect(formatDurationShort(42)).toBe('42s')
    expect(formatDurationShort(60)).toBe('1m')
    expect(formatDurationShort(135)).toBe('2m 15s')
  })

  it('groups timeline into turns separating process steps from final answers', () => {
    const timeline = [
      {
        kind: 'message',
        key: 'u1',
        data: {
          role: 'user',
          content: '帮我检查登录接口',
          createdAt: '2026-12-26T01:00:00.000Z',
        },
      },
      {
        kind: 'message',
        key: 'r1',
        data: {
          role: 'assistant',
          content: '本次使用：main-agent；Skill：无；原因：只读检查。',
          createdAt: '2026-12-26T01:00:02.000Z',
        },
      },
      {
        kind: 'message',
        key: 'n1',
        data: {
          role: 'assistant',
          content: '我先查看认证控制器。',
          createdAt: '2026-12-26T01:00:04.000Z',
        },
      },
      {
        kind: 'tool-group',
        key: 'tg1',
        tools: [
          {
            name: 'read_file',
            detail: 'auth.ts',
            createdAt: '2026-12-26T01:00:05.000Z',
          },
          {
            name: 'exec',
            detail: 'git status',
            createdAt: '2026-12-26T01:00:12.000Z',
          },
        ],
      },
      {
        kind: 'message',
        key: 'a1',
        data: {
          role: 'assistant',
          content: '检查完毕，未发现异常。',
          createdAt: '2026-12-26T01:00:25.000Z',
        },
      },
      {
        kind: 'message',
        key: 'u2',
        data: {
          role: 'user',
          content: '顺便跑一下测试',
          createdAt: '2026-12-26T01:01:00.000Z',
        },
      },
      {
        kind: 'message',
        key: 'n2',
        data: {
          role: 'assistant',
          content: '好的，准备运行测试。',
          createdAt: '2026-12-26T01:01:03.000Z',
        },
      },
    ]

    const turns = groupTimelineIntoTurns(timeline, { isRunning: true })
    expect(turns).toHaveLength(2)

    expect(turns[0].index).toBe(1)
    expect(turns[0].isLive).toBe(false)
    expect(turns[0].toolCount).toBe(2)
    expect(turns[0].durationSec).toBe(25)
    expect(turns[0].processItems.map((i) => i.key)).toEqual(['r1', 'n1', 'tg1'])
    expect(turns[0].finalItems.map((i) => i.key)).toEqual(['a1'])
    expect(turns[0].userPreview).toBe('帮我检查登录接口')

    expect(turns[1].index).toBe(2)
    expect(turns[1].isLive).toBe(true)
    expect(turns[1].processItems.map((i) => i.key)).toEqual(['n2'])
    expect(turns[1].finalItems).toHaveLength(0)
  })
})
