import { UserInputError } from '@cedarjs/graphql-server'

import { db } from 'src/lib/db'
import {
  createLocalCalendarEvent,
  deleteLocalCalendarEvent,
  detectCalendarConflicts,
  listLocalCalendarEvents,
  listLocalCalendars,
  openMacCalendarPrivacySettings,
  suggestFreeSlots,
  updateLocalCalendarEvent,
} from 'src/lib/macosCalendar'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

const ALLOWED_TOOLS = new Set(['codex', 'deepseek-harness', 'antigravity'])
const ALLOWED_TODO_STATUSES = new Set([
  'TODO',
  'SCHEDULED',
  'DELEGATED',
  'DONE',
])
const ALLOWED_PRIORITIES = new Set(['P0', 'P1', 'P2'])
const DEFAULT_CALENDAR_AGENT = 'personal-executive-assistant-agent'

const normalizeCategory = (value?: string | null): string => {
  const trimmed = String(value || '').trim()
  return trimmed ? trimmed.slice(0, 40) : '工作'
}

const asUserInput = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof UserInputError) throw error
    throw new UserInputError(
      error instanceof Error ? error.message : '操作失败'
    )
  }
}

export const calendarWorkspace = async ({
  from,
  to,
  calendarId,
}: {
  from: Date | string
  to: Date | string
  calendarId?: string | null
}) => {
  const fromDate = from instanceof Date ? from : new Date(from)
  const toDate = to instanceof Date ? to : new Date(to)
  if (
    Number.isNaN(fromDate.getTime()) ||
    Number.isNaN(toDate.getTime()) ||
    toDate <= fromDate
  ) {
    throw new UserInputError('无效的时间范围')
  }

  const [calendarRes, eventRes, todos, bindings, projects] = await Promise.all([
    listLocalCalendars(),
    listLocalCalendarEvents({ from: fromDate, to: toDate, calendarId }),
    db.calendarTodo.findMany({
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      take: 200,
    }),
    db.calendarEventBinding.findMany({
      where: {
        eventStartAt: { lte: toDate },
        eventEndAt: { gte: fromDate },
      },
      orderBy: { updatedAt: 'desc' },
    }),
    db.workspaceProject?.findMany?.({ select: { id: true, name: true } }) ?? [],
  ])

  const linkedTaskIds = [
    ...new Set(
      [
        ...todos.map((item) => item.linkedTaskId),
        ...bindings.map((item) => item.linkedTaskId),
      ].filter((id): id is string => Boolean(id))
    ),
  ]
  const linkedTasks = linkedTaskIds.length
    ? ((await db.task?.findMany?.({
        where: { id: { in: linkedTaskIds } },
        select: { id: true, status: true, title: true },
      })) ?? [])
    : []

  const taskMap = new Map(linkedTasks.map((task) => [task.id, task]))
  const projectMap = new Map(projects.map((p) => [p.id, p.name]))
  const bindingByEventId = new Map<string, (typeof bindings)[number]>()
  for (const binding of bindings) {
    if (!bindingByEventId.has(binding.eventId)) {
      bindingByEventId.set(binding.eventId, binding)
    }
  }

  const status = !calendarRes.status.available
    ? calendarRes.status
    : eventRes.status

  const events = eventRes.events.map((event) => {
    const binding = bindingByEventId.get(event.id)
    const linkedTask = binding?.linkedTaskId
      ? taskMap.get(binding.linkedTaskId)
      : undefined
    return {
      ...event,
      binding: binding
        ? {
            id: binding.id,
            eventId: binding.eventId,
            bindingMode: binding.bindingMode,
            agentSlug: binding.agentSlug,
            tool: binding.tool,
            prompt: binding.prompt,
            linkedTaskId: binding.linkedTaskId,
            linkedTaskStatus: linkedTask?.status ?? null,
            linkedTaskTitle: linkedTask?.title ?? null,
          }
        : null,
    }
  })

  const enrichedTodos = todos.map((todo) => {
    const linkedTask = todo.linkedTaskId
      ? taskMap.get(todo.linkedTaskId)
      : undefined
    return {
      ...todo,
      autoDispatchScenarioKey: todo.autoDispatchScenarioKey ?? null,
      projectName: todo.projectId
        ? (projectMap.get(todo.projectId) ?? null)
        : null,
      linkedTaskStatus: linkedTask?.status ?? null,
      linkedTaskTitle: linkedTask?.title ?? null,
    }
  })

  return {
    status,
    calendars: calendarRes.calendars,
    events,
    todos: enrichedTodos,
    freeSlots: suggestFreeSlots(eventRes.events, fromDate, 30),
  }
}

