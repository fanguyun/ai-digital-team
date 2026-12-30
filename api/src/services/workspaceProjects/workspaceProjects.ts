import path from 'node:path'

import { UserInputError } from '@cedarjs/graphql-server'

import { db } from 'src/lib/db'
import {
  countActiveWorktrees,
  normalizeSymlinkPaths,
  probeGitRepository as probeGitRepo,
  WORKTREE_STATUS,
} from 'src/lib/gitWorktree'
import {
  collectDiscoveredLocalProjects,
  findNativeLocalProjectById,
  normalizeDirPath,
} from 'src/lib/localAgentState'
import { resolveRepoRoot } from 'src/lib/roleEvaluationDispatch'

const BUILTIN_PROJECT_KEY = 'digital-team'
const BUILTIN_PROJECT_NAME = '个人数字团队'

const slugifyKey = (name: string, repoPath: string) => {
  const base = path.basename(repoPath) || name || 'project'
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return slug || 'project'
}

const cleanName = (value: string | null | undefined) => {
  const trimmed = String(value || '').trim()
  if (!trimmed) throw new UserInputError('项目名称不能为空')
  if (trimmed.length > 80) throw new UserInputError('项目名称最多 80 个字符')
  return trimmed
}

const uniqueProjectKey = async (preferred: string) => {
  let candidate = preferred
  let index = 2
  while (await db.workspaceProject.findUnique({ where: { key: candidate } })) {
    candidate = `${preferred.slice(0, 52)}-${index}`
    index += 1
  }
  return candidate
}

const enrichProject = async (row: {
  id: string
  key: string
  name: string
  repoPath: string
  defaultBranch: string
  symlinkPaths: string[]
  isBuiltin: boolean
  createdAt: Date
  updatedAt: Date
}) => {
  const probe = await probeGitRepo(row.repoPath)
  const activeWorktreeCount = probe.valid
    ? await countActiveWorktrees(probe.resolvedPath)
    : 0
  return {
    ...row,
    gitValid: probe.valid,
    currentBranch: probe.currentBranch,
    branches: probe.branches,
    dirty: probe.dirty,
    changedCount: probe.changedCount,
    activeWorktreeCount,
    gitError: probe.error,
  }
}

/** 懒初始化内置的当前团队仓库记录，保证默认始终存在可用项目。 */
export const ensureBuiltinWorkspaceProject = async () => {
  const existing = await db.workspaceProject.findUnique({
    where: { key: BUILTIN_PROJECT_KEY },
  })
  if (existing) return existing

  const repoRoot = resolveRepoRoot()
  const probe = await probeGitRepo(repoRoot)
  const repoPath = probe.valid ? probe.resolvedPath : repoRoot
  const defaultBranch = probe.defaultBranch || 'main'

  const byPath = await db.workspaceProject.findUnique({
    where: { repoPath },
  })
  if (byPath) return byPath

  return db.workspaceProject.create({
    data: {
      key: BUILTIN_PROJECT_KEY,
      name: BUILTIN_PROJECT_NAME,
      repoPath,
      defaultBranch,
      symlinkPaths: ['.env', 'node_modules'],
      isBuiltin: true,
    },
  })
}

export const resolveTaskProject = async (projectId?: string | null) => {
  if (projectId) {
    const found = await db.workspaceProject.findUnique({
      where: { id: projectId },
    })
    if (!found) throw new UserInputError('指定的目标项目不存在')
    return found
  }
  return ensureBuiltinWorkspaceProject()
}

export const workspaceProjects = async () => {
  await ensureBuiltinWorkspaceProject()
  const rows = await db.workspaceProject.findMany({
    orderBy: [{ isBuiltin: 'desc' }, { createdAt: 'asc' }],
  })
  return Promise.all(rows.map((row) => enrichProject(row)))
}

export const localAgentProjects = async () => {
  const registered = await db.workspaceProject.findMany({
    select: { repoPath: true },
  })
  const discovered = collectDiscoveredLocalProjects(
    registered.map((item) => item.repoPath)
  )
  return discovered.map((entry) => ({
    id: entry.projectId,
    key: entry.projectKey,
    name: entry.projectName,
    rootPath: entry.rootPath,
    platforms: entry.platforms,
  }))
}

