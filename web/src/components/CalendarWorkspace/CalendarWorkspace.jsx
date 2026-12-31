import { useEffect, useMemo, useState } from 'react'

import {
  Alert,
  AutoComplete,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Flex,
  Form,
  Input,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Switch,
  Tag,
  Tooltip,
} from 'antd'
import dayjs from 'dayjs'
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  MapPin,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

import AutomationHistoryDrawer from './AutomationHistoryDrawer'
import { expandAutomationsForRange } from './automationSchedule'
import AutomationWorkspacePanel from './AutomationWorkspacePanel'

export const CALENDAR_WORKSPACE_QUERY = gql`
  query CalendarWorkspaceData(
    $from: DateTime!
    $to: DateTime!
    $calendarId: String
  ) {
    calendarWorkspace(from: $from, to: $to, calendarId: $calendarId) {
      status {
        available
        permission
        error
      }
      calendars {
        id
        title
        source
        colorHex
        writable
        isDefault
      }
      events {
        id
        externalId
        title
        startAt
        endAt
        allDay
        location
        notes
        calendarId
        calendarTitle
        calendarColorHex
        writable
        binding {
          id
          eventId
          bindingMode
          agentSlug
          tool
          prompt
          linkedTaskId
          linkedTaskStatus
          linkedTaskTitle
        }
      }
      todos {
        id
        title
        notes
        category
        status
        priority
        estimatedMinutes
        dueAt
        projectId
        projectName
        calendarEventId
        calendarId
        calendarTitle
        scheduledStartAt
        scheduledEndAt
        linkedTaskId
        linkedTaskStatus
        linkedTaskTitle
        autoDispatchScenarioKey
        createdAt
        updatedAt
      }
      freeSlots {
        startAt
        endAt
        durationMinutes
      }
    }
    workspaceProjects {
      id
      name
    }
    localAgentProjects {
      id
      key
      name
      rootPath
      platforms
    }
    scenarioWorkspace {
      scenarios {
        key
        name
        readOnly
        templateConfig {
          guardrailMode
        }
      }
    }
    automations {
      id
      source
      editable
      scenarioId
      scenarioKey
      threadKey
      name
      description
      tool
      agentSlug
      projectId
      projectName
      readOnly
      fallbackTool
      skills
      prompt
      status
      enabled
      schedule {
        kind
        hour
        minute
        weekday
        weekdays
        intervalHours
        timezone
        rawExpression
        summary
      }
      lastRunAt
      lastRunStatus
      lastRunId
      lastTaskId
      targetThreadId
      cwdPath
      configPath
      updatedAt
    }
  }
`

const CREATE_EVENT = gql`
  mutation CreateCalendarEvent($input: CreateCalendarEventInput!) {
    createCalendarEvent(input: $input) {
      id
      title
    }
  }
`

const UPDATE_EVENT = gql`
  mutation UpdateCalendarEvent($input: UpdateCalendarEventInput!) {
    updateCalendarEvent(input: $input) {
      id
      title
    }
  }
`

const DELETE_EVENT = gql`
  mutation DeleteCalendarEvent($id: String!) {
    deleteCalendarEvent(id: $id)
  }
`

const CREATE_TODO = gql`
  mutation CreateCalendarTodo($input: CreateCalendarTodoInput!) {
    createCalendarTodo(input: $input) {
      id
      title
      category
    }
  }
`

const UPDATE_TODO = gql`
  mutation UpdateCalendarTodo($input: UpdateCalendarTodoInput!) {
    updateCalendarTodo(input: $input) {
      id
      status
      category
    }
  }
`

const DELETE_TODO = gql`
  mutation DeleteCalendarTodo($id: ID!) {
    deleteCalendarTodo(id: $id)
  }
`

const DELEGATE_ITEM = gql`
  mutation DelegateCalendarItem($input: DelegateCalendarItemInput!) {
    delegateCalendarItem(input: $input) {
      taskId
      taskTitle
      agentSlug
      tool
    }
  }
`

const REQUEST_CALENDAR_ACCESS = gql`
  mutation RequestCalendarAccess {
    requestCalendarAccess {
      available
      permission
      error
    }
  }
`

const OPEN_CALENDAR_SETTINGS = gql`
  mutation OpenCalendarPrivacySettings {
    openCalendarPrivacySettings
  }
`

const TOOL_OPTIONS = [
  { value: 'codex', label: 'Codex' },
  { value: 'deepseek-harness', label: 'DeepSeek Harness (dsh)' },
  { value: 'antigravity', label: 'Antigravity (agy)' },
]

const PRIORITY_COLOR = { P0: 'red', P1: 'orange', P2: 'default' }
const PRESET_CATEGORIES = [
  { value: '工作', color: 'blue', defaultAgent: 'main-agent' },
  { value: '运维', color: 'orange', defaultAgent: 'platform-operations-agent' },
  { value: '产品', color: 'purple', defaultAgent: 'product-solution-agent' },
  { value: '学习', color: 'cyan', defaultAgent: 'learning-thinking-agent' },
  {
    value: '生活',
    color: 'green',
    defaultAgent: 'personal-executive-assistant-agent',
  },
]
const CATEGORY_CALENDAR_STORAGE_KEY = 'flock.calendar.categoryCalendarMap'
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

const categoryColor = (cat) =>
  PRESET_CATEGORIES.find((item) => item.value === cat)?.color || 'geekblue'

const defaultAgentForCategory = (cat) =>
  PRESET_CATEGORIES.find((item) => item.value === cat)?.defaultAgent ||
  'personal-executive-assistant-agent'

