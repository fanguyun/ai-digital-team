import { db } from 'src/lib/db'
import {
  findNativeLocalProjectById,
  normalizeDirPath,
} from 'src/lib/localAgentState'
import {
  commitProjectChanges,
  executeWorkbenchCommand,
  listProjectDirectory,
  readProjectFile,
  readProjectGitDiff,
  readProjectGitStatus,
  searchProjectContent,
  stageProjectFiles,
} from 'src/lib/projectWorkbench'
import { ensureBuiltinWorkspaceProject } from 'src/services/workspaceProjects/workspaceProjects'

const resolveWorkbenchProject = async (
  projectId?: string | null,
  projectKey?: string | null
) => {
  if (projectId?.startsWith('local:')) {
    const found = findNativeLocalProjectById(projectId)
    if (found?.rootPath) {
      const normalized = normalizeDirPath(found.rootPath)
      const existing = await db.workspaceProject?.findUnique?.({
        where: { repoPath: normalized },
      })
      if (existing) return existing
      return {
        id: found.projectId,
        key: found.projectKey,
        name: found.projectName,
        repoPath: found.rootPath,
        defaultBranch: '',
        symlinkPaths: [] as string[],
        isBuiltin: false,
      }
    }
  }
  if (projectId) {
    const byId = await db.workspaceProject.findUnique({
      where: { id: projectId },
    })
    if (byId) return byId
  }
  if (projectKey) {
    const byKey = await db.workspaceProject.findUnique({
      where: { key: projectKey },
    })
    if (byKey) return byKey
  }
  return ensureBuiltinWorkspaceProject()
}

export const projectDirectoryEntries = async ({
  projectId,
  projectKey,
  dirPath,
  query,
}: {
  projectId?: string | null
  projectKey?: string | null
  dirPath?: string | null
  query?: string | null
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return listProjectDirectory(project.repoPath, dirPath || '', query || '')
}

export const projectFileContent = async ({
  projectId,
  projectKey,
  filePath,
}: {
  projectId?: string | null
  projectKey?: string | null
  filePath: string
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return readProjectFile(project.repoPath, filePath)
}

export const projectGitStatus = async ({
  projectId,
  projectKey,
}: {
  projectId?: string | null
  projectKey?: string | null
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return readProjectGitStatus(project.repoPath)
}

export const projectGitDiff = async ({
  projectId,
  projectKey,
  filePath,
  staged,
  commitHash,
}: {
  projectId?: string | null
  projectKey?: string | null
  filePath?: string | null
  staged?: boolean | null
  commitHash?: string | null
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return readProjectGitDiff(project.repoPath, {
    filePath,
    staged,
    commitHash,
  })
}

export const runWorkbenchCommand = async ({
  projectId,
  projectKey,
  command,
  confirmed,
}: {
  projectId?: string | null
  projectKey?: string | null
  command: string
  confirmed?: boolean | null
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return executeWorkbenchCommand(project.repoPath, command, Boolean(confirmed))
}

export const projectContentSearch = async ({
  projectId,
  projectKey,
  query,
  limit,
}: {
  projectId?: string | null
  projectKey?: string | null
  query: string
  limit?: number | null
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return searchProjectContent(project.repoPath, query, limit || 80)
}

export const stageWorkbenchFiles = async ({
  projectId,
  projectKey,
  filePaths,
  unstage,
}: {
  projectId?: string | null
  projectKey?: string | null
  filePaths?: string[] | null
  unstage?: boolean | null
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return stageProjectFiles(project.repoPath, filePaths || [], Boolean(unstage))
}

export const commitWorkbenchChanges = async ({
  projectId,
  projectKey,
  message,
}: {
  projectId?: string | null
  projectKey?: string | null
  message: string
}) => {
  const project = await resolveWorkbenchProject(projectId, projectKey)
  return commitProjectChanges(project.repoPath, message)
}
