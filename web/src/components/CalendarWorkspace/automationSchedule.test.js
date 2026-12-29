import { expandAutomationsForRange } from './automationSchedule'

describe('expandAutomationsForRange', () => {
  const sample = [
    {
      id: 'flock:daily',
      name: '每日早报',
      enabled: true,
      status: 'ACTIVE',
      schedule: { kind: 'DAILY', hour: 10, minute: 0, weekdays: [] },
    },
    {
      id: 'flock:weekday',
      name: '工作日巡检',
      enabled: true,
      status: 'ACTIVE',
      schedule: { kind: 'WEEKLY', hour: 9, minute: 30, weekdays: [1, 3, 5] },
    },
    {
      id: 'flock:interval',
      name: '间隔监控',
      enabled: true,
      status: 'ACTIVE',
      schedule: { kind: 'INTERVAL_HOURS', intervalHours: 4, weekdays: [] },
    },
    {
      id: 'flock:paused',
      name: '已停用任务',
      enabled: false,
      status: 'PAUSED',
      schedule: { kind: 'DAILY', hour: 8, minute: 0, weekdays: [] },
    },
  ]

  it('expands daily, weekday, and interval automations while skipping paused ones', () => {
    // 2026-12-28 (Mon) to 2026-12-30 (Wed)
    const { byDay, items } = expandAutomationsForRange(
      sample,
      '2026-12-28T00:00:00.000',
      '2026-12-30T23:59:59.999'
    )

    // Monday has weekday (09:30), daily (10:00), interval (每 4 小时)
    const mon = byDay.get('2026-12-28')
    expect(mon.map((e) => e.automation.name)).toEqual([
      '工作日巡检',
      '每日早报',
      '间隔监控',
    ])
    expect(mon[0].timeLabel).toBe('09:30')
    expect(mon[2].timeLabel).toBe('每 4 小时')

    // Tuesday only has daily and interval
    const tue = byDay.get('2026-12-29')
    expect(tue.map((e) => e.automation.name)).toEqual(['每日早报', '间隔监控'])

    // Wednesday has weekday, daily, interval
    const wed = byDay.get('2026-12-30')
    expect(wed.map((e) => e.automation.name)).toEqual([
      '工作日巡检',
      '每日早报',
      '间隔监控',
    ])

    expect(items).toHaveLength(8)
  })
})
