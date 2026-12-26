export const PROJECT_DIR_QUERY = gql`
  query WorkbenchProjectDirectory(
    $projectId: ID
    $projectKey: String
    $dirPath: String
    $query: String
  ) {
    projectDirectoryEntries(
      projectId: $projectId
      projectKey: $projectKey
      dirPath: $dirPath
      query: $query
    ) {
      name
      path
      kind
      size
      gitStatus
      sensitive
    }
  }
`

export const PROJECT_FILE_QUERY = gql`
  query WorkbenchProjectFile(
    $projectId: ID
    $projectKey: String
    $filePath: String!
  ) {
    projectFileContent(
      projectId: $projectId
      projectKey: $projectKey
      filePath: $filePath
    ) {
      path
      name
      absolutePath
      language
      size
      lineCount
      content
      truncated
      binary
    }
  }
`

export const PROJECT_GIT_STATUS_QUERY = gql`
  query WorkbenchProjectGitStatus($projectId: ID, $projectKey: String) {
    projectGitStatus(projectId: $projectId, projectKey: $projectKey) {
      valid
      branch
      ahead
      behind
      error
      files {
        path
        indexStatus
        worktreeStatus
        staged
        untracked
      }
      commits {
        hash
        shortHash
        subject
        author
        date
      }
    }
  }
`

export const PROJECT_GIT_DIFF_QUERY = gql`
  query WorkbenchProjectGitDiff(
    $projectId: ID
    $projectKey: String
    $filePath: String
    $staged: Boolean
    $commitHash: String
  ) {
    projectGitDiff(
      projectId: $projectId
      projectKey: $projectKey
      filePath: $filePath
      staged: $staged
      commitHash: $commitHash
    ) {
      title
      diff
      added
      removed
      truncated
    }
  }
`

export const RUN_WORKBENCH_COMMAND_MUTATION = gql`
  mutation RunWorkbenchCommand(
    $projectId: ID
    $projectKey: String
    $command: String!
    $confirmed: Boolean
  ) {
    runWorkbenchCommand(
      projectId: $projectId
      projectKey: $projectKey
      command: $command
      confirmed: $confirmed
    ) {
      status
      riskLevel
      reason
      command
      cwd
      exitCode
      stdout
      stderr
      durationMs
      truncated
    }
  }
`

export const WORKBENCH_ARTIFACT_CONTENT_QUERY = gql`
  query WorkbenchTaskArtifactContent($id: ID!) {
    taskArtifactContent(id: $id)
  }
`

export const WORKBENCH_PLAN_CONTENT_QUERY = gql`
  query WorkbenchTaskPlanContent($taskId: ID!) {
    taskPlanContent(taskId: $taskId)
  }
`

export const WORKBENCH_EVIDENCE_CONTENT_QUERY = gql`
  query WorkbenchTaskRunEvidenceContent($runId: ID!, $path: String!) {
    taskRunEvidenceContent(runId: $runId, path: $path)
  }
`

export const WORKBENCH_KNOWLEDGE_QUERY = gql`
  query WorkbenchKnowledgeNotes($projectKey: String, $query: String) {
    localKnowledgeNotes(projectKey: $projectKey, query: $query) {
      id
      path
      title
      projectKey
      tags
      excerpt
      updatedAt
    }
  }
`

export const WORKBENCH_KNOWLEDGE_CONTENT_QUERY = gql`
  query WorkbenchKnowledgeNoteContent($path: String!) {
    localKnowledgeNoteContent(path: $path)
  }
`

export const PROJECT_CONTENT_SEARCH_QUERY = gql`
  query WorkbenchProjectContentSearch(
    $projectId: ID
    $projectKey: String
    $query: String!
    $limit: Int
  ) {
    projectContentSearch(
      projectId: $projectId
      projectKey: $projectKey
      query: $query
      limit: $limit
    ) {
      path
      name
      line
      text
    }
  }
`

export const STAGE_WORKBENCH_FILES_MUTATION = gql`
  mutation StageWorkbenchFiles(
    $projectId: ID
    $projectKey: String
    $filePaths: [String!]
    $unstage: Boolean
  ) {
    stageWorkbenchFiles(
      projectId: $projectId
      projectKey: $projectKey
      filePaths: $filePaths
      unstage: $unstage
    ) {
      valid
      branch
      ahead
      behind
      error
      files {
        path
        indexStatus
        worktreeStatus
        staged
        untracked
      }
      commits {
        hash
        shortHash
        subject
        author
        date
      }
    }
  }
`

export const COMMIT_WORKBENCH_CHANGES_MUTATION = gql`
  mutation CommitWorkbenchChanges(
    $projectId: ID
    $projectKey: String
    $message: String!
  ) {
    commitWorkbenchChanges(
      projectId: $projectId
      projectKey: $projectKey
      message: $message
    ) {
      hash
      shortHash
      summary
    }
  }
`

export const UPLOAD_TASK_IMAGE_MUTATION = gql`
  mutation WorkbenchUploadTaskImage($input: UploadTaskImageInput!) {
    uploadTaskImage(input: $input) {
      id
      path
      label
      mime
      bytes
      url
    }
  }
`
