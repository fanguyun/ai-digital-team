export const schema = gql`
  type AutomationSchedule {
    kind: String!
    hour: Int
    minute: Int
    weekday: Int
    weekdays: [Int!]!
    intervalHours: Int
    timezone: String
    rawExpression: String!
    summary: String!
  }

  type AutomationItem {
    id: ID!
    source: String!
    editable: Boolean!
    scenarioId: ID
    scenarioKey: String
    threadKey: String
    name: String!
    description: String!
    tool: String!
    agentSlug: String!
    projectId: ID
    projectName: String
    readOnly: Boolean!
    fallbackTool: String
    skills: [String!]!
    prompt: String!
    status: String!
    enabled: Boolean!
    schedule: AutomationSchedule!
    lastRunAt: DateTime
    lastRunStatus: String
    lastRunId: ID
    lastTaskId: ID
    expectedLastRunAt: DateTime
    alertKind: String
    alertMessage: String
    targetThreadId: String
    cwdPath: String
    configPath: String
    updatedAt: DateTime
  }

  type RunAutomationResult {
    taskId: ID
    runId: ID
    threadKey: String!
    title: String!
    tool: String!
  }

  type AutomationOutputItem {
    id: ID!
    title: String!
    preview: String!
    content: String!
    status: String!
    origin: String!
    tool: String!
    createdAt: DateTime!
    threadKey: String
    runId: ID
    taskId: ID
  }

  input SaveAutomationInput {
    id: ID
    name: String!
    description: String
    tool: String!
    agentSlug: String
    projectId: ID
    readOnly: Boolean
    enabled: Boolean
    fallbackTool: String
    frequency: String!
    hour: Int
    minute: Int
    weekday: Int
    weekdays: [Int!]
    intervalHours: Int
    skills: [String!]
    prompt: String!
  }

  type Query {
    automations: [AutomationItem!]! @requireAuth
    automationOutputs(id: ID!, limit: Int): [AutomationOutputItem!]!
      @requireAuth
  }

  type Mutation {
    saveAutomation(input: SaveAutomationInput!): AutomationItem! @requireAuth
    toggleAutomation(id: ID!, enabled: Boolean!): AutomationItem! @requireAuth
    deleteAutomation(id: ID!): Boolean! @requireAuth
    runAutomationNow(id: ID!, tool: String): RunAutomationResult! @requireAuth
  }
`