export const checkCalendarConflicts = async ({
  startAt,
  endAt,
  excludeEventId,
}: {
  startAt: Date | string
  endAt: Date | string
  excludeEventId?: string | null
}) => {
  const start = startAt instanceof Date ? startAt : new Date(startAt)
  const end = endAt instanceof Date ? endAt : new Date(endAt)
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  ) {
    return []
  }
  const dayStart = new Date(start)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(end)
  dayEnd.setHours(23, 59, 59, 999)
  const { events } = await listLocalCalendarEvents({
    from: dayStart,
    to: dayEnd,
  })
  return detectCalendarConflicts(events, start, end, excludeEventId).map(
    (event) => ({ ...event, binding: null })
  )
}

export const createCalendarEvent = async ({
  input,
}: {
  input: {
    title: string
    startAt: Date | string
    endAt: Date | string
    allDay?: boolean | null
    calendarId?: string | null
    location?: string | null
    notes?: string | null
    todoId?: string | null
  }
}) =>
  asUserInput(async () => {
    const created = await createLocalCalendarEvent({
      title: input.title,
      startAt: input.startAt,
      endAt: input.endAt,
      allDay: input.allDay,
      calendarId: input.calendarId,
      location: input.location,
      notes: input.notes,
    })

    if (input.todoId) {
      await db.calendarTodo.update({
        where: { id: input.todoId },
        data: {
          status: 'SCHEDULED',
          calendarEventId: created.id,
          calendarId: created.calendarId,
          calendarTitle: created.calendarTitle,
          scheduledStartAt: new Date(created.startAt),
          scheduledEndAt: new Date(created.endAt),
        },
      })
    }

    return { ...created, binding: null }
  })

export const updateCalendarEvent = async ({
  input,
}: {
  input: {
    id: string
    title?: string | null
    startAt?: Date | string | null
    endAt?: Date | string | null
    allDay?: boolean | null
    calendarId?: string | null
    location?: string | null
    notes?: string | null
  }
}) =>
  asUserInput(async () => {
    const updated = await updateLocalCalendarEvent(input)
    await db.calendarTodo.updateMany({
      where: { calendarEventId: updated.id },
      data: {
        title: updated.title,
        calendarId: updated.calendarId,
        calendarTitle: updated.calendarTitle,
        scheduledStartAt: new Date(updated.startAt),
        scheduledEndAt: new Date(updated.endAt),
      },
    })
    return { ...updated, binding: null }
  })

export const deleteCalendarEvent = async ({ id }: { id: string }) =>
  asUserInput(async () => {
    await deleteLocalCalendarEvent(id)
    await db.calendarEventBinding.deleteMany({ where: { eventId: id } })
    await db.calendarTodo.updateMany({
      where: { calendarEventId: id },
      data: {
        status: 'TODO',
        calendarEventId: null,
        calendarId: null,
        calendarTitle: null,
        scheduledStartAt: null,
        scheduledEndAt: null,
      },
    })
    return true
  })

