import {
  createLocalCalendarEvent,
  detectCalendarConflicts,
  listLocalCalendarEvents,
  suggestFreeSlots,
  type CalendarCommandRunner,
  type LocalCalendarEvent,
} from './macosCalendar'

const makeEvent = (
  id: string,
  startAt: string,
  endAt: string,
  allDay = false
): LocalCalendarEvent => ({
  id,
  externalId: id,
  title: `事件 ${id}`,
  startAt,
  endAt,
  allDay,
  location: '',
  notes: '',
  calendarId: 'cal-1',
  calendarTitle: '工作',
  calendarColorHex: '#3b82f6',
  writable: true,
})

describe('macosCalendar utilities', () => {
  it('detects overlapping timed events while ignoring adjacent, self, and all-day events', () => {
    const events = [
      makeEvent('overlap', '2026-12-25T10:00:00Z', '2026-12-25T11:00:00Z'),
      makeEvent('adjacent', '2026-12-25T11:00:00Z', '2026-12-25T12:00:00Z'),
      makeEvent('allday', '2026-12-25T00:00:00Z', '2026-12-26T00:00:00Z', true),
    ]

    expect(
      detectCalendarConflicts(
        events,
        '2026-12-25T10:30:00Z',
        '2026-12-25T11:00:00Z'
      ).map((e) => e.id)
    ).toEqual(['overlap'])

    expect(
      detectCalendarConflicts(
        events,
        '2026-12-25T10:30:00Z',
        '2026-12-25T11:00:00Z',
        'overlap'
      )
    ).toEqual([])
  })

  it('suggests free slots around merged busy intervals', () => {
    const base = new Date('2026-12-25T00:00:00')
    const at = (hour: number, min = 0) => {
      const d = new Date(base)
      d.setHours(hour, min, 0, 0)
      return d.toISOString()
    }
    const events = [
      makeEvent('m1', at(9, 0), at(10, 30)),
      makeEvent('m2', at(10, 0), at(11, 0)),
    ]
    const slots = suggestFreeSlots(events, base, 30, 9, 14, 4)
    expect(slots.length).toBeGreaterThan(0)
    expect(new Date(slots[0].startAt).getHours()).toBe(11)
    expect(slots[0].durationMinutes).toBe(30)
  })

  it('gracefully degrades on permission denial and writes events via runner', async () => {
    const deniedRunner: CalendarCommandRunner = jest.fn(async () => ({
      ok: false,
      permission: 'denied',
      error: '请在系统设置中授权',
    }))

    const listRes = await listLocalCalendarEvents(
      { from: '2026-12-25T00:00:00Z', to: '2026-12-26T00:00:00Z' },
      deniedRunner
    )
    expect(listRes.status).toEqual({
      available: false,
      permission: 'denied',
      error: '请在系统设置中授权',
    })
    expect(listRes.events).toEqual([])

    const created = makeEvent(
      'new-1',
      '2026-12-25T14:00:00.000Z',
      '2026-12-25T14:30:00.000Z'
    )
    const okRunner: CalendarCommandRunner = jest.fn(async () => ({
      ok: true,
      permission: 'fullAccess',
      event: created,
    }))
    const res = await createLocalCalendarEvent(
      {
        title: '需求评审',
        startAt: '2026-12-25T14:00:00Z',
        endAt: '2026-12-25T14:30:00Z',
        calendarId: 'cal-1',
      },
      okRunner
    )
    expect(res.id).toBe('new-1')
    expect(okRunner).toHaveBeenCalledWith(['create'], {
      stdinJson: expect.objectContaining({
        title: '需求评审',
        calendarId: 'cal-1',
      }),
    })
  })
})
