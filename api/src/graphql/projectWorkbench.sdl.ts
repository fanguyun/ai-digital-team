export const schema = gql`
  type WorkbenchDirectoryEntry {
    name: String!
    path: String!
    kind: String!
    size: Int
    gitStatus: String
    sensitive: Boolean!
  }

  type WorkbenchFileContent {
    path: String!
    name: String!
    absolutePath: String!
    language: String!
    size: Int!
    lineCount: Int!
    content: String!
    truncated: Boolean!
    binary: Boolean!
  }

  type WorkbenchGitFile {
    path: String!
    indexStatus: String!
    worktreeStatus: String!
    staged: Boolean!
    untracked: Boolean!
  }

  type WorkbenchGitCommit {
    hash: String!
    shortHash: String!
    subject: String!
    author: String!
    date: String!
  }

  type WorkbenchGitStatus {
    valid: Boolean!
    branch: String!
    ahead: Int!
    behind: Int!
    files: [WorkbenchGitFile!]!
    commits: [WorkbenchGitCommit!]!
    error: String
  }

  type WorkbenchGitDiff {
    title: String!
    diff: String!
    added: Int!
    removed: Int!
    truncated: Boolean!
  }

  type WorkbenchCommandResult {
    status: String!
    riskLevel: String!
    reason: String!
    command: String!
    cwd: String!
    exitCode: Int
    stdout: String!
    stderr: String!
    durationMs: Int!
    truncated: Boolean!
  }

  type WorkbenchSearchHit {
    path: String!
    name: String!
    line: Int!
    text: String!
  }

  type WorkbenchCommitResult {
    hash: String!
    shortHash: String!
    summary: String!
  }

  type Query {
    projectDirectoryEntries(
      projectId: ID
      projectKey: String
      dirPath: String
      query: String
    ): [WorkbenchDirectoryEntry!]! @requireAuth
    projectFileContent(
      projectId: ID
      projectKey: String
      filePath: String!
    ): WorkbenchFileContent! @requireAuth
    projectContentSearch(
      projectId: ID
      projectKey: String
      query: String!
      limit: Int
    ): [WorkbenchSearchHit!]! @requireAuth
    projectGitStatus(projectId: ID, projectKey: String): WorkbenchGitStatus!
      @requireAuth
    projectGitDiff(
      projectId: ID
      projectKey: String
      filePath: String
      staged: Boolean
      commitHash: String
    ): WorkbenchGitDiff! @requireAuth
  }

  type Mutation {
    runWorkbenchCommand(
      projectId: ID
      projectKey: String
      command: String!
      confirmed: Boolean
    ): WorkbenchCommandResult! @requireAuth
    stageWorkbenchFiles(
      projectId: ID
      projectKey: String
      filePaths: [String!]
      unstage: Boolean
    ): WorkbenchGitStatus! @requireAuth
    commitWorkbenchChanges(
      projectId: ID
      projectKey: String
      message: String!
    ): WorkbenchCommitResult! @requireAuth
  }
`