export const createCalendarTodo = async ({
  input,
}: {
  input: {
    title: string
    notes?: string | null
    category?: string | null
    priority?: string | null
    estimatedMinutes?: number | null
    dueAt?: Date | string | null
    projectId?: string | null
    autoDispatchScenarioKey?: string | null
  }
}) => {
  const title = String(input.title || '').trim()
  if (!title || title.length > 200) {
    throw new UserInputError('待办标题需为 1～200 个字符')
  }
  const priority = ALLOWED_PRIORITIES.has(String(input.priority || 'P1'))
    ? String(input.priority || 'P1')
    : 'P1'
  const estimated = Math.min(
    Math.max(Math.round(Number(input.estimatedMinutes || 30)), 5),
    480
  )
  const created = await db.calendarTodo.create({
    data: {
      title,
      notes: String(input.notes || '').trim(),
      category: normalizeCategory(input.category),
      priority,
      estimatedMinutes: estimated,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      projectId: input.projectId?.trim() || null,
      autoDispatchScenarioKey: input.autoDispatchScenarioKey?.trim() || null,
    },
  })
  return {
    ...created,
    autoDispatchScenarioKey: created.autoDispatchScenarioKey ?? null,
    projectName: null,
    linkedTaskStatus: null,
    linkedTaskTitle: null,
  }
}

export const updateCalendarTodo = async ({
  input,
}: {
  input: {
    id: string
    title?: string | null
    notes?: string | null
    category?: string | null
    status?: string | null
    priority?: string | null
    estimatedMinutes?: number | null
    dueAt?: Date | string | null
    projectId?: string | null
    autoDispatchScenarioKey?: string | null
  }
}) => {
  const data: Record<string, unknown> = {}
  if (input.title != null) {
    const title = String(input.title).trim()
    if (!title || title.length > 200) {
      throw new UserInputError('待办标题需为 1～200 个字符')
    }
    data.title = title
  }
  if (input.notes != null) data.notes = String(input.notes).trim()
  if (input.category != null) data.category = normalizeCategory(input.category)
  if (input.status != null) {
    const status = String(input.status).trim()
    if (!ALLOWED_TODO_STATUSES.has(status)) {
      throw new UserInputError('无效的待办状态')
    }
    data.status = status
  }
  if (input.priority != null && ALLOWED_PRIORITIES.has(input.priority)) {
    data.priority = input.priority
  }
  if (input.estimatedMinutes != null) {
    data.estimatedMinutes = Math.min(
      Math.max(Math.round(Number(input.estimatedMinutes)), 5),
      480
    )
  }
  if (input.dueAt !== undefined) {
    data.dueAt = input.dueAt ? new Date(input.dueAt) : null
  }
  if (input.projectId !== undefined) {
    data.projectId = input.projectId?.trim() || null
  }
  if (input.autoDispatchScenarioKey !== undefined) {
    data.autoDispatchScenarioKey = input.autoDispatchScenarioKey?.trim() || null
  }
  const updated = await db.calendarTodo.update({
    where: { id: input.id },
    data,
  })
  return {
    ...updated,
    autoDispatchScenarioKey: updated.autoDispatchScenarioKey ?? null,
    projectName: null,
    linkedTaskStatus: null,
    linkedTaskTitle: null,
  }
}

export const deleteCalendarTodo = async ({ id }: { id: string }) => {
  await db.calendarTodo.delete({ where: { id } })
  return true
}

