jest.mock('src/lib/db', () => ({
  db: {
    calendarTodo: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    calendarEventBinding: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    workspaceProject: {
      findMany: jest.fn(),
    },
    task: {
      findMany: jest.fn(),
    },
  },
}))

jest.mock('src/lib/macosCalendar', () => {
  const actual = jest.requireActual('src/lib/macosCalendar')
  return {
    ...actual,
    listLocalCalendars: jest.fn(),
    listLocalCalendarEvents: jest.fn(),
    createLocalCalendarEvent: jest.fn(),
    updateLocalCalendarEvent: jest.fn(),
    deleteLocalCalendarEvent: jest.fn(),
  }
})

jest.mock('src/services/tasks/tasks', () => ({
  createTask: jest.fn(),
  dispatchTask: jest.fn(),
}))

import { db } from 'src/lib/db'
import {
  createLocalCalendarEvent,
  listLocalCalendarEvents,
  listLocalCalendars,
} from 'src/lib/macosCalendar'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

import {
  calendarWorkspace,
  createCalendarEvent,
  createCalendarTodo,
  delegateCalendarItem,
} from './calendar'

describe('calendar service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('degrades gracefully when local calendar permission is unavailable', async () => {
    ;(listLocalCalendars as jest.Mock).mockResolvedValue({
      status: {
        available: false,
        permission: 'denied',
        error: '请在系统设置中授权',
      },
      calendars: [],
    })
    ;(listLocalCalendarEvents as jest.Mock).mockResolvedValue({
      status: { available: false, permission: 'denied', error: '未授权' },
      events: [],
    })
    ;(db.calendarTodo.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'todo-1',
        title: '整理周报',
        notes: '',
        status: 'TODO',
        priority: 'P1',
        estimatedMinutes: 30,
        projectId: null,
        linkedTaskId: null,
      },
    ])
    ;(db.calendarEventBinding.findMany as jest.Mock).mockResolvedValue([])
    ;(db.workspaceProject.findMany as jest.Mock).mockResolvedValue([])

    const res = await calendarWorkspace({
      from: '2026-12-25T00:00:00Z',
      to: '2026-12-26T00:00:00Z',
    })

    expect(res.status.available).toBe(false)
    expect(res.status.permission).toBe('denied')
    expect(res.todos).toHaveLength(1)
    expect(res.freeSlots.length).toBeGreaterThan(0)
  })

  it('links todo as SCHEDULED when creating a calendar event with todoId', async () => {
    ;(createLocalCalendarEvent as jest.Mock).mockResolvedValue({
      id: 'ev-1',
      externalId: 'ext-1',
      title: '评审方案',
      startAt: '2026-12-25T06:00:00.000Z',
      endAt: '2026-12-25T07:00:00.000Z',
      allDay: false,
      location: '',
      notes: '',
      calendarId: 'cal-work',
      calendarTitle: '工作',
      calendarColorHex: '#3b82f6',
      writable: true,
    })
    ;(db.calendarTodo.update as jest.Mock).mockResolvedValue({})

    const created = await createCalendarEvent({
      input: {
        title: '评审方案',
        startAt: '2026-12-25T06:00:00Z',
        endAt: '2026-12-25T07:00:00Z',
        calendarId: 'cal-work',
        todoId: 'todo-1',
      },
    })

    expect(created.id).toBe('ev-1')
    expect(db.calendarTodo.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'todo-1' },
        data: expect.objectContaining({
          status: 'SCHEDULED',
          calendarEventId: 'ev-1',
          calendarId: 'cal-work',
        }),
      })
    )
  })

  it('validates tool whitelist and delegates calendar event in auto mode', async () => {
    await expect(
      delegateCalendarItem({
        input: {
          eventId: 'ev-1',
          eventTitle: '上线评审',
          tool: 'bad-cli',
        },
      })
    ).rejects.toThrow('仅支持 codex / deepseek-harness / antigravity 本地工具')

    ;(createTask as jest.Mock).mockResolvedValue({
      id: 'task-cal-1',
      title: '[日程协办] 上线评审',
    })
    ;(dispatchTask as jest.Mock).mockResolvedValue({ id: 'task-cal-1' })
    ;(db.calendarEventBinding.findFirst as jest.Mock).mockResolvedValue(null)
    ;(db.calendarEventBinding.create as jest.Mock).mockResolvedValue({
      id: 'bind-1',
    })

    const res = await delegateCalendarItem({
      input: {
        eventId: 'ev-1',
        calendarId: 'cal-work',
        calendarTitle: '工作',
        eventTitle: '上线评审',
        eventStartAt: '2026-12-25T06:00:00Z',
        eventEndAt: '2026-12-25T07:00:00Z',
        tool: 'codex',
        prompt: '准备变更检查清单',
      },
    })

    expect(res).toEqual({
      taskId: 'task-cal-1',
      taskTitle: '[日程协办] 上线评审',
      agentSlug: 'personal-executive-assistant-agent',
      tool: 'codex',
    })
    expect(createTask).toHaveBeenCalledWith({
      input: expect.objectContaining({
        mode: 'auto',
        readOnly: true,
        agentSlug: 'personal-executive-assistant-agent',
      }),
    })
    expect(dispatchTask).toHaveBeenCalledWith({
      id: 'task-cal-1',
      tool: 'codex',
      mode: 'auto',
    })
    expect(db.calendarEventBinding.create).toHaveBeenCalled()
  })

  it('normalizes and persists custom todo category and dueAt', async () => {
    ;(db.calendarTodo.create as jest.Mock).mockResolvedValue({
      id: 'todo-cat-1',
      title: '清理过期镜像',
      notes: '',
      category: '运维',
      status: 'TODO',
      priority: 'P1',
      estimatedMinutes: 30,
      dueAt: new Date('2026-12-28T15:59:59.000Z'),
    })

    const created = await createCalendarTodo({
      input: {
        title: '清理过期镜像',
        category: '  运维  ',
        dueAt: '2026-12-28T15:59:59.000Z',
      },
    })

    expect(created.category).toBe('运维')
    expect(db.calendarTodo.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: '清理过期镜像',
        category: '运维',
        dueAt: new Date('2026-12-28T15:59:59.000Z'),
      }),
    })
  })
})
