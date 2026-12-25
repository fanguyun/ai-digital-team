export const schema = gql`
  type ScenarioQuickAction {
    id: String!
    label: String!
    prompt: String!
    kind: String!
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
    readOnly: Boolean!
    builtin: Boolean!
    sortOrder: Int!
    lastMessagePreview: String
    lastActivityAt: DateTime
    activeTaskCount: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type ScenarioProjectThread {
    projectId: ID!
    projectKey: String!
    projectName: String!
    defaultBranch: String!
    gitValid: Boolean!
    threadKey: String!
    lastMessagePreview: String
    lastActivityAt: DateTime
    activeTaskCount: Int!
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
  }

  type Query {
    scenarioWorkspace: ScenarioWorkspaceData! @requireAuth
    scenarioThread(threadKey: String!, limit: Int): ScenarioThread! @requireAuth
  }

  type Mutation {
    saveScenario(input: SaveScenarioInput!): Scenario! @requireAuth
    deleteScenario(id: ID!): Boolean! @requireAuth
    sendScenarioMessage(input: SendScenarioMessageInput!): ScenarioThread!
      @requireAuth
    clearScenarioThread(threadKey: String!): Boolean! @requireAuth
  }
`
