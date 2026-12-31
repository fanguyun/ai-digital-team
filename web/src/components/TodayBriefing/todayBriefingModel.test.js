import {
  getTimeGreeting,
  getTodayRange,
  selectAttentionItems,
  selectRecentAutomations,
  selectTodayTodos,
} from './todayBriefingModel'

describe('todayBriefingModel', () => {
  it('returns time-appropriate Chinese greetings', () => {
    expect(getTimeGreeting(new Date('2026-12-31T08:00:00'))).toBe('早上好')
    expect(getTimeGreeting(new Date('2026-12-31T12:30:00'))).toBe('中午好')
    expect(getTimeGreeting(new Date('2026-12-31T15:00:00'))).toBe('下午好')
    expect(getTimeGreeting(new Date('2026-12-31T21:00:00'))).toBe('晚上好')
  })

  it('builds local day range and date label', () => {
    const now = new Date('2026-12-31T15:00:00')
    const range = getTodayRange(now)
    expect(range.dateLabel).toBe('2026年12月31日 周四')
    expect(range.endMs).toBeGreaterThan(range.startMs)
  })

  it('prioritizes overdue then due-today then priority todos and counts done today', () => {
    const now = new Date('2026-12-31T10:00:00')
    const result = selectTodayTodos(
      [
        {
          id: 'future',
          title: '下周复盘',
          status: 'TODO',
          priority: 'P0',
          dueAt: '2027-01-05T10:00:00',
        },
        {
          id: 'today-p1',
          title: '今日报告',
          status: 'TODO',
          priority: 'P1',
          dueAt: '2026-12-31T18:00:00',
        },
        {
          id: 'overdue',
          title: '昨日遗留',
          status: 'TODO',
          priority: 'P2',
          dueAt: '2026-12-30T12:00:00',
        },
        {
          id: 'done-today',
          title: '晨间打卡',
          status: 'DONE',
          updatedAt: '2026-12-31T08:10:00',
        },
      ],
      now
    )
    expect(result.openCount).toBe(3)
    expect(result.doneTodayCount).toBe(1)
    expect(result.items.map((item) => item.id)).toEqual([
      'overdue',
      'today-p1',
      'future',
    ])
    expect(result.items[0].isOverdue).toBe(true)
  })

  it('sorts recent automations by lastRunAt descending and slices attention items', () => {
    const autos = selectRecentAutomations([
      { id: 'disabled', name: '停用项', enabled: false, lastRunAt: null },
      {
        id: 'older',
        name: '较早巡检',
        enabled: true,
        lastRunAt: '2026-12-30T07:00:00Z',
      },
      {
        id: 'latest',
        name: '晨间早报',
        enabled: true,
        lastRunAt: '2026-12-31T07:30:00Z',
      },
    ])
    expect(autos.map((item) => item.id)).toEqual(['latest', 'older'])

    expect(
      selectAttentionItems({ items: [{ id: 'a' }, { id: 'b' }] }, 1)
    ).toEqual([{ id: 'a' }])
    expect(selectAttentionItems(null)).toEqual([])
  })
})