const readCategoryCalendarMap = () => {
  try {
    const raw = window.localStorage.getItem(CATEGORY_CALENDAR_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const saveCategoryCalendarPref = (category, calendarId) => {
  if (!category || !calendarId) return
  try {
    const current = readCategoryCalendarMap()
    window.localStorage.setItem(
      CATEGORY_CALENDAR_STORAGE_KEY,
      JSON.stringify({ ...current, [category]: calendarId })
    )
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

const formatShortDate = (dateKey) => {
  if (!dateKey || dateKey.length < 10) return dateKey || ''
  return dateKey.slice(5)
}
const TODO_STATUS_META = {
  TODO: { label: '待排期', color: 'default' },
  SCHEDULED: { label: '已入日历', color: 'blue' },
  DELEGATED: { label: '已派 AI', color: 'purple' },
  DONE: { label: '已完成', color: 'success' },
}

const PERMISSION_LABEL = {
  fullAccess: '已授权读写',
  writeOnly: '仅可写入',
  denied: '未授权',
  restricted: '系统受限',
  notDetermined: '待授权',
  unavailable: '不可用',
}

const toLocalInput = (value) => {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

const formatTime = (iso) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

const formatDayHeading = (dateKey) => {
  const d = new Date(`${dateKey}T12:00:00`)
  if (Number.isNaN(d.getTime())) return dateKey
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(d)
}

const dayKeyOf = (iso) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const computeRange = (anchor, mode) => {
  if (mode === 'month') {
    const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
    const startWeekday = monthStart.getDay() || 7
    const gridStart = new Date(monthStart)
    gridStart.setDate(monthStart.getDate() - startWeekday + 1)
    gridStart.setHours(0, 0, 0, 0)

    const monthEnd = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
    const endWeekday = monthEnd.getDay() || 7
    const gridEnd = new Date(monthEnd)
    gridEnd.setDate(monthEnd.getDate() + (7 - endWeekday))
    gridEnd.setHours(23, 59, 59, 999)

    const monthCells = []
    const cursor = new Date(gridStart)
    while (cursor <= gridEnd) {
      monthCells.push({
        key: dayKeyOf(cursor),
        dayNumber: cursor.getDate(),
        inCurrentMonth: cursor.getMonth() === anchor.getMonth(),
      })
      cursor.setDate(cursor.getDate() + 1)
    }

    return {
      from: gridStart.toISOString(),
      to: gridEnd.toISOString(),
      monthCells,
    }
  }

  const start = new Date(anchor)
  start.setHours(0, 0, 0, 0)
  if (mode === 'week') {
    const weekday = start.getDay() || 7
    start.setDate(start.getDate() - weekday + 1)
  }
  const end = new Date(start)
  end.setDate(start.getDate() + (mode === 'week' ? 7 : 1))
  end.setMilliseconds(end.getMilliseconds() - 1)
  return { from: start.toISOString(), to: end.toISOString(), monthCells: [] }
}

const defaultSlotFrom = (anchor, durationMinutes = 30) => {
  const start = new Date(anchor)
  start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0)
  if (start.getHours() < 9) start.setHours(9, 0, 0, 0)
  const end = new Date(start.getTime() + durationMinutes * 60_000)
  return { startAt: toLocalInput(start), endAt: toLocalInput(end) }
}

export default function CalendarWorkspace({
  agents = [],
  onOpenSidebar,
  onOpenTask,
  onOpenThread,
  onOpenRun,
  openAutomationId = null,
  onOpenAutomationHandled,
}) {
  const [sectionTab, setSectionTab] = useState('calendar')
  const [showAutomationsOnCalendar, setShowAutomationsOnCalendar] = useState(
    () => {
      try {
        const stored = window.localStorage.getItem(
          'pdt-calendar-show-automations'
        )
        return stored === null ? true : stored === 'true'
      } catch {
        return true
      }
    }
  )
  const [viewMode, setViewMode] = useState('day')
  const [anchorDate, setAnchorDate] = useState(() => new Date())
  const [selectedDayKey, setSelectedDayKey] = useState(() =>
    dayKeyOf(new Date())
  )
  const [calendarFilter, setCalendarFilter] = useState(null)
  const [todoFilter, setTodoFilter] = useState('open')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [newTodoTitle, setNewTodoTitle] = useState('')
  const [newTodoCategory, setNewTodoCategory] = useState('工作')
  const [newTodoDueDate, setNewTodoDueDate] = useState('')
  const [newTodoPriority, setNewTodoPriority] = useState('P1')
  const [newTodoMinutes, setNewTodoMinutes] = useState(30)
  const [newTodoAutoScenario, setNewTodoAutoScenario] = useState(null)
  const [notice, setNotice] = useState(null)
  const [delegatedTask, setDelegatedTask] = useState(null)

  const [eventModal, setEventModal] = useState(null)
  const [delegateModal, setDelegateModal] = useState(null)
  const [historyAutomation, setHistoryAutomation] = useState(null)

  const range = useMemo(
    () => computeRange(anchorDate, viewMode),
    [anchorDate, viewMode]
  )

  const { data, loading, error, refetch } = useQuery(CALENDAR_WORKSPACE_QUERY, {
    variables: {
      from: range.from,
      to: range.to,
      calendarId: calendarFilter || undefined,
    },
    fetchPolicy: 'cache-and-network',
  })

  const [createEvent, { loading: creatingEvent }] = useMutation(CREATE_EVENT)
  const [updateEvent, { loading: updatingEvent }] = useMutation(UPDATE_EVENT)
  const [deleteEvent] = useMutation(DELETE_EVENT)
  const [createTodo, { loading: creatingTodo }] = useMutation(CREATE_TODO)
  const [updateTodo] = useMutation(UPDATE_TODO)
  const [deleteTodo] = useMutation(DELETE_TODO)
  const [delegateItem, { loading: delegating }] = useMutation(DELEGATE_ITEM)
  const [requestAccess, { loading: requestingAccess }] = useMutation(
    REQUEST_CALENDAR_ACCESS
  )
  const [openPrivacySettings, { loading: openingSettings }] = useMutation(
    OPEN_CALENDAR_SETTINGS
  )

  const workspace = data?.calendarWorkspace
  const status = workspace?.status
  const calendars = useMemo(() => workspace?.calendars || [], [workspace])
  const writableCalendars = useMemo(
    () => calendars.filter((cal) => cal.writable),
    [calendars]
  )
  const events = useMemo(() => workspace?.events || [], [workspace])
  const todos = useMemo(() => workspace?.todos || [], [workspace])
  const freeSlots = useMemo(() => workspace?.freeSlots || [], [workspace])
  const projects = useMemo(() => {
    const managed = data?.workspaceProjects || []
    const seen = new Set(managed.map((p) => p.id))
    const locals = (data?.localAgentProjects || [])
      .filter((item) => item?.id && !seen.has(item.id))
      .map((item) => ({
        id: item.id,
        name: `${item.name} · 本地`,
        isLocal: true,
      }))
    return [...managed, ...locals]
  }, [data])
  const readOnlyScenarios = useMemo(
    () =>
      (data?.scenarioWorkspace?.scenarios || []).filter(
        (item) =>
          item.readOnly || item.templateConfig?.guardrailMode === 'READ_ONLY'
      ),
    [data]
  )
  const automations = useMemo(() => data?.automations || [], [data])

  useEffect(() => {
    if (!openAutomationId || !automations.length) return
    const target = automations.find((item) => item.id === openAutomationId)
    if (!target) return
    setSectionTab('automations')
    setHistoryAutomation(target)
    onOpenAutomationHandled?.()
  }, [openAutomationId, automations, onOpenAutomationHandled])

  const projectedAutomations = useMemo(() => {
    if (!showAutomationsOnCalendar) {
      return { byDay: new Map(), items: [] }
    }
    const fromIso =
      viewMode === 'month' && range.monthCells?.length
        ? `${range.monthCells[0].key}T00:00:00.000`
        : range.from
    const toIso =
      viewMode === 'month' && range.monthCells?.length
        ? `${range.monthCells[range.monthCells.length - 1].key}T23:59:59.999`
        : range.to
    return expandAutomationsForRange(automations, fromIso, toIso)
  }, [automations, range, showAutomationsOnCalendar, viewMode])

  const toggleShowAutomations = (checked) => {
    setShowAutomationsOnCalendar(checked)
    try {
      window.localStorage.setItem(
        'pdt-calendar-show-automations',
        String(checked)
      )
    } catch {
      // Ignore storage errors in private browsing.
    }
  }

  const handleOpenAutomationThread = (item) => {
    if (!item?.threadKey) return
    if (item.threadKey.startsWith('run:') && onOpenRun) {
      onOpenRun(item.threadKey.slice('run:'.length))
      return
    }
    if (onOpenThread) {
      onOpenThread(item.threadKey)
    }
  }

  const renderAutomationRow = (occ, showSource = false) => {
    const item = occ.automation
    const sourceLabel =
      item.source === 'flock'
        ? 'Flock'
        : item.source === 'codex'
          ? 'Codex'
          : item.source === 'antigravity'
            ? 'AGY'
            : 'DSH'
    return (
      <div key={occ.key} className="calendar-automation-item">
        <button
          type="button"
          className="calendar-automation-main"
          aria-label={`查看历史输出 ${item.name}`}
          onClick={() => setHistoryAutomation(item)}
        >
          <AgentToolIcon tool={item.tool} size={13} />
          <span className="calendar-automation-time">{occ.timeLabel}</span>
          <span className="calendar-automation-name">{item.name}</span>
          {showSource && (
            <span className="calendar-automation-source">{sourceLabel}</span>
          )}
        </button>
        <div className="calendar-automation-actions">
          <Button
            size="small"
            icon={<History size={12} />}
            onClick={() => setHistoryAutomation(item)}
          >
            历史输出
          </Button>
          {item.threadKey ? (
            <Button
              size="small"
              icon={<MessageSquare size={12} />}
              onClick={() => handleOpenAutomationThread(item)}
            >
              对话
            </Button>
          ) : (
            <Tooltip title="暂无关联对话，可先打开历史输出查看或前往自动化任务试跑">
              <Button size="small" icon={<MessageSquare size={12} />} disabled>
                对话
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
    )
  }

  const todayKey = useMemo(() => dayKeyOf(new Date()), [])

  const groupedEvents = useMemo(() => {
    const groups = new Map()
    for (const event of events) {
      const key = dayKeyOf(event.startAt) || 'other'
      const bucket = groups.get(key) || []
      bucket.push(event)
      groups.set(key, bucket)
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [events])

  const eventsByDay = useMemo(() => new Map(groupedEvents), [groupedEvents])

  const dayGroupKeys = useMemo(() => {
    const keys = new Set(eventsByDay.keys())
    if (showAutomationsOnCalendar) {
      for (const dayKey of projectedAutomations.byDay.keys()) {
        keys.add(dayKey)
      }
    }
    return [...keys].sort((a, b) => a.localeCompare(b))
  }, [eventsByDay, projectedAutomations, showAutomationsOnCalendar])

  const dueTodosByDay = useMemo(() => {
    const map = new Map()
    for (const todo of todos) {
      if (todo.status === 'DONE' || !todo.dueAt) continue
      const key = dayKeyOf(todo.dueAt)
      if (!key) continue
      const bucket = map.get(key) || []
      bucket.push(todo)
      map.set(key, bucket)
    }
    return map
  }, [todos])

  const allCategories = useMemo(() => {
    const seen = new Set(PRESET_CATEGORIES.map((item) => item.value))
    for (const todo of todos) {
      const cat = String(todo.category || '').trim()
      if (cat) seen.add(cat)
    }
    return [...seen]
  }, [todos])

  const visibleTodos = useMemo(() => {
    return todos.filter((todo) => {
      if (todoFilter === 'done' && todo.status !== 'DONE') return false
      if (todoFilter === 'open' && todo.status === 'DONE') return false
      if (categoryFilter !== 'ALL') {
        return (todo.category || '工作') === categoryFilter
      }
      return true
    })
  }, [categoryFilter, todoFilter, todos])

  const modalConflicts = useMemo(() => {
    if (!eventModal?.startAt || !eventModal?.endAt) return []
    const start = new Date(eventModal.startAt).getTime()
    const end = new Date(eventModal.endAt).getTime()
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return []
    }
    return events.filter((event) => {
      if (event.allDay) return false
      if (eventModal.id && event.id === eventModal.id) return false
      const evStart = Date.parse(event.startAt)
      const evEnd = Date.parse(event.endAt)
      return evStart < end && evEnd > start
    })
  }, [eventModal, events])

  const handleRequestAccess = async () => {
    setNotice(null)
    try {
      const res = await requestAccess()
      const next = res.data?.requestCalendarAccess
      if (next?.available) {
        setNotice({ type: 'success', text: '已获得本地日历访问权限' })
      } else {
        setNotice({
          type: 'warning',
          text:
            next?.error ||
            '尚未获得日历访问权限，可点击「打开系统日历设置」开启。',
        })
      }
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '申请日历授权失败' })
    }
  }

  const handleOpenCalendarSettings = async () => {
    setNotice(null)
    try {
      await openPrivacySettings()
      setNotice({
        type: 'info',
        text: '已尝试打开 macOS「系统设置 → 隐私与安全性 → 日历」，授权后点击刷新即可。',
      })
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '无法拉起系统设置' })
    }
  }

  const defaultWritableCalId =
    writableCalendars.find((c) => c.isDefault)?.id ||
    writableCalendars[0]?.id ||
    ''

  const shiftDate = (delta) => {
    if (viewMode === 'month') {
      const next = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth() + delta,
        1
      )
      setAnchorDate(next)
      setSelectedDayKey(dayKeyOf(next))
      return
    }
    const next = new Date(anchorDate)
    next.setDate(next.getDate() + (viewMode === 'week' ? delta * 7 : delta))
    setAnchorDate(next)
    setSelectedDayKey(dayKeyOf(next))
  }

  const openCreateEvent = (todo = null, preferredDayKey = null) => {
    const duration = todo?.estimatedMinutes || 30
    let fallback
    if (preferredDayKey) {
      const start = new Date(`${preferredDayKey}T10:00:00`)
      const end = new Date(start.getTime() + duration * 60_000)
      fallback = { startAt: toLocalInput(start), endAt: toLocalInput(end) }
    } else if (freeSlots[0]) {
      fallback = {
        startAt: toLocalInput(freeSlots[0].startAt),
        endAt: toLocalInput(
          new Date(Date.parse(freeSlots[0].startAt) + duration * 60_000)
        ),
      }
    } else {
      fallback = defaultSlotFrom(anchorDate, duration)
    }
    const rememberedCalId = todo?.category
      ? readCategoryCalendarMap()[todo.category]
      : null
    const validRememberedCal =
      rememberedCalId &&
      writableCalendars.some((cal) => cal.id === rememberedCalId)
        ? rememberedCalId
        : null
    setEventModal({
      mode: 'create',
      todoId: todo?.id || null,
      todoCategory: todo?.category || null,
      title: todo?.title || '',
      calendarId: validRememberedCal || defaultWritableCalId,
      startAt: fallback.startAt,
      endAt: fallback.endAt,
      location: '',
      notes: todo?.notes || '',
    })
  }

  const openEditEvent = (event) => {
    setEventModal({
      mode: 'edit',
      id: event.id,
      title: event.title,
      calendarId: event.calendarId,
      startAt: toLocalInput(event.startAt),
      endAt: toLocalInput(event.endAt),
      location: event.location || '',
      notes: event.notes || '',
    })
  }

  const openDelegateForEvent = (event) => {
    setDelegateModal({
      kind: 'event',
      event,
      title: event.title,
      agentSlug:
        event.binding?.agentSlug || 'personal-executive-assistant-agent',
      tool: event.binding?.tool || 'codex',
      projectId: null,
      readOnly: true,
      prompt: event.binding?.prompt || '',
    })
  }

  const openDelegateForTodo = (todo) => {
    setDelegateModal({
      kind: 'todo',
      todo,
      title: todo.title,
      agentSlug: defaultAgentForCategory(todo.category),
      tool: 'codex',
      projectId: todo.projectId || null,
      readOnly: true,
      prompt: '',
    })
  }

  const handleAddTodo = async () => {
    const title = newTodoTitle.trim()
    if (!title) return
    setNotice(null)
    const category = newTodoCategory.trim() || '工作'
    const dueAt = newTodoDueDate
      ? new Date(`${newTodoDueDate}T23:59:59`).toISOString()
      : undefined
    try {
      await createTodo({
        variables: {
          input: {
            title,
            category,
            priority: newTodoPriority,
            estimatedMinutes: newTodoMinutes,
            ...(dueAt ? { dueAt } : {}),
            ...(newTodoAutoScenario
              ? { autoDispatchScenarioKey: newTodoAutoScenario }
              : {}),
          },
        },
      })
      setNewTodoTitle('')
      setNewTodoDueDate('')
      setNewTodoAutoScenario(null)
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '新增待办失败' })
    }
  }

  const handleToggleTodo = async (todo) => {
    try {
      await updateTodo({
        variables: {
          input: {
            id: todo.id,
            status: todo.status === 'DONE' ? 'TODO' : 'DONE',
          },
        },
      })
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '更新待办失败' })
    }
  }

  const handleSaveEvent = async () => {
    if (!eventModal) return
    const title = eventModal.title.trim()
    if (!title) {
      setNotice({ type: 'warning', text: '请输入日程标题' })
      return
    }
    const start = new Date(eventModal.startAt)
    const end = new Date(eventModal.endAt)
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      setNotice({ type: 'warning', text: '结束时间必须晚于开始时间' })
      return
    }
    setNotice(null)
    try {
      if (eventModal.mode === 'edit') {
        await updateEvent({
          variables: {
            input: {
              id: eventModal.id,
              title,
              calendarId: eventModal.calendarId || undefined,
              startAt: start.toISOString(),
              endAt: end.toISOString(),
              location: eventModal.location,
              notes: eventModal.notes,
            },
          },
        })
        setNotice({ type: 'success', text: '已更新本地日历日程' })
      } else {
        await createEvent({
          variables: {
            input: {
              title,
              calendarId: eventModal.calendarId || undefined,
              startAt: start.toISOString(),
              endAt: end.toISOString(),
              location: eventModal.location,
              notes: eventModal.notes,
              ...(eventModal.todoId ? { todoId: eventModal.todoId } : {}),
            },
          },
        })
        if (eventModal.todoCategory && eventModal.calendarId) {
          saveCategoryCalendarPref(
            eventModal.todoCategory,
            eventModal.calendarId
          )
        }
        setNotice({
          type: 'success',
          text: eventModal.todoId
            ? '已排期并写入本地日历'
            : '已写入本地日历日程',
        })
      }
      setEventModal(null)
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '保存日程失败' })
    }
  }

  const handleDeleteEvent = async (id) => {
    setNotice(null)
    try {
      await deleteEvent({ variables: { id } })
      setNotice({ type: 'success', text: '已从本地日历删除该日程' })
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '删除日程失败' })
    }
  }

  const handleDelegateSubmit = async () => {
    if (!delegateModal) return
    setNotice(null)
    setDelegatedTask(null)
    try {
      const input =
        delegateModal.kind === 'todo'
          ? {
              todoId: delegateModal.todo.id,
              agentSlug: delegateModal.agentSlug,
              tool: delegateModal.tool,
              projectId: delegateModal.projectId || undefined,
              readOnly: delegateModal.readOnly,
              prompt: delegateModal.prompt.trim() || undefined,
            }
          : {
              eventId: delegateModal.event.id,
              calendarId: delegateModal.event.calendarId,
              calendarTitle: delegateModal.event.calendarTitle,
              eventTitle: delegateModal.event.title,
              eventStartAt: delegateModal.event.startAt,
              eventEndAt: delegateModal.event.endAt,
              eventLocation: delegateModal.event.location,
              eventNotes: delegateModal.event.notes,
              agentSlug: delegateModal.agentSlug,
              tool: delegateModal.tool,
              projectId: delegateModal.projectId || undefined,
              readOnly: delegateModal.readOnly,
              prompt: delegateModal.prompt.trim() || undefined,
            }
      const res = await delegateItem({ variables: { input } })
      const created = res.data.delegateCalendarItem
      setDelegatedTask(created)
      setDelegateModal(null)
      setNotice({
        type: 'success',
        text: `已指派给 ${created.agentSlug}（${created.tool}）：${created.taskTitle}`,
      })
      await refetch()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || '指派 AI 失败' })
    }
  }

  const agentOptions = useMemo(() => {
    if (!agents.length) {
      return [
        {
          value: 'personal-executive-assistant-agent',
          label: '个人执行助理 (personal-executive-assistant-agent)',
        },
      ]
    }
    return agents.map((agent) => ({
      value: agent.slug,
      label: `${agent.name} (${agent.slug})`,
    }))
  }, [agents])

  const rangeLabel = useMemo(() => {
    if (viewMode === 'month') {
      return `${anchorDate.getFullYear()}年${anchorDate.getMonth() + 1}月`
    }
    const start = new Date(range.from)
    if (viewMode === 'day') {
      return formatDayHeading(dayKeyOf(range.from))
    }
    const end = new Date(range.to)
    return `${start.getMonth() + 1}月${start.getDate()}日 - ${end.getMonth() + 1}月${end.getDate()}日`
  }, [anchorDate, range, viewMode])

  const renderEventCard = (event) => (
    <article key={event.id} className="calendar-event-card">
      <span
        className="calendar-color-dot"
        style={{ background: event.calendarColorHex }}
        aria-hidden="true"
      />
      <div className="calendar-event-body">
        <Flex justify="space-between" align="flex-start" gap={8} wrap="wrap">
          <div>
            <strong>{event.title}</strong>
            <div className="calendar-event-meta">
              <span>
                <Clock3 size={12} aria-hidden="true" />{' '}
                {event.allDay
                  ? '全天'
                  : `${formatTime(event.startAt)} - ${formatTime(event.endAt)}`}
              </span>
              <span>{event.calendarTitle}</span>
              {event.location && (
                <span>
                  <MapPin size={12} aria-hidden="true" /> {event.location}
                </span>
              )}
            </div>
          </div>
          <Flex gap={4} wrap="wrap">
            {event.binding?.linkedTaskId && onOpenTask && (
              <Tag
                color="purple"
                style={{ cursor: 'pointer' }}
                onClick={() => onOpenTask(event.binding.linkedTaskId)}
              >
                AI：{event.binding.linkedTaskStatus || '已指派'}
              </Tag>
            )}
            <Button
              size="small"
              icon={<Sparkles size={13} />}
              onClick={() => openDelegateForEvent(event)}
            >
              指派 AI
            </Button>
            {event.writable && (
              <>
                <Button
                  size="small"
                  aria-label={`编辑日程 ${event.title}`}
                  icon={<Pencil size={13} />}
                  onClick={() => openEditEvent(event)}
                />
                <Popconfirm
                  title="确认删除这条本地日历日程？"
                  okText="删除"
                  cancelText="取消"
                  onConfirm={() => void handleDeleteEvent(event.id)}
                >
                  <Button
                    size="small"
                    danger
                    aria-label={`删除日程 ${event.title}`}
                    icon={<Trash2 size={13} />}
                  />
                </Popconfirm>
              </>
            )}
          </Flex>
        </Flex>
        {event.notes && <p className="calendar-event-notes">{event.notes}</p>}
      </div>
    </article>
  )

  return (
    <section className="workspace-view calendar-workspace">
      <div className="page-intro">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="section-kicker">时间与协办</div>
          <h1>日程与待办</h1>
          <p>
            直连本机 macOS
            日历（EventKit），管理待办排期与冲突检测，并一键指派数字员工协办。
          </p>
        </div>
        <Flex gap={8} wrap="wrap" align="center" style={{ marginLeft: 'auto' }}>
          <Segmented
            value={sectionTab}
            onChange={setSectionTab}
            options={[
              { value: 'calendar', label: '日程与待办' },
              {
                value: 'automations',
                label: `自动化任务 (${automations.length})`,
              },
            ]}
          />
          {sectionTab === 'calendar' && status && (
            <Tag color={status.available ? 'success' : 'warning'}>
              本地日历：
              {PERMISSION_LABEL[status.permission] || status.permission}
            </Tag>
          )}
          {sectionTab === 'calendar' && (
            <>
              <Button
                type="primary"
                icon={<CalendarPlus size={15} />}
                disabled={!writableCalendars.length}
                onClick={() => openCreateEvent(null)}
              >
                新建日程
              </Button>
              <Button
                icon={<RefreshCw size={15} />}
                loading={loading}
                onClick={() => void refetch()}
              >
                刷新
              </Button>
            </>
          )}
        </Flex>
      </div>

      {error && (
        <Alert
          type="error"
          showIcon
          title={error.message}
          style={{ marginBottom: 12 }}
        />
      )}

      {sectionTab === 'automations' ? (
        <AutomationWorkspacePanel
          automations={automations}
          projects={projects}
          agents={agents}
          loading={loading}
          onRefresh={() => refetch()}
          onOpenThread={onOpenThread}
          onOpenRun={onOpenRun}
          onOpenTask={onOpenTask}
        />
      ) : (
        <>
          {status && !status.available && (
            <Alert
              type="warning"
              showIcon
              title="暂未连接本地 macOS 日历"
              description={
                status.error ||
                '请在「系统设置 → 隐私与安全性 → 日历」中允许 Flock 访问日历。右侧待办池与 AI 指派功能仍可正常使用。'
              }
              action={
                <Flex gap={8} wrap="wrap">
                  <Button
                    size="small"
                    type="primary"
                    loading={requestingAccess}
                    onClick={() => void handleRequestAccess()}
                  >
                    申请日历授权
                  </Button>
                  <Button
                    size="small"
                    loading={openingSettings}
                    onClick={() => void handleOpenCalendarSettings()}
                  >
                    打开系统日历设置
                  </Button>
                </Flex>
              }
              style={{ marginBottom: 12 }}
            />
          )}

          {notice && (
            <Alert
              type={notice.type}
              showIcon
              title={notice.text}
              closable
              onClose={() => {
                setNotice(null)
                setDelegatedTask(null)
              }}
              action={
                delegatedTask && onOpenTask ? (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => onOpenTask(delegatedTask.taskId)}
                  >
                    前往任务查看
                  </Button>
                ) : undefined
              }
              style={{ marginBottom: 12 }}
            />
          )}

          <Card size="small" style={{ marginBottom: 14 }}>
            <Flex justify="space-between" align="center" wrap="wrap" gap={10}>
              <Flex align="center" gap={8}>
                <Segmented
                  value={viewMode}
                  onChange={(value) => {
                    setViewMode(value)
                    if (value === 'month')
                      setSelectedDayKey(dayKeyOf(anchorDate))
                  }}
                  options={[
                    { value: 'day', label: '日视图' },
                    { value: 'week', label: '周视图' },
                    { value: 'month', label: '月视图' },
                  ]}
                />
                <Button
                  size="small"
                  aria-label="上一周期"
                  icon={<ChevronLeft size={14} />}
                  onClick={() => shiftDate(-1)}
                />
                <Button
                  size="small"
                  onClick={() => {
                    const now = new Date()
                    setAnchorDate(now)
                    setSelectedDayKey(dayKeyOf(now))
                  }}
                >
                  今天
                </Button>
                <Button
                  size="small"
                  aria-label="下一周期"
                  icon={<ChevronRight size={14} />}
                  onClick={() => shiftDate(1)}
                />
                <strong style={{ marginLeft: 4 }}>{rangeLabel}</strong>
              </Flex>
              <Flex align="center" gap={10} wrap="wrap">
                <div className="calendar-automation-toggle">
                  <Switch
                    id="calendar-show-automations"
                    size="small"
                    checked={showAutomationsOnCalendar}
                    onChange={toggleShowAutomations}
                    aria-label="显示定时任务"
                  />
                  <label htmlFor="calendar-show-automations">
                    显示定时任务
                  </label>
                </div>
                {calendars.length > 0 && (
                  <Select
                    allowClear
                    aria-label="筛选本地日历"
                    placeholder="全部日历"
                    style={{ minWidth: 180 }}
                    value={calendarFilter}
                    onChange={(value) => setCalendarFilter(value || null)}
                    options={calendars.map((cal) => ({
                      value: cal.id,
                      label: `${cal.title}${cal.writable ? '' : '（只读）'}`,
                    }))}
                  />
                )}
              </Flex>
            </Flex>
          </Card>

          <div className="calendar-workspace-grid">
            <Card
              size="small"
              title="本地日程"
              extra={
                <span className="task-muted" style={{ fontSize: 12 }}>
                  共 {events.length} 条
                </span>
              }
            >
              {viewMode === 'month' ? (
                <>
                  <div className="calendar-month-weekdays" aria-hidden="true">
                    {WEEKDAYS.map((day) => (
                      <span key={day}>{day}</span>
                    ))}
                  </div>
                  <div
                    className="calendar-month-grid"
                    role="grid"
                    aria-label="月视图日历"
                  >
                    {range.monthCells.map((cell) => {
                      const dayEvents = eventsByDay.get(cell.key) || []
                      const dayAutomations = showAutomationsOnCalendar
                        ? projectedAutomations.byDay.get(cell.key) || []
                        : []
                      const dayDueTodos = dueTodosByDay.get(cell.key) || []
                      const isToday = cell.key === todayKey
                      const isSelected = cell.key === selectedDayKey
                      const isOverdue = cell.key < todayKey
                      const combinedCount =
                        dayEvents.length + dayAutomations.length
                      const maxAutomationsShown = Math.max(
                        0,
                        3 - Math.min(dayEvents.length, 3)
                      )
                      return (
                        <button
                          key={cell.key}
                          type="button"
                          className={`calendar-month-cell ${cell.inCurrentMonth ? '' : 'is-other-month'} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                          aria-label={`${cell.key}，${dayEvents.length} 个日程${dayAutomations.length ? `，${dayAutomations.length} 个定时任务` : ''}${dayDueTodos.length ? `，${dayDueTodos.length} 条到期待办` : ''}`}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedDayKey(cell.key)}
                        >
                          <div className="calendar-month-cell-head">
                            <span className="calendar-month-day-num">
                              {cell.dayNumber}
                            </span>
                            {dayDueTodos.length > 0 && (
                              <span
                                className={`calendar-month-due-badge ${isOverdue ? 'is-overdue' : ''}`}
                              >
                                到期 {dayDueTodos.length}
                              </span>
                            )}
                          </div>
                          {dayEvents.slice(0, 3).map((ev) => (
                            <div key={ev.id} className="calendar-month-pill">
                              <span
                                className="calendar-month-pill-dot"
                                style={{ background: ev.calendarColorHex }}
                                aria-hidden="true"
                              />
                              <span className="calendar-month-pill-text">
                                {ev.title}
                              </span>
                            </div>
                          ))}
                          {dayAutomations
                            .slice(0, maxAutomationsShown)
                            .map((occ) => (
                              <div
                                key={occ.key}
                                className="calendar-month-pill calendar-automation-pill"
                              >
                                <AgentToolIcon
                                  tool={occ.automation.tool}
                                  size={11}
                                />
                                <span className="calendar-month-pill-text">
                                  {occ.timeLabel} {occ.automation.name}
                                </span>
                              </div>
                            ))}
                          {combinedCount > 3 && (
                            <span className="calendar-month-more">
                              +{combinedCount - 3}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>

                  <div className="calendar-selected-day-panel">
                    <Flex
                      justify="space-between"
                      align="center"
                      gap={8}
                      style={{ marginBottom: 8 }}
                    >
                      <strong>{formatDayHeading(selectedDayKey)}</strong>
                      <Button
                        size="small"
                        icon={<CalendarPlus size={13} />}
                        disabled={!writableCalendars.length}
                        onClick={() => openCreateEvent(null, selectedDayKey)}
                      >
                        在此日新建日程
                      </Button>
                    </Flex>
                    {(eventsByDay.get(selectedDayKey) || []).length === 0 ? (
                      <p className="task-board-empty">这一天暂无日程安排。</p>
                    ) : (
                      <div className="calendar-event-list">
                        {(eventsByDay.get(selectedDayKey) || []).map(
                          renderEventCard
                        )}
                      </div>
                    )}
                    {showAutomationsOnCalendar &&
                      (projectedAutomations.byDay.get(selectedDayKey) || [])
                        .length > 0 && (
                        <div className="calendar-automation-day-block">
                          <span className="task-muted" style={{ fontSize: 12 }}>
                            定时自动化：
                          </span>
                          <div className="calendar-automation-day-list">
                            {(
                              projectedAutomations.byDay.get(selectedDayKey) ||
                              []
                            ).map((occ) => renderAutomationRow(occ, false))}
                          </div>
                        </div>
                      )}
                    {(dueTodosByDay.get(selectedDayKey) || []).length > 0 && (
                      <div className="calendar-selected-due-list">
                        <span className="task-muted" style={{ fontSize: 12 }}>
                          当日到期待办：
                        </span>
                        {(dueTodosByDay.get(selectedDayKey) || []).map(
                          (todo) => (
                            <Flex
                              key={todo.id}
                              justify="space-between"
                              align="center"
                              gap={8}
                              wrap="wrap"
                            >
                              <Flex gap={6} align="center">
                                <Tag color={categoryColor(todo.category)}>
                                  {todo.category || '工作'}
                                </Tag>
                                <span style={{ fontSize: 12.5 }}>
                                  {todo.title}
                                </span>
                              </Flex>
                              <Flex gap={4}>
                                <Button
                                  size="small"
                                  disabled={!writableCalendars.length}
                                  onClick={() =>
                                    openCreateEvent(todo, selectedDayKey)
                                  }
                                >
                                  排入此日
                                </Button>
                                <Button
                                  size="small"
                                  onClick={() => openDelegateForTodo(todo)}
                                >
                                  指派 AI
                                </Button>
                              </Flex>
                            </Flex>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : dayGroupKeys.length === 0 ? (
                <p className="task-board-empty">
                  {status && !status.available
                    ? '授权本地日历后将在此展示日程安排。'
                    : '当前时间范围内暂无日程安排。'}
                </p>
              ) : (
                <div className="calendar-day-groups">
                  {dayGroupKeys.map((dayKey) => {
                    const dayEvents = eventsByDay.get(dayKey) || []
                    const dayAutomations = showAutomationsOnCalendar
                      ? projectedAutomations.byDay.get(dayKey) || []
                      : []
                    return (
                      <div key={dayKey} className="calendar-day-group">
                        <div className="calendar-day-heading">
                          {formatDayHeading(dayKey)}
                        </div>
                        {dayEvents.length > 0 && (
                          <div className="calendar-event-list">
                            {dayEvents.map(renderEventCard)}
                          </div>
                        )}
                        {dayAutomations.length > 0 && (
                          <div className="calendar-automation-day-block">
                            <span
                              className="task-muted"
                              style={{ fontSize: 12 }}
                            >
                              定时自动化
                            </span>
                            <div className="calendar-automation-day-list">
                              {dayAutomations.map((occ) =>
                                renderAutomationRow(occ, true)
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>

            <Card
              size="small"
              title="待办池"
              extra={
                <Segmented
                  size="small"
                  value={todoFilter}
                  onChange={setTodoFilter}
                  options={[
                    { value: 'open', label: '未完成' },
                    { value: 'done', label: '已完成' },
                    { value: 'all', label: '全部' },
                  ]}
                />
              }
            >
              <div className="calendar-todo-quick-add">
                <Input
                  aria-label="新待办标题"
                  placeholder="快速添加待办，回车保存"
                  value={newTodoTitle}
                  onChange={(e) => setNewTodoTitle(e.target.value)}
                  onPressEnter={() => void handleAddTodo()}
                />
                <Flex
                  gap={6}
                  style={{ marginTop: 8 }}
                  align="center"
                  wrap="wrap"
                >
                  <AutoComplete
                    size="small"
                    aria-label="待办分类"
                    placeholder="分类"
                    value={newTodoCategory}
                    onChange={setNewTodoCategory}
                    style={{ width: 92 }}
                    options={allCategories.map((cat) => ({ value: cat }))}
                  />
                  <Select
                    size="small"
                    aria-label="待办优先级"
                    value={newTodoPriority}
                    onChange={setNewTodoPriority}
                    style={{ width: 70 }}
                    options={[
                      { value: 'P0', label: 'P0' },
                      { value: 'P1', label: 'P1' },
                      { value: 'P2', label: 'P2' },
                    ]}
                  />
                  <Select
                    size="small"
                    aria-label="待办预计时长"
                    value={newTodoMinutes}
                    onChange={setNewTodoMinutes}
                    style={{ width: 92 }}
                    options={[
                      { value: 15, label: '15 分钟' },
                      { value: 30, label: '30 分钟' },
                      { value: 60, label: '60 分钟' },
                      { value: 90, label: '90 分钟' },
                    ]}
                  />
                  <DatePicker
                    size="small"
                    allowClear
                    aria-label="待办截止日期"
                    placeholder="截止日期"
                    format="YYYY-MM-DD"
                    value={
                      newTodoDueDate
                        ? dayjs(newTodoDueDate, 'YYYY-MM-DD')
                        : null
                    }
                    onChange={(val) =>
                      setNewTodoDueDate(val ? val.format('YYYY-MM-DD') : '')
                    }
                    style={{ width: 136 }}
                  />
                  {readOnlyScenarios.length > 0 && (
                    <Select
                      size="small"
                      allowClear
                      aria-label="到点自动触发只读场景"
                      placeholder="到点触发场景（可选）"
                      value={newTodoAutoScenario}
                      onChange={(value) =>
                        setNewTodoAutoScenario(value || null)
                      }
                      style={{ minWidth: 152 }}
                      options={readOnlyScenarios.map((sc) => ({
                        value: sc.key,
                        label: sc.name,
                      }))}
                    />
                  )}
                  <Button
                    size="small"
                    type="primary"
                    icon={<Plus size={14} />}
                    loading={creatingTodo}
                    onClick={() => void handleAddTodo()}
                  >
                    添加待办
                  </Button>
                </Flex>
              </div>

              <div
                className="calendar-category-chips"
                role="group"
                aria-label="按分类筛选待办"
              >
                <button
                  type="button"
                  className={`calendar-category-chip ${categoryFilter === 'ALL' ? 'is-active' : ''}`}
                  onClick={() => setCategoryFilter('ALL')}
                >
                  全部
                </button>
                {allCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`calendar-category-chip ${categoryFilter === cat ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="calendar-todo-list">
                {visibleTodos.length === 0 ? (
                  <p className="task-board-empty">暂无符合条件的待办事项。</p>
                ) : (
                  visibleTodos.map((todo) => {
                    const statusMeta = TODO_STATUS_META[todo.status] || {
                      label: todo.status,
                      color: 'default',
                    }
                    const dueKey = todo.dueAt ? dayKeyOf(todo.dueAt) : null
                    const dueLabel = dueKey
                      ? todo.status !== 'DONE' && dueKey < todayKey
                        ? {
                            color: 'red',
                            text: `已逾期 ${formatShortDate(dueKey)}`,
                          }
                        : dueKey === todayKey
                          ? { color: 'orange', text: '今日到期' }
                          : {
                              color: 'default',
                              text: `截止 ${formatShortDate(dueKey)}`,
                            }
                      : null
                    return (
                      <article
                        key={todo.id}
                        className={`calendar-todo-item ${todo.status === 'DONE' ? 'is-done' : ''}`}
                      >
                        <Checkbox
                          checked={todo.status === 'DONE'}
                          onChange={() => void handleToggleTodo(todo)}
                        >
                          <span className="calendar-todo-title">
                            {todo.title}
                          </span>
                        </Checkbox>
                        <Flex
                          gap={4}
                          wrap="wrap"
                          align="center"
                          style={{ marginTop: 6 }}
                        >
                          <Tag color={categoryColor(todo.category)}>
                            {todo.category || '工作'}
                          </Tag>
                          <Tag
                            color={PRIORITY_COLOR[todo.priority] || 'default'}
                          >
                            {todo.priority}
                          </Tag>
                          <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
                          {dueLabel && (
                            <Tag color={dueLabel.color}>{dueLabel.text}</Tag>
                          )}
                          {todo.autoDispatchScenarioKey && (
                            <Tag>自动：{todo.autoDispatchScenarioKey}</Tag>
                          )}
                          <span
                            className="task-muted"
                            style={{ fontSize: 11.5 }}
                          >
                            {todo.estimatedMinutes} 分钟
                          </span>
                          {todo.scheduledStartAt && (
                            <span
                              className="task-muted"
                              style={{ fontSize: 11.5 }}
                            >
                              {formatTime(todo.scheduledStartAt)}
                            </span>
                          )}
                        </Flex>
                        <Flex gap={6} wrap="wrap" style={{ marginTop: 8 }}>
                          <Button
                            size="small"
                            icon={<CalendarPlus size={12} />}
                            disabled={!writableCalendars.length}
                            onClick={() => openCreateEvent(todo)}
                          >
                            排入日历
                          </Button>
                          <Button
                            size="small"
                            icon={<Sparkles size={12} />}
                            onClick={() => openDelegateForTodo(todo)}
                          >
                            指派 AI
                          </Button>
                          {todo.linkedTaskId && onOpenTask && (
                            <Button
                              size="small"
                              type="link"
                              onClick={() => onOpenTask(todo.linkedTaskId)}
                            >
                              查看任务
                            </Button>
                          )}
                          <Popconfirm
                            title="确认删除该待办？"
                            okText="删除"
                            cancelText="取消"
                            onConfirm={() =>
                              void deleteTodo({
                                variables: { id: todo.id },
                              }).then(() => refetch())
                            }
                          >
                            <Button
                              size="small"
                              danger
                              aria-label={`删除待办 ${todo.title}`}
                              icon={<Trash2 size={12} />}
                            />
                          </Popconfirm>
                        </Flex>
                      </article>
                    )
                  })
                )}
              </div>
            </Card>
          </div>

          <Modal
            open={Boolean(eventModal)}
            title={
              eventModal?.mode === 'edit' ? '编辑本地日程' : '写入本地日历'
            }
            okText={eventModal?.mode === 'edit' ? '保存修改' : '确认写入日历'}
            cancelText="取消"
            confirmLoading={creatingEvent || updatingEvent}
            onOk={() => void handleSaveEvent()}
            onCancel={() => setEventModal(null)}
            destroyOnHidden
          >
            {eventModal && (
              <Form layout="vertical">
                {modalConflicts.length > 0 && (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginBottom: 12 }}
                    title={`检测到 ${modalConflicts.length} 个时间冲突`}
                    description={modalConflicts
                      .slice(0, 3)
                      .map(
                        (c) =>
                          `${c.title}（${formatTime(c.startAt)}-${formatTime(c.endAt)}）`
                      )
                      .join('、')}
                  />
                )}
                <Form.Item label="日程标题" required>
                  <Input
                    aria-label="日程标题"
                    value={eventModal.title}
                    onChange={(e) =>
                      setEventModal((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                  />
                </Form.Item>
                <Form.Item label="目标可写日历" required>
                  <Select
                    aria-label="目标可写日历"
                    value={eventModal.calendarId}
                    onChange={(value) =>
                      setEventModal((prev) => ({ ...prev, calendarId: value }))
                    }
                    options={writableCalendars.map((cal) => ({
                      value: cal.id,
                      label: `${cal.title}（${cal.source}）`,
                    }))}
                  />
                </Form.Item>
                <Flex gap={10}>
                  <Form.Item label="开始时间" style={{ flex: 1 }}>
                    <DatePicker
                      aria-label="开始时间"
                      showTime={{ format: 'HH:mm', minuteStep: 5 }}
                      format="YYYY-MM-DD HH:mm"
                      needConfirm={false}
                      style={{ width: '100%' }}
                      value={
                        eventModal.startAt
                          ? dayjs(eventModal.startAt, 'YYYY-MM-DDTHH:mm')
                          : null
                      }
                      onChange={(val) =>
                        setEventModal((prev) => ({
                          ...prev,
                          startAt: val ? val.format('YYYY-MM-DDTHH:mm') : '',
                        }))
                      }
                    />
                  </Form.Item>
                  <Form.Item label="结束时间" style={{ flex: 1 }}>
                    <DatePicker
                      aria-label="结束时间"
                      showTime={{ format: 'HH:mm', minuteStep: 5 }}
                      format="YYYY-MM-DD HH:mm"
                      needConfirm={false}
                      style={{ width: '100%' }}
                      value={
                        eventModal.endAt
                          ? dayjs(eventModal.endAt, 'YYYY-MM-DDTHH:mm')
                          : null
                      }
                      onChange={(val) =>
                        setEventModal((prev) => ({
                          ...prev,
                          endAt: val ? val.format('YYYY-MM-DDTHH:mm') : '',
                        }))
                      }
                    />
                  </Form.Item>
                </Flex>
                {freeSlots.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div
                      className="task-muted"
                      style={{ fontSize: 12, marginBottom: 6 }}
                    >
                      推荐空闲时段（点击填充）：
                    </div>
                    <Flex gap={6} wrap="wrap">
                      {freeSlots.slice(0, 4).map((slot) => (
                        <Button
                          key={slot.startAt}
                          size="small"
                          onClick={() =>
                            setEventModal((prev) => ({
                              ...prev,
                              startAt: toLocalInput(slot.startAt),
                              endAt: toLocalInput(slot.endAt),
                            }))
                          }
                        >
                          {formatTime(slot.startAt)}-{formatTime(slot.endAt)}
                        </Button>
                      ))}
                    </Flex>
                  </div>
                )}
                <Form.Item label="地点">
                  <Input
                    value={eventModal.location}
                    onChange={(e) =>
                      setEventModal((prev) => ({
                        ...prev,
                        location: e.target.value,
                      }))
                    }
                  />
                </Form.Item>
                <Form.Item label="备注">
                  <Input.TextArea
                    rows={2}
                    value={eventModal.notes}
                    onChange={(e) =>
                      setEventModal((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                  />
                </Form.Item>
              </Form>
            )}
          </Modal>

          <Modal
            open={Boolean(delegateModal)}
            title={`指派 AI 协办 · ${delegateModal?.title || ''}`}
            okText="创建并派发任务"
            cancelText="取消"
            confirmLoading={delegating}
            onOk={() => void handleDelegateSubmit()}
            onCancel={() => setDelegateModal(null)}
            destroyOnHidden
          >
            {delegateModal && (
              <Form layout="vertical">
                <Form.Item label="执行岗位">
                  <Select
                    showSearch
                    aria-label="选择执行岗位"
                    optionFilterProp="label"
                    value={delegateModal.agentSlug}
                    onChange={(value) =>
                      setDelegateModal((prev) => ({
                        ...prev,
                        agentSlug: value,
                      }))
                    }
                    options={agentOptions}
                  />
                </Form.Item>
                <Form.Item label="本地 Agent 工具">
                  <Select
                    aria-label="选择本地 Agent 工具"
                    value={delegateModal.tool}
                    onChange={(value) =>
                      setDelegateModal((prev) => ({ ...prev, tool: value }))
                    }
                    options={TOOL_OPTIONS}
                  />
                </Form.Item>
                {projects.length > 0 && (
                  <Form.Item label="关联工作区项目（可选）">
                    <Select
                      allowClear
                      placeholder="不绑定项目"
                      value={delegateModal.projectId}
                      onChange={(value) =>
                        setDelegateModal((prev) => ({
                          ...prev,
                          projectId: value || null,
                        }))
                      }
                      options={projects.map((p) => ({
                        value: p.id,
                        label: p.name,
                      }))}
                    />
                  </Form.Item>
                )}
                <Form.Item label="安全模式">
                  <Flex align="center" gap={8}>
                    <Switch
                      checked={delegateModal.readOnly}
                      onChange={(checked) =>
                        setDelegateModal((prev) => ({
                          ...prev,
                          readOnly: checked,
                        }))
                      }
                    />
                    <span className="task-muted" style={{ fontSize: 12 }}>
                      {delegateModal.readOnly
                        ? '只读模式（推荐：仅整理提纲、分析或草稿，不改文件）'
                        : '允许在工作区修改文件'}
                    </span>
                  </Flex>
                </Form.Item>
                <Form.Item label="补充说明">
                  <Input.TextArea
                    rows={3}
                    aria-label="指派补充说明"
                    placeholder="例如：准备会议讨论要点、列出待确认风险清单"
                    value={delegateModal.prompt}
                    onChange={(e) =>
                      setDelegateModal((prev) => ({
                        ...prev,
                        prompt: e.target.value,
                      }))
                    }
                  />
                </Form.Item>
              </Form>
            )}
          </Modal>
        </>
      )}

      {historyAutomation && (
        <AutomationHistoryDrawer
          item={historyAutomation}
          onClose={() => setHistoryAutomation(null)}
          onOpenThread={onOpenThread}
          onOpenRun={onOpenRun}
          onOpenTask={onOpenTask}
        />
      )}
    </section>
  )
}