export const delegateCalendarItem = async ({
  input,
}: {
  input: {
    todoId?: string | null
    eventId?: string | null
    calendarId?: string | null
    calendarTitle?: string | null
    eventTitle?: string | null
    eventStartAt?: Date | string | null
    eventEndAt?: Date | string | null
    eventLocation?: string | null
    eventNotes?: string | null
    agentSlug?: string | null
    tool: string
    projectId?: string | null
    readOnly?: boolean | null
    prompt?: string | null
  }
}) => {
  const tool = String(input.tool || '').trim()
  if (!ALLOWED_TOOLS.has(tool)) {
    throw new UserInputError(
      '仅支持 codex / deepseek-harness / antigravity 本地工具'
    )
  }
  const agentSlug = input.agentSlug?.trim() || DEFAULT_CALENDAR_AGENT
  const readOnly = input.readOnly !== false
  const extraPrompt = String(input.prompt || '').trim()

  let title = ''
  let briefLines: string[] = []
  let priority = 'P1'
  let projectId = input.projectId?.trim() || null

  if (input.todoId) {
    const todo = await db.calendarTodo.findUnique({
      where: { id: input.todoId },
    })
    if (!todo) throw new UserInputError('待办事项不存在')
    title = `[待办协办] ${todo.title}`.slice(0, 120)
    priority = todo.priority || 'P1'
    projectId = projectId || todo.projectId || null
    briefLines = [
      '请协助推进以下待办事项：',
      `- 待办标题：${todo.title}`,
      `- 分类：${todo.category || '工作'}`,
      `- 优先级：${priority} · 预计耗时：${todo.estimatedMinutes} 分钟`,
      ...(todo.scheduledStartAt && todo.scheduledEndAt
        ? [
            `- 已排期时间：${todo.scheduledStartAt.toISOString()} ~ ${todo.scheduledEndAt.toISOString()}`,
          ]
        : []),
      ...(todo.notes ? ['', '背景备注：', todo.notes] : []),
    ]
  } else if (input.eventId && input.eventTitle) {
    title = `[日程协办] ${input.eventTitle}`.slice(0, 120)
    briefLines = [
      '请协助准备或跟进以下本地日历日程：',
      `- 日程标题：${input.eventTitle}`,
      ...(input.calendarTitle ? [`- 所属日历：${input.calendarTitle}`] : []),
      ...(input.eventStartAt && input.eventEndAt
        ? [
            `- 日程时间：${new Date(input.eventStartAt).toISOString()} ~ ${new Date(input.eventEndAt).toISOString()}`,
          ]
        : []),
      ...(input.eventLocation ? [`- 地点：${input.eventLocation}`] : []),
      ...(input.eventNotes ? ['', '日程备注：', input.eventNotes] : []),
    ]
  } else {
    throw new UserInputError('请指定要指派的待办或日程事件')
  }

  if (readOnly) {
    briefLines.push(
      '',
      '【安全边界】本次为只读准备/分析任务，禁止修改仓库文件、日程或外部系统。'
    )
  }
  if (extraPrompt) {
    briefLines.push('', '补充要求：', extraPrompt.slice(0, 1000))
  }

  const brief = briefLines.join('\n').slice(0, 4000)
  const created = await createTask({
    input: {
      title,
      brief,
      acceptance: '输出清晰可执行的准备清单、结论或行动建议。',
      agentSlug,
      priority,
      readOnly,
      mode: 'auto',
      projectId,
    },
  })

  await dispatchTask({
    id: created.id,
    tool,
    mode: 'auto',
  })

  if (input.todoId) {
    await db.calendarTodo.update({
      where: { id: input.todoId },
      data: { status: 'DELEGATED', linkedTaskId: created.id },
    })
  } else if (input.eventId && input.eventStartAt && input.eventEndAt) {
    const existing = await db.calendarEventBinding.findFirst({
      where: { eventId: input.eventId },
    })
    if (existing) {
      await db.calendarEventBinding.update({
        where: { id: existing.id },
        data: {
          eventTitle: input.eventTitle || existing.eventTitle,
          eventStartAt: new Date(input.eventStartAt),
          eventEndAt: new Date(input.eventEndAt),
          agentSlug,
          tool,
          prompt: extraPrompt,
          linkedTaskId: created.id,
        },
      })
    } else {
      await db.calendarEventBinding.create({
        data: {
          eventId: input.eventId,
          calendarId: input.calendarId || null,
          calendarTitle: input.calendarTitle || null,
          eventTitle: input.eventTitle || '',
          eventStartAt: new Date(input.eventStartAt),
          eventEndAt: new Date(input.eventEndAt),
          bindingMode: 'DELEGATE_TASK',
          agentSlug,
          tool,
          prompt: extraPrompt,
          linkedTaskId: created.id,
        },
      })
    }
  }

  return {
    taskId: created.id,
    taskTitle: created.title,
    agentSlug,
    tool,
  }
}

export const requestCalendarAccess = async () => {
  const { status } = await listLocalCalendars()
  return status
}

export const openCalendarPrivacySettings = async () =>
  asUserInput(async () => {
    await openMacCalendarPrivacySettings()
    return true
  })
