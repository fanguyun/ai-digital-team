export const schema = gql`
  type OpsPresetApp {
    name: String!
    workload: String!
    container: String!
  }

  type OpsPresetNamespace {
    name: String!
    apps: [OpsPresetApp!]!
  }

  type OpsPreset {
    id: ID!
    key: String!
    name: String!
    kubeContext: String!
    env: String!
    namespaces: [OpsPresetNamespace!]!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type KubeContextProbe {
    available: Boolean!
    contexts: [String!]!
    error: String
  }

  type RunbookRun {
    id: ID!
    scenarioKey: String!
    title: String!
    presetKey: String!
    presetName: String!
    kubeContext: String!
    env: String!
    namespace: String!
    appName: String!
    workload: String!
    container: String!
    status: String!
    previousImage: String
    targetImage: String
    commandPreview: String
    rollbackCommand: String
    reportPath: String
    summary: String
    error: String
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type RunbookAgentAnalysisResult {
    taskId: ID!
    taskTitle: String!
    tool: String!
    agentSlug: String!
  }

  input OpsPresetAppInput {
    name: String!
    workload: String
    container: String
  }

  input OpsPresetNamespaceInput {
    name: String!
    apps: [OpsPresetAppInput!]!
  }

  input SaveOpsPresetInput {
    key: String!
    name: String!
    kubeContext: String!
    env: String
    namespaces: [OpsPresetNamespaceInput!]!
  }

  input PrepareK8sDeployInput {
    presetKey: String!
    namespace: String!
    appName: String!
    targetImage: String!
  }

  input RunK8sReadonlyInput {
    presetKey: String!
    namespace: String!
    appName: String!
    since: String
    tailLines: Int
    previous: Boolean
  }

  type Query {
    opsPresets: [OpsPreset!]! @requireAuth
    probeKubeContexts: KubeContextProbe! @requireAuth
    runbookRuns(
      scenarioKey: String
      presetKey: String
      limit: Int
    ): [RunbookRun!]! @requireAuth
    runbookReportContent(id: ID!): String! @requireAuth
  }

  type Mutation {
    saveOpsPreset(input: SaveOpsPresetInput!): OpsPreset! @requireAuth
    deleteOpsPreset(key: String!): Boolean! @requireAuth
    prepareK8sImageDeploy(input: PrepareK8sDeployInput!): RunbookRun!
      @requireAuth
    confirmK8sImageDeploy(id: ID!, expectedTargetImage: String!): RunbookRun!
      @requireAuth
    cancelK8sImageDeploy(id: ID!): RunbookRun! @requireAuth
    verifyK8sDeployment(id: ID!): RunbookRun! @requireAuth
    runK8sLogAnalysis(input: RunK8sReadonlyInput!): RunbookRun! @requireAuth
    runK8sHealthReport(input: RunK8sReadonlyInput!): RunbookRun! @requireAuth
    dispatchRunbookAgentAnalysis(
      id: ID!
      tool: String!
      extraPrompt: String
    ): RunbookAgentAnalysisResult! @requireAuth
  }
`