export const resolveOrAdoptWorkspaceProjectId = async (
  projectId?: string | null
): Promise<string | null> => {
  const raw = String(projectId || '').trim()
  if (!raw) return null
  if (!raw.startsWith('local:')) return raw

  const registered = await db.workspaceProject.findMany({
    select: { id: true, repoPath: true },
  })
  const local = findNativeLocalProjectById(
    raw,
    registered.map((item) => item.repoPath)
  )
  if (!local?.rootPath) {
    throw new UserInputError('未找到对应的本地 Agent 项目，请刷新后重试')
  }

  const normalizedLocal = normalizeDirPath(local.rootPath)
  let best: { id: string; len: number } | null = null
  for (const item of registered) {
    const root = normalizeDirPath(item.repoPath)
    if (!root) continue
    if (
      normalizedLocal === root ||
      normalizedLocal.startsWith(`${root}${path.sep}`)
    ) {
      if (!best || root.length > best.len) {
        best = { id: item.id, len: root.length }
      }
    }
  }
  if (best) return best.id

  const probe = await probeGitRepo(local.rootPath)
  if (!probe.valid) {
    throw new UserInputError(
      '该本地目录不是 Git 仓库，请先初始化 Git 或留空项目以使用默认工作区'
    )
  }

  const existing = await db.workspaceProject.findUnique({
    where: { repoPath: probe.resolvedPath },
    select: { id: true },
  })
  if (existing) return existing.id

  try {
    const created = await createWorkspaceProject({
      input: { name: local.projectName, repoPath: local.rootPath },
    })
    return created.id
  } catch (error) {
    const retried = await db.workspaceProject.findUnique({
      where: { repoPath: probe.resolvedPath },
      select: { id: true },
    })
    if (retried) return retried.id
    throw error
  }
}

export const probeGitRepository = async ({ repoPath }: { repoPath: string }) =>
  probeGitRepo(repoPath)

export const createWorkspaceProject = async ({
  input,
}: {
  input: {
    name: string
    repoPath: string
    defaultBranch?: string | null
    symlinkPaths?: string[] | null
  }
}) => {
  await ensureBuiltinWorkspaceProject()
  const name = cleanName(input.name)
  const probe = await probeGitRepo(input.repoPath)
  if (!probe.valid) {
    throw new UserInputError(probe.error || '目标路径不是有效的 Git 仓库')
  }

  const duplicate = await db.workspaceProject.findUnique({
    where: { repoPath: probe.resolvedPath },
  })
  if (duplicate) {
    throw new UserInputError(
      `该仓库已登记为「${duplicate.name}」，请勿重复添加`
    )
  }

  const defaultBranch =
    String(input.defaultBranch || '').trim() || probe.defaultBranch
  if (!probe.branches.includes(defaultBranch)) {
    throw new UserInputError(`仓库中不存在分支「${defaultBranch}」`)
  }

  let symlinkPaths: string[] = []
  try {
    symlinkPaths = normalizeSymlinkPaths(input.symlinkPaths)
  } catch (error) {
    throw new UserInputError(
      error instanceof Error ? error.message : '软链路径格式不正确'
    )
  }

  const key = await uniqueProjectKey(slugifyKey(name, probe.resolvedPath))
  const created = await db.workspaceProject.create({
    data: {
      key,
      name,
      repoPath: probe.resolvedPath,
      defaultBranch,
      symlinkPaths,
      isBuiltin: false,
    },
  })
  return enrichProject(created)
}

export const updateWorkspaceProject = async ({
  id,
  input,
}: {
  id: string
  input: {
    name?: string | null
    defaultBranch?: string | null
    symlinkPaths?: string[] | null
  }
}) => {
  const existing = await db.workspaceProject.findUnique({ where: { id } })
  if (!existing) throw new UserInputError('目标项目不存在')

  const data: {
    name?: string
    defaultBranch?: string
    symlinkPaths?: string[]
  } = {}

  if (input.name !== undefined && input.name !== null) {
    data.name = cleanName(input.name)
  }

  if (input.defaultBranch !== undefined && input.defaultBranch !== null) {
    const branch = String(input.defaultBranch).trim()
    const probe = await probeGitRepo(existing.repoPath)
    if (probe.valid && !probe.branches.includes(branch)) {
      throw new UserInputError(`仓库中不存在分支「${branch}」`)
    }
    data.defaultBranch = branch
  }

  if (input.symlinkPaths !== undefined && input.symlinkPaths !== null) {
    try {
      data.symlinkPaths = normalizeSymlinkPaths(input.symlinkPaths)
    } catch (error) {
      throw new UserInputError(
        error instanceof Error ? error.message : '软链路径格式不正确'
      )
    }
  }

  const updated = await db.workspaceProject.update({
    where: { id },
    data,
  })
  return enrichProject(updated)
}

export const deleteWorkspaceProject = async ({ id }: { id: string }) => {
  const existing = await db.workspaceProject.findUnique({ where: { id } })
  if (!existing) throw new UserInputError('目标项目不存在')
  if (existing.isBuiltin) {
    throw new UserInputError('内置团队项目不可删除')
  }

  const activeTasks = await db.task.count({
    where: {
      projectId: id,
      OR: [
        {
          status: {
            in: ['QUEUED', 'DISPATCHED', 'RUNNING', 'AWAITING_REVIEW'],
          },
        },
        {
          worktreeStatus: {
            in: [WORKTREE_STATUS.ACTIVE, WORKTREE_STATUS.MERGE_CONFLICT],
          },
        },
      ],
    },
  })
  if (activeTasks > 0) {
    throw new UserInputError(
      `该项目仍有 ${activeTasks} 条未完成或待清理 Worktree 的任务，请先处理后再删除`
    )
  }

  const enriched = await enrichProject(existing)
  await db.workspaceProject.delete({ where: { id } })
  return enriched
}
