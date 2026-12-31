export const schema = gql`
  type InstalledSkill {
    id: ID!
    name: String!
    description: String!
    source: String!
    tags: [String!]!
    path: String!
    updatedAt: DateTime!
    updatable: Boolean!
    body: String!
    codexEnabled: Boolean!
    dshEnabled: Boolean!
    agyEnabled: Boolean!
  }

  type InstalledPlugin {
    id: ID!
    name: String!
    displayName: String!
    agent: String!
    enabled: Boolean!
    version: String!
    source: String!
    description: String!
    tags: [String!]!
    path: String!
    capabilities: [String!]!
    skillNames: [String!]!
    readme: String!
    updatedAt: DateTime!
  }

  type InstalledMcpKeyValue {
    key: String!
    value: String!
    secret: Boolean!
    maskedPreview: String!
  }

  type InstalledMcpServer {
    id: ID!
    name: String!
    entryId: String!
    agent: String!
    source: String!
    editable: Boolean!
    enabled: Boolean!
    transport: String!
    command: String!
    args: [String!]!
    cwd: String!
    url: String!
    timeoutMs: Int
    env: [InstalledMcpKeyValue!]!
    headers: [InstalledMcpKeyValue!]!
    configPath: String!
    updatedAt: DateTime!
  }

  input McpKeyValueInput {
    key: String!
    value: String
    keepExistingSecret: Boolean
  }

  input SaveLocalMcpServerInput {
    id: ID
    agent: String!
    name: String!
    enabled: Boolean
    transport: String!
    command: String
    args: [String!]
    cwd: String
    url: String
    timeoutMs: Int
    env: [McpKeyValueInput!]
    headers: [McpKeyValueInput!]
  }

  type SaveLocalMcpServerResult {
    server: InstalledMcpServer!
    message: String!
  }

  type DeleteLocalMcpServerResult {
    id: ID!
    message: String!
  }

  type TestLocalMcpServerResult {
    ok: Boolean!
    latencyMs: Int!
    summary: String!
    detail: String!
  }

  type UpdateInstalledSkillResult {
    skill: InstalledSkill!
    message: String!
  }

  type Query {
    installedSkills: [InstalledSkill!]! @requireAuth
    installedPlugins: [InstalledPlugin!]! @requireAuth
    installedMcpServers: [InstalledMcpServer!]! @requireAuth
  }

  type Mutation {
    updateInstalledSkill(id: ID!): UpdateInstalledSkillResult! @requireAuth
    saveLocalMcpServer(
      input: SaveLocalMcpServerInput!
    ): SaveLocalMcpServerResult! @requireAuth
    toggleLocalMcpServer(id: ID!, enabled: Boolean!): SaveLocalMcpServerResult!
      @requireAuth
    deleteLocalMcpServer(id: ID!): DeleteLocalMcpServerResult! @requireAuth
    syncLocalMcpServer(
      id: ID!
      targetAgent: String!
      targetName: String
    ): SaveLocalMcpServerResult! @requireAuth
    testLocalMcpServer(id: ID!): TestLocalMcpServerResult! @requireAuth
  }
`
