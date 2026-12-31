export const schema = gql`
  type ScenarioQuickAction {
    id: String!
    label: String!
    prompt: String!
    kind: String!
  }

  type ScenarioParameter {
    key: String!
    label: String!
    type: String!
    placeholder: String!
    defaultValue: String!
    options: [String!]!
    required: Boolean!
  }

  type ScenarioChainStep {
    agentSlug: String!
    name: String!
    goal: String!
  }

  type ScenarioSchedule {
    enabled: Boolean!
    frequency: String!
    hour: Int!
    minute: Int!
    weekday: Int!
    weekdays: [Int!]!
    intervalHours: Int!
    skills: [String!]!
    prompt: String!
    fallbackTool: String
    lastFallbackKey: String
    lastRunAt: String
    lastRunKey: String
  }

  type ScenarioTemplateConfig {
    guardrailMode: String!
    confirmNotice: String!
    parameters: [ScenarioParameter!]!
    agentChain: [ScenarioChainStep!]!
    schedule: ScenarioSchedule
  }

  type Scenario {
    id: ID!
    key: String!
    name: String!
    description: String!
    greeting: String!
    placeholder: String!
    icon: String!
    kind: String!
    agentSlug: String!
    defaultTool: String!
    defaultProjectId: ID
    workflowTemplateKey: String
    systemPrompt: String!
    quickActions: [ScenarioQuickAction!]!
    templateConfig: ScenarioTemplateConfig!
    readOnly: Boolean!
    builtin: Boolean!
    sortOrder: Int!
    lastMessagePreview: String
    lastActivityAt: DateTime
    lastReplyAt: DateTime
    activeTaskCount: Int!
    runningTaskCount: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type ScenarioThreadItem {
    threadKey: String!
    title: String!
    projectId: ID
    source: String!
    platform: String
    runId: ID
    taskId: ID
    status: String
    lastMessagePreview: String
    lastActivityAt: DateTime
    lastReplyAt: DateTime
    activeTaskCount: Int!
    runningTaskCount: Int!
    messageCount: Int!
    nativeOrder: Int
  }

  type ScenarioProjectThread {
    projectId: ID!
    projectKey: String!
    projectName: String!
    rootPath: String
    defaultBranch: String!
    gitValid: Boolean!
    platforms: [String!]!
    nativePositions: JSON
    threadKey: String!
    lastMessagePreview: String
    lastActivityAt: DateTime
    activeTaskCount: Int!
    threads: [ScenarioThreadItem!]!
  }

  type ScenarioTaskSummary {
    id: ID!
    title: String!
    status: String!
    agentSlug: String!
    readOnly: Boolean!
    mode: String!
    projectId: ID
    projectName: String
    latestRunId: ID
    latestRunPlatform: String
    latestRunStatus: String
    latestRunExternalReference: String
    latestSummary: String
    latestOutput: String
    latestActivity: String
    artifactCount: Int!
    workflowTemplateKey: String
    updatedAt: DateTime!
  }

  type ScenarioMessage {
    id: ID!
    threadKey: String!
    scenarioId: ID
    role: String!
    content: String!
    taskId: ID
    runbookRunId: ID
    tool: String
    agentSlug: String
    actionLabel: String
    source: String
    task: ScenarioTaskSummary
    createdAt: DateTime!
  }

  type ScenarioWorkspaceData {
    scenarios: [Scenario!]!
    projectThreads: [ScenarioProjectThread!]!
    standaloneThreads: [ScenarioThreadItem!]!
  }

  type ScenarioThread {
    threadKey: String!
    title: String!
    subtitle: String!
    greeting: String!
    placeholder: String!
    scenario: Scenario
    projectId: ID
    projectName: String
    messages: [ScenarioMessage!]!
    tasks: [ScenarioTaskSummary!]!
  }

  input ScenarioQuickActionInput {
    id: String
    label: String!
    prompt: String!
    kind: String
  }

  input ScenarioParameterInput {
    key: String!
    label: String!
    type: String
    placeholder: String
    defaultValue: String
    options: [String!]
    required: Boolean
  }

  input ScenarioChainStepInput {
    agentSlug: String!
    name: String
    goal: String
  }

  input ScenarioScheduleInput {
    enabled: Boolean
    frequency: String
    hour: Int
    minute: Int
    weekday: Int
    weekdays: [Int!]
    intervalHours: Int
    skills: [String!]
    prompt: String
    fallbackTool: String
  }

  input ScenarioTemplateConfigInput {
    guardrailMode: String
    confirmNotice: String
    parameters: [ScenarioParameterInput!]
    agentChain: [ScenarioChainStepInput!]
    schedule: ScenarioScheduleInput
  }

  input SaveScenarioInput {
    id: ID
    key: String
    name: String!
    description: String
    greeting: String
    placeholder: String
    icon: String
    kind: String
    agentSlug: String
    defaultTool: String
    defaultProjectId: ID
    workflowTemplateKey: String
    systemPrompt: String
    quickActions: [ScenarioQuickActionInput!]
    templateConfig: ScenarioTemplateConfigInput
    readOnly: Boolean
  }

  input SendScenarioMessageInput {
    threadKey: String!
    content: String!
    tool: String
    agentSlug: String
    projectId: ID
    readOnly: Boolean
    mode: String
    continueTaskId: ID
    workflowTemplateKey: String
    actionLabel: String
    parameterValues: JSON
    confirmed: Boolean
    requiresConfirmation: Boolean
  }

  type ScenarioScheduledDigest {
    id: ID!
    taskId: ID
    threadKey: String!
    scenarioName: String!
    actionLabel: String!
    title: String!
    status: String!
    tool: String
    agentSlug: String
    projectName: String
    summary: String!
    latestRunId: ID
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Query {
    scenarioWorkspace: ScenarioWorkspaceData! @requireAuth
    scenarioThread(threadKey: String!, limit: Int): ScenarioThread! @requireAuth
    scenarioScheduledDigests(limit: Int = 20): [ScenarioScheduledDigest!]!
      @requireAuth
  }

  type Mutation {
    saveScenario(input: SaveScenarioInput!): Scenario! @requireAuth
    deleteScenario(id: ID!): Boolean! @requireAuth
    sendScenarioMessage(input: SendScenarioMessageInput!): ScenarioThread!
      @requireAuth
    clearScenarioThread(threadKey: String!): Boolean! @requireAuth
  }
`
