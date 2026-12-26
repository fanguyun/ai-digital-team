export const schema = gql`
  type CalendarBridgeStatus {
    available: Boolean!
    permission: String!
    error: String
  }

  type LocalCalendar {
    id: String!
    title: String!
    source: String!
    colorHex: String!
    writable: Boolean!
    isDefault: Boolean!
  }

  type CalendarBindingSummary {
    id: ID!
    eventId: String!
    bindingMode: String!
    agentSlug: String!
    tool: String!
    prompt: String!
    linkedTaskId: String
    linkedTaskStatus: String
    linkedTaskTitle: String
  }

  type LocalCalendarEvent {
    id: String!
    externalId: String!
    title: String!
    startAt: String!
    endAt: String!
    allDay: Boolean!
    location: String!
    notes: String!
    calendarId: String!
    calendarTitle: String!
    calendarColorHex: String!
    writable: Boolean!
    binding: CalendarBindingSummary
  }

  type FreeTimeSlot {
    startAt: String!
    endAt: String!
    durationMinutes: Int!
  }

  type CalendarTodoItem {
    id: ID!
    title: String!
    notes: String!
    category: String!
    status: String!
    priority: String!
    estimatedMinutes: Int!
    dueAt: DateTime
    projectId: String
    projectName: String
    calendarEventId: String
    calendarId: String
    calendarTitle: String
    scheduledStartAt: DateTime
    scheduledEndAt: DateTime
    linkedTaskId: String
    linkedTaskStatus: String
    linkedTaskTitle: String
    autoDispatchScenarioKey: String
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type CalendarWorkspacePayload {
    status: CalendarBridgeStatus!
    calendars: [LocalCalendar!]!
    events: [LocalCalendarEvent!]!
    todos: [CalendarTodoItem!]!
    freeSlots: [FreeTimeSlot!]!
  }

  type CalendarDelegationResult {
    taskId: ID!
    taskTitle: String!
    agentSlug: String!
    tool: String!
  }

  input CreateCalendarEventInput {
    title: String!
    startAt: DateTime!
    endAt: DateTime!
    allDay: Boolean
    calendarId: String
    location: String
    notes: String
    todoId: ID
  }

  input UpdateCalendarEventInput {
    id: String!
    title: String
    startAt: DateTime
    endAt: DateTime
    allDay: Boolean
    calendarId: String
    location: String
    notes: String
  }

  input CreateCalendarTodoInput {
    title: String!
    notes: String
    category: String
    priority: String
    estimatedMinutes: Int
    dueAt: DateTime
    projectId: String
    autoDispatchScenarioKey: String
  }

  input UpdateCalendarTodoInput {
    id: ID!
    title: String
    notes: String
    category: String
    status: String
    priority: String
    estimatedMinutes: Int
    dueAt: DateTime
    projectId: String
    autoDispatchScenarioKey: String
  }

  input DelegateCalendarItemInput {
    todoId: ID
    eventId: String
    calendarId: String
    calendarTitle: String
    eventTitle: String
    eventStartAt: DateTime
    eventEndAt: DateTime
    eventLocation: String
    eventNotes: String
    agentSlug: String
    tool: String!
    projectId: String
    readOnly: Boolean
    prompt: String
  }

  type Query {
    calendarWorkspace(
      from: DateTime!
      to: DateTime!
      calendarId: String
    ): CalendarWorkspacePayload! @requireAuth
    checkCalendarConflicts(
      startAt: DateTime!
      endAt: DateTime!
      excludeEventId: String
    ): [LocalCalendarEvent!]! @requireAuth
  }

  type Mutation {
    createCalendarEvent(input: CreateCalendarEventInput!): LocalCalendarEvent!
      @requireAuth
    updateCalendarEvent(input: UpdateCalendarEventInput!): LocalCalendarEvent!
      @requireAuth
    deleteCalendarEvent(id: String!): Boolean! @requireAuth
    createCalendarTodo(input: CreateCalendarTodoInput!): CalendarTodoItem!
      @requireAuth
    updateCalendarTodo(input: UpdateCalendarTodoInput!): CalendarTodoItem!
      @requireAuth
    deleteCalendarTodo(id: ID!): Boolean! @requireAuth
    delegateCalendarItem(
      input: DelegateCalendarItemInput!
    ): CalendarDelegationResult! @requireAuth
    requestCalendarAccess: CalendarBridgeStatus! @requireAuth
    openCalendarPrivacySettings: Boolean! @requireAuth
  }
`
