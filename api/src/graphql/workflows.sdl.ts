export const schema = gql`
  type WorkflowTemplateStep {
    key: String!
    name: String!
    kind: String!
    agentSlug: String!
    prompt: String
    inputFrom: [String!]
  }
  type WorkflowTemplate {
    key: String!
    version: Int!
    name: String!
    description: String
    alias: String
    defaultTool: String
    readOnly: Boolean
    enabled: Boolean
    builtin: Boolean
    steps: [WorkflowTemplateStep!]!
  }
  input WorkflowTemplateStepInput {
    key: String!
    name: String!
    kind: String!
    agentSlug: String!
    prompt: String
    inputFrom: [String!]
  }
  input SaveWorkflowTemplateInput {
    key: String!
    name: String!
    description: String
    alias: String
    defaultTool: String
    enabled: Boolean
    steps: [WorkflowTemplateStepInput!]!
  }
  type WorkflowAttempt {
    id: ID!
    number: Int!
    status: String!
    sessionId: String
    logPath: String
    startedAt: DateTime!
    finishedAt: DateTime
    error: String
    artifactId: ID
    contentHash: String
    inputTokens: Int
    outputTokens: Int
    cachedTokens: Int
    output: JSON
  }
  type WorkflowStep {
    id: ID!
    ordinal: Int!
    key: String!
    name: String!
    kind: String!
    agentSlug: String!
    status: String!
    attemptCount: Int!
    attempts: [WorkflowAttempt!]!
  }
  type TaskWorkflow {
    id: ID!
    taskId: ID!
    runId: ID
    templateKey: String!
    templateVersion: Int!
    definition: JSON
    status: String!
    currentStep: Int!
    version: Int!
    reworkCount: Int!
    note: String
    publicationId: ID
    input: JSON!
    steps: [WorkflowStep!]!
  }
  input CreateWorkflowTaskInput {
    templateKey: String!
    title: String!
    questions: String!
    scope: String!
    audience: String
    materials: String
    projectId: ID
  }
  type Query {
    workflowTemplates: [WorkflowTemplate!]! @requireAuth
    allWorkflowTemplates: [WorkflowTemplate!]! @requireAuth
  }
  type Mutation {
    createWorkflowTask(input: CreateWorkflowTaskInput!): Task! @requireAuth
    startWorkflow(taskId: ID!, version: Int!, tool: String): Task! @requireAuth
    retryWorkflowStep(
      taskId: ID!
      version: Int!
      note: String
      sourceMode: String
      target: String
    ): Task! @requireAuth
    completeWorkflow(taskId: ID!, version: Int!, note: String): Task!
      @requireAuth
    advanceHumanStep(taskId: ID!, version: Int!, note: String): Task!
      @requireAuth
    saveWorkflowTemplate(input: SaveWorkflowTemplateInput!): WorkflowTemplate!
      @requireAuth
    deleteWorkflowTemplate(key: String!): Boolean! @requireAuth
    draftWorkflowTemplate(prompt: String!): WorkflowTemplate! @requireAuth
  }
`
