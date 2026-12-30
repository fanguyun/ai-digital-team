export const schema = gql`
  type GitRepoProbe {
    valid: Boolean!
    resolvedPath: String!
    currentBranch: String!
    defaultBranch: String!
    branches: [String!]!
    dirty: Boolean!
    changedCount: Int!
    error: String
  }

  type WorkspaceProject {
    id: ID!
    key: String!
    name: String!
    repoPath: String!
    defaultBranch: String!
    symlinkPaths: [String!]!
    isBuiltin: Boolean!
    createdAt: DateTime!
    updatedAt: DateTime!
    gitValid: Boolean!
    currentBranch: String!
    branches: [String!]!
    dirty: Boolean!
    changedCount: Int!
    activeWorktreeCount: Int!
    gitError: String
  }

  type LocalAgentProject {
    id: ID!
    key: String!
    name: String!
    rootPath: String
    platforms: [String!]!
  }

  input CreateWorkspaceProjectInput {
    name: String!
    repoPath: String!
    defaultBranch: String
    symlinkPaths: [String!]
  }

  input UpdateWorkspaceProjectInput {
    name: String
    defaultBranch: String
    symlinkPaths: [String!]
  }

  type Query {
    workspaceProjects: [WorkspaceProject!]! @requireAuth
    localAgentProjects: [LocalAgentProject!]! @requireAuth
    probeGitRepository(repoPath: String!): GitRepoProbe! @requireAuth
  }

  type Mutation {
    createWorkspaceProject(
      input: CreateWorkspaceProjectInput!
    ): WorkspaceProject! @requireAuth
    updateWorkspaceProject(
      id: ID!
      input: UpdateWorkspaceProjectInput!
    ): WorkspaceProject! @requireAuth
    deleteWorkspaceProject(id: ID!): WorkspaceProject! @requireAuth
  }
`
