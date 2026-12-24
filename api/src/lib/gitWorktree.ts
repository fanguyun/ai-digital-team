import { execFile } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  symlinkSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const MAX_BUFFER = 16 * 1024 * 1024
const MAX_PATCH_BYTES = 200 * 1024
const MAX_UNTRACKED_BYTES = 512 * 1024

export const WORKTREE_STATUS = {
  ACTIVE: 'ACTIVE',
  MERGE_CONFLICT: 'MERGE_CONFLICT',
  MERGED_CLEANED: 'MERGED_CLEANED',
  KEPT_BRANCH: 'KEPT_BRANCH',
  CLEANED: 'CLEANED',
  ORPHANED: 'ORPHANED',
} as const

export type WorktreeStatus =
  (typeof WORKTREE_STATUS)[keyof typeof WORKTREE_STATUS]

export const ISOLATION_MODE = {
  WORKTREE: 'worktree',
  SHARED: 'shared',
} as const

export type IsolationMode = (typeof ISOLATION_MODE)[keyof typeof ISOLATION_MODE]

export const MERGE_STRATEGY = {
  MERGE_LOCAL: 'MERGE_LOCAL',
  KEEP_BRANCH: 'KEEP_BRANCH',
} as const

export type MergeStrategy = (typeof MERGE_STRATEGY)[keyof typeof MERGE_STRATEGY]

const DEFAULT_IGNORED_PREFIXES = [
  'data/artifacts/',
  'docs/plans/',
  'docs/tasks/logs/',
  'docs/tasks/uploads/',
  'docs/tasks/workflows/',
  'docs/role-evaluations/',
  'docs/role-evaluations/logs/',
  '.dsh/',
  'node_modules/',
  'api/db/generated/',
  'web/dist/',
  'api/dist/',
]

type GitResult = { stdout: string; stderr: string }

const runGit = async (cwd: string, args: string[]): Promise<GitResult> => {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd,
    maxBuffer: MAX_BUFFER,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
    },
  })
  return { stdout: String(stdout || ''), stderr: String(stderr || '') }
}

const isSafeRelativeSubpath = (entry: string): boolean => {
  const trimmed = entry.trim()
  if (!trimmed || path.isAbsolute(trimmed)) return false
  const normalized = path.posix.normalize(trimmed.replace(/\\/g, '/'))
  if (
    !normalized ||
    normalized === '.' ||
    normalized === '..' ||
    normalized.startsWith('../')
  ) {
    return false
  }
  return true
}

export const normalizeSymlinkPaths = (paths: string[] | null | undefined) => {
  const result: string[] = []
  const seen = new Set<string>()
  for (const raw of paths || []) {
    const trimmed = String(raw || '').trim()
    if (!trimmed) continue
    if (!isSafeRelativeSubpath(trimmed)) {
      throw new Error(`非法软链路径（仅允许仓库内相对路径）：${trimmed}`)
    }
    const clean = path.posix
      .normalize(trimmed.replace(/\\/g, '/'))
      .replace(/\/+$/, '')
    if (!clean || clean === '.git' || clean.startsWith('.git/')) {
      throw new Error(`禁止软链 .git 目录：${trimmed}`)
    }
    if (!seen.has(clean)) {
      seen.add(clean)
      result.push(clean)
    }
  }
  return result
}

export const resolveWorktreeBaseDir = () => {
  const configured = process.env.PDT_WORKTREE_ROOT?.trim()
  if (configured) return path.resolve(configured)
  return path.join(os.homedir(), '.pdt-worktrees')
}

export const taskShortId = (taskId: string) =>
  taskId
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 8)
    .toLowerCase() || 'task'

export const buildTaskBranchName = (taskId: string) =>
  `pdt/task-${taskShortId(taskId)}`

export const buildTaskWorktreePath = (projectKey: string, taskId: string) => {
  const safeKey =
    projectKey.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'project'
  return path.join(
    resolveWorktreeBaseDir(),
    safeKey,
    `task-${taskShortId(taskId)}`
  )
}

export type GitRepoProbe = {
  valid: boolean
  resolvedPath: string
  currentBranch: string
  defaultBranch: string
  branches: string[]
  dirty: boolean
  changedCount: number
  error: string | null
}

export const probeGitRepository = async (
  rawPath: string
): Promise<GitRepoProbe> => {
  const input = String(rawPath || '').trim()
  if (!input || !path.isAbsolute(input)) {
    return {
      valid: false,
      resolvedPath: input,
      currentBranch: '',
      defaultBranch: '',
      branches: [],
      dirty: false,
      changedCount: 0,
      error: '请提供本机绝对路径（例如 /Users/name/project）',
    }
  }
  if (!existsSync(input)) {
    return {
      valid: false,
      resolvedPath: input,
      currentBranch: '',
      defaultBranch: '',
      branches: [],
      dirty: false,
      changedCount: 0,
      error: '目录不存在，请检查路径是否正确',
    }
  }
  let resolvedPath = input
  try {
    resolvedPath = realpathSync(input)
    if (!statSync(resolvedPath).isDirectory()) {
      return {
        valid: false,
        resolvedPath,
        currentBranch: '',
        defaultBranch: '',
        branches: [],
        dirty: false,
        changedCount: 0,
        error: '目标路径不是目录',
      }
    }
  } catch (error) {
    return {
      valid: false,
      resolvedPath: input,
      currentBranch: '',
      defaultBranch: '',
      branches: [],
      dirty: false,
      changedCount: 0,
      error: `无法访问目录：${error instanceof Error ? error.message : String(error)}`,
    }
  }

  try {
    const inside = await runGit(resolvedPath, [
      'rev-parse',
      '--is-inside-work-tree',
    ])
    if (inside.stdout.trim() !== 'true') {
      return {
        valid: false,
        resolvedPath,
        currentBranch: '',
        defaultBranch: '',
        branches: [],
        dirty: false,
        changedCount: 0,
        error: '该目录不是 Git 仓库',
      }
    }
    const topLevel = await runGit(resolvedPath, [
      'rev-parse',
      '--show-toplevel',
    ])
    resolvedPath = realpathSync(topLevel.stdout.trim())

    const branchOut = await runGit(resolvedPath, [
      'for-each-ref',
      '--format=%(refname:short)',
      'refs/heads',
    ])
    const branches = branchOut.stdout
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    let currentBranch = ''
    try {
      const currentOut = await runGit(resolvedPath, [
        'symbolic-ref',
        '--short',
        'HEAD',
      ])
      currentBranch = currentOut.stdout.trim()
    } catch {
      currentBranch = branches[0] || ''
    }

    const defaultBranch =
      currentBranch ||
      (branches.includes('main')
        ? 'main'
        : branches.includes('master')
          ? 'master'
          : branches[0] || '')

    const statusOut = await runGit(resolvedPath, ['status', '--porcelain=v1'])
    const changedLines = statusOut.stdout
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    if (!branches.length) {
      return {
        valid: false,
        resolvedPath,
        currentBranch: '',
        defaultBranch: '',
        branches: [],
        dirty: changedLines.length > 0,
        changedCount: changedLines.length,
        error: '仓库还没有任何本地提交/分支，请先至少提交一次后再登记',
      }
    }

    return {
      valid: true,
      resolvedPath,
      currentBranch,
      defaultBranch,
      branches,
      dirty: changedLines.length > 0,
      changedCount: changedLines.length,
      error: null,
    }
  } catch (error) {
    return {
      valid: false,
      resolvedPath,
      currentBranch: '',
      defaultBranch: '',
      branches: [],
      dirty: false,
      changedCount: 0,
      error: `Git 仓库检测失败：${error instanceof Error ? error.message : String(error)}`,
    }
  }
}

const applySymlinks = ({
  repoPath,
  worktreePath,
  symlinkPaths,
}: {
  repoPath: string
  worktreePath: string
  symlinkPaths: string[]
}) => {
  const linked: string[] = []
  for (const rel of normalizeSymlinkPaths(symlinkPaths)) {
    const source = path.join(repoPath, rel)
    const target = path.join(worktreePath, rel)
    if (!existsSync(source) || existsSync(target)) continue
    try {
      const sourceStat = lstatSync(source)
      mkdirSync(path.dirname(target), { recursive: true })
      symlinkSync(source, target, sourceStat.isDirectory() ? 'dir' : 'file')
      linked.push(rel)
    } catch {
      // 软链失败不阻断任务执行
    }
  }
  return linked
}

const branchExists = async (repoPath: string, branch: string) => {
  try {
    await runGit(repoPath, ['show-ref', '--verify', `refs/heads/${branch}`])
    return true
  } catch {
    return false
  }
}

export type EnsureWorktreeResult = {
  worktreePath: string
  branchName: string
  baseBranch: string
  baseCommit: string
  reused: boolean
  linkedPaths: string[]
}

/**
 * 为任务创建或复用独立 Git Worktree：
 * - 若已有活跃目录则直接复用（打回重派 / 续跑保留现场）；
 * - 若分支已存在但目录被删则以该分支重建 worktree；
 * - 否则从 baseBranch 最新 commit 切出新分支并创建 worktree。
 */
export const ensureTaskWorktree = async ({
  repoPath,
  worktreePath,
  branchName,
  baseBranch,
  existingBaseCommit,
  symlinkPaths = [],
}: {
  repoPath: string
  worktreePath: string
  branchName: string
  baseBranch: string
  existingBaseCommit?: string | null
  symlinkPaths?: string[]
}): Promise<EnsureWorktreeResult> => {
  const probe = await probeGitRepository(repoPath)
  if (!probe.valid) {
    throw new Error(probe.error || '目标 Git 仓库不可用')
  }
  const resolvedRepo = probe.resolvedPath
  const targetBaseBranch = baseBranch || probe.defaultBranch
  if (!(await branchExists(resolvedRepo, targetBaseBranch))) {
    throw new Error(`基线分支不存在：${targetBaseBranch}`)
  }

  const baseCommit =
    existingBaseCommit ||
    (await runGit(resolvedRepo, ['rev-parse', targetBaseBranch])).stdout.trim()

  if (existsSync(worktreePath) && existsSync(path.join(worktreePath, '.git'))) {
    const linkedPaths = applySymlinks({
      repoPath: resolvedRepo,
      worktreePath,
      symlinkPaths,
    })
    return {
      worktreePath,
      branchName,
      baseBranch: targetBaseBranch,
      baseCommit,
      reused: true,
      linkedPaths,
    }
  }

  mkdirSync(path.dirname(worktreePath), { recursive: true })
  await runGit(resolvedRepo, ['worktree', 'prune']).catch(() => {})

  const hasBranch = await branchExists(resolvedRepo, branchName)
  if (hasBranch) {
    await runGit(resolvedRepo, ['worktree', 'add', worktreePath, branchName])
  } else {
    await runGit(resolvedRepo, [
      'worktree',
      'add',
      '-b',
      branchName,
      worktreePath,
      baseCommit,
    ])
  }

  const linkedPaths = applySymlinks({
    repoPath: resolvedRepo,
    worktreePath,
    symlinkPaths,
  })

  return {
    worktreePath,
    branchName,
    baseBranch: targetBaseBranch,
    baseCommit,
    reused: hasBranch,
    linkedPaths,
  }
}

export type WorktreeDiffFile = {
  path: string
  status: string
  added: number
  removed: number
  isBinary: boolean
  truncated: boolean
  patch: string
}

export type WorktreeDiffResult = {
  baseBranch: string
  baseCommit: string
  branchName: string
  worktreePath: string
  totalFiles: number
  totalAdded: number
  totalRemoved: number
  files: WorktreeDiffFile[]
}

const shouldIgnoreFile = (file: string, ignoredSet: Set<string>) => {
  if (!file) return true
  if (DEFAULT_IGNORED_PREFIXES.some((prefix) => file.startsWith(prefix))) {
    return true
  }
  for (const ignored of ignoredSet) {
    if (file === ignored || file.startsWith(`${ignored}/`)) return true
  }
  return false
}

const isSymlinkOnDisk = (root: string, file: string) => {
  try {
    return lstatSync(path.join(root, file)).isSymbolicLink()
  } catch {
    return false
  }
}

const buildUntrackedPatch = (
  worktreePath: string,
  file: string
): WorktreeDiffFile => {
  const absolute = path.join(worktreePath, file)
  try {
    const stat = lstatSync(absolute)
    if (!stat.isFile()) {
      return {
        path: file,
        status: 'A',
        added: 0,
        removed: 0,
        isBinary: false,
        truncated: false,
        patch: '',
      }
    }
    if (stat.size > MAX_UNTRACKED_BYTES) {
      return {
        path: file,
        status: 'A',
        added: 0,
        removed: 0,
        isBinary: false,
        truncated: true,
        patch: `文件过大（${Math.round(stat.size / 1024)} KB），已省略完整内容预览。`,
      }
    }
    const buf = readFileSync(absolute)
    if (buf.includes(0)) {
      return {
        path: file,
        status: 'A',
        added: 0,
        removed: 0,
        isBinary: true,
        truncated: false,
        patch: '二进制新文件，不展示文本 diff。',
      }
    }
    const content = buf.toString('utf8')
    const rawLines = content.split('\n')
    const lines = content.endsWith('\n') ? rawLines.slice(0, -1) : rawLines
    const header = [
      `diff --git a/${file} b/${file}`,
      'new file mode 100644',
      '--- /dev/null',
      `+++ b/${file}`,
      `@@ -0,0 +1,${lines.length} @@`,
    ]
    const body = lines.map((line) => `+${line}`)
    const fullPatch = [...header, ...body].join('\n')
    const truncated = Buffer.byteLength(fullPatch, 'utf8') > MAX_PATCH_BYTES
    return {
      path: file,
      status: 'A',
      added: lines.length,
      removed: 0,
      isBinary: false,
      truncated,
      patch: truncated
        ? `${fullPatch.slice(0, MAX_PATCH_BYTES)}\n...（内容超过 200KB，已截断）`
        : fullPatch,
    }
  } catch {
    return {
      path: file,
      status: 'A',
      added: 0,
      removed: 0,
      isBinary: false,
      truncated: false,
      patch: '',
    }
  }
}

/**
 * 采集 worktree 相对 baseCommit 的完整独立 Diff（包含已提交、已暂存、工作区未提交与未跟踪新文件）。
 */
export const collectWorktreeDiff = async ({
  worktreePath,
  baseBranch,
  baseCommit,
  branchName,
  symlinkPaths = [],
}: {
  worktreePath: string
  baseBranch: string
  baseCommit: string
  branchName: string
  symlinkPaths?: string[]
}): Promise<WorktreeDiffResult> => {
  if (!existsSync(worktreePath)) {
    throw new Error('任务 Worktree 目录已不存在，无法读取实时 Diff')
  }
  const ignoredSet = new Set(normalizeSymlinkPaths(symlinkPaths))

  // 1. 追踪文件的变更状态与 numstat（对比 baseCommit 到当前工作树）
  const nameStatusOut = await runGit(worktreePath, [
    'diff',
    '--name-status',
    baseCommit,
  ])
  const numstatOut = await runGit(worktreePath, [
    'diff',
    '--numstat',
    baseCommit,
  ])

  const statusMap = new Map<string, string>()
  for (const line of nameStatusOut.stdout.split('\n')) {
    if (!line.trim()) continue
    const parts = line.split('\t')
    const code = parts[0]?.[0] || 'M'
    const filePath = code === 'R' || code === 'C' ? parts[2] : parts[1]
    if (!filePath || shouldIgnoreFile(filePath, ignoredSet)) continue
    if (isSymlinkOnDisk(worktreePath, filePath)) continue
    statusMap.set(filePath, code)
  }

  const statMap = new Map<
    string,
    { added: number; removed: number; isBinary: boolean }
  >()
  for (const line of numstatOut.stdout.split('\n')) {
    if (!line.trim()) continue
    const [addedRaw, removedRaw, ...rest] = line.split('\t')
    const rawFile = rest.join('\t').trim()
    const renameMatch = rawFile.match(/^(.*)\{(.*) => (.*)\}(.*)$/)
    const arrowMatch = rawFile.match(/^.* => (.*)$/)
    const filePath = renameMatch
      ? `${renameMatch[1]}${renameMatch[3]}${renameMatch[4]}`.trim()
      : arrowMatch
        ? arrowMatch[1].trim()
        : rawFile
    if (!filePath || shouldIgnoreFile(filePath, ignoredSet)) continue
    const isBinary = addedRaw === '-' || removedRaw === '-'
    statMap.set(filePath, {
      added: isBinary ? 0 : Number(addedRaw) || 0,
      removed: isBinary ? 0 : Number(removedRaw) || 0,
      isBinary,
    })
  }

  const files: WorktreeDiffFile[] = []
  for (const [filePath, status] of statusMap.entries()) {
    const stat = statMap.get(filePath) || {
      added: 0,
      removed: 0,
      isBinary: false,
    }
    let patch = ''
    let truncated = false
    if (stat.isBinary) {
      patch = '二进制文件变更，不展示文本 diff。'
    } else {
      const diffOut = await runGit(worktreePath, [
        'diff',
        baseCommit,
        '--',
        filePath,
      ])
      if (Buffer.byteLength(diffOut.stdout, 'utf8') > MAX_PATCH_BYTES) {
        truncated = true
        patch = `${diffOut.stdout.slice(0, MAX_PATCH_BYTES)}\n...（内容超过 200KB，已截断）`
      } else {
        patch = diffOut.stdout
      }
    }
    files.push({
      path: filePath,
      status,
      added: stat.added,
      removed: stat.removed,
      isBinary: stat.isBinary,
      truncated,
      patch,
    })
  }

  // 2. 未跟踪新文件
  const untrackedOut = await runGit(worktreePath, [
    'ls-files',
    '--others',
    '--exclude-standard',
  ])
  for (const line of untrackedOut.stdout.split('\n')) {
    const filePath = line.trim()
    if (!filePath || statusMap.has(filePath)) continue
    if (shouldIgnoreFile(filePath, ignoredSet)) continue
    if (isSymlinkOnDisk(worktreePath, filePath)) continue
    files.push(buildUntrackedPatch(worktreePath, filePath))
  }

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))

  const totalAdded = files.reduce((sum, item) => sum + item.added, 0)
  const totalRemoved = files.reduce((sum, item) => sum + item.removed, 0)

  return {
    baseBranch,
    baseCommit,
    branchName,
    worktreePath,
    totalFiles: files.length,
    totalAdded,
    totalRemoved,
    files,
  }
}

export type LocalMergeFailureCode =
  'DIRTY_TARGET' | 'WRONG_BRANCH' | 'MERGE_CONFLICT' | 'NO_CHANGES' | 'ERROR'

export type LocalMergeResult =
  | {
      ok: true
      mergedCommit: string
      autoCommitted: boolean
      cleaned: boolean
      message: string
      code?: undefined
      conflictFiles?: undefined
    }
  | {
      ok: false
      code: LocalMergeFailureCode
      conflictFiles: string[]
      message: string
      mergedCommit?: undefined
      autoCommitted?: undefined
      cleaned?: undefined
    }

const hasLocalGitIdentity = async (cwd: string) => {
  try {
    const name = (await runGit(cwd, ['config', 'user.name'])).stdout.trim()
    const email = (await runGit(cwd, ['config', 'user.email'])).stdout.trim()
    return Boolean(name && email)
  } catch {
    return false
  }
}

/**
 * 验收通过后将任务分支安全合并到本地目标分支（绝不执行 git push）：
 * 1. 检查主仓库当前分支 === baseBranch 且主工作区干净；
 * 2. 若 worktree 有未提交改动，先在任务分支自动创建一条本地提交（排除软链与忽略前缀）；
 * 3. 在主仓库执行 git merge --no-ff；冲突则立即 git merge --abort 恢复主仓库；
 * 4. 合并成功后清理 worktree 与任务分支。
 */
export const mergeTaskBranchLocal = async ({
  repoPath,
  worktreePath,
  branchName,
  baseBranch,
  taskId,
  taskTitle,
  symlinkPaths = [],
}: {
  repoPath: string
  worktreePath: string
  branchName: string
  baseBranch: string
  taskId: string
  taskTitle: string
  symlinkPaths?: string[]
}): Promise<LocalMergeResult> => {
  const probe = await probeGitRepository(repoPath)
  if (!probe.valid) {
    return {
      ok: false,
      code: 'ERROR',
      conflictFiles: [],
      message: probe.error || '目标仓库不可用',
    }
  }
  const resolvedRepo = probe.resolvedPath

  if (probe.currentBranch !== baseBranch) {
    return {
      ok: false,
      code: 'WRONG_BRANCH',
      conflictFiles: [],
      message: `主仓库当前位于分支「${probe.currentBranch || '游离 HEAD'}」，与目标分支「${baseBranch}」不一致。为避免影响你当前工作，请先手动切换回「${baseBranch}」再重试合并，或选择「仅通过（保留分支）」。`,
    }
  }

  if (probe.dirty) {
    return {
      ok: false,
      code: 'DIRTY_TARGET',
      conflictFiles: [],
      message: `主仓库存在 ${probe.changedCount} 处未提交改动。为避免覆盖你的本地修改，请先提交或暂存后再重试合并，或选择「仅通过（保留分支）」。`,
    }
  }

  let autoCommitted = false
  const ignoredSet = new Set(normalizeSymlinkPaths(symlinkPaths))

  // 若 worktree 仍存在，先把其中未提交改动收口到任务分支
  if (existsSync(worktreePath)) {
    const wtStatus = await runGit(worktreePath, [
      'status',
      '--porcelain=v1',
      '-uall',
    ])
    const pendingFiles = wtStatus.stdout
      .split('\n')
      .map((line) => line.trimEnd())
      .filter(Boolean)
      .map((line) => {
        const raw = line.slice(3).trim()
        const arrow = raw.match(/^.* -> (.*)$/)
        return arrow ? arrow[1].trim() : raw
      })
      .filter(
        (file) =>
          file &&
          !shouldIgnoreFile(file, ignoredSet) &&
          !isSymlinkOnDisk(worktreePath, file)
      )

    if (pendingFiles.length > 0) {
      await runGit(worktreePath, ['add', '--', ...pendingFiles])
      const staged = await runGit(worktreePath, [
        'diff',
        '--cached',
        '--name-only',
      ])
      if (staged.stdout.trim()) {
        const hasIdentity = await hasLocalGitIdentity(worktreePath)
        const commitArgs = [
          ...(hasIdentity
            ? []
            : [
                '-c',
                'user.name=Personal Digital Team',
                '-c',
                'user.email=pdt@local.invalid',
              ]),
          'commit',
          '-m',
          `chore(pdt): ${taskTitle.slice(0, 72)} (task ${taskShortId(taskId)})`,
        ]
        await runGit(worktreePath, commitArgs)
        autoCommitted = true
      }
    }
  }

  // 检查任务分支相对目标分支是否有可合并的新提交
  const aheadOut = await runGit(resolvedRepo, [
    'rev-list',
    '--count',
    `${baseBranch}..${branchName}`,
  ])
  const aheadCount = Number(aheadOut.stdout.trim()) || 0
  if (aheadCount === 0) {
    return {
      ok: false,
      code: 'NO_CHANGES',
      conflictFiles: [],
      message: `任务分支「${branchName}」相对「${baseBranch}」没有新的代码提交可合并。如无需合并代码，请选择「仅通过（保留分支）」。`,
    }
  }

  // 执行 --no-ff 本地合并（绝不 push）
  try {
    const hasIdentity = await hasLocalGitIdentity(resolvedRepo)
    const mergeArgs = [
      ...(hasIdentity
        ? []
        : [
            '-c',
            'user.name=Personal Digital Team',
            '-c',
            'user.email=pdt@local.invalid',
          ]),
      'merge',
      '--no-ff',
      branchName,
      '-m',
      `Merge task ${taskShortId(taskId)}: ${taskTitle.slice(0, 72)}`,
    ]
    await runGit(resolvedRepo, mergeArgs)
  } catch {
    let conflictFiles: string[] = []
    try {
      const unmerged = await runGit(resolvedRepo, [
        'diff',
        '--name-only',
        '--diff-filter=U',
      ])
      conflictFiles = unmerged.stdout
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    } catch {
      conflictFiles = []
    }
    await runGit(resolvedRepo, ['merge', '--abort']).catch(() => {})
    return {
      ok: false,
      code: 'MERGE_CONFLICT',
      conflictFiles,
      message: conflictFiles.length
        ? `合并到「${baseBranch}」时发生冲突（已自动回滚合并，主仓库不受影响）。冲突文件：${conflictFiles.join('、')}`
        : `合并到「${baseBranch}」失败（已自动回滚，主仓库不受影响）。可保留分支「${branchName}」后手动处理。`,
    }
  }

  const mergedCommit = (
    await runGit(resolvedRepo, ['rev-parse', 'HEAD'])
  ).stdout.trim()

  const cleaned = await removeTaskWorktree({
    repoPath: resolvedRepo,
    worktreePath,
    branchName,
    deleteBranch: true,
    force: true,
  })
    .then(() => true)
    .catch(() => false)

  return {
    ok: true,
    mergedCommit,
    autoCommitted,
    cleaned,
    message: `已将分支「${branchName}」合并到本地「${baseBranch}」（${mergedCommit.slice(0, 8)}），未执行 git push。`,
  }
}

export const removeTaskWorktree = async ({
  repoPath,
  worktreePath,
  branchName,
  deleteBranch = false,
  force = false,
}: {
  repoPath: string
  worktreePath?: string | null
  branchName?: string | null
  deleteBranch?: boolean
  force?: boolean
}) => {
  const probe = await probeGitRepository(repoPath)
  if (!probe.valid) {
    throw new Error(probe.error || '目标仓库不可用')
  }
  const resolvedRepo = probe.resolvedPath

  if (worktreePath && existsSync(worktreePath)) {
    const args = [
      'worktree',
      'remove',
      ...(force ? ['--force'] : []),
      worktreePath,
    ]
    await runGit(resolvedRepo, args)
  }
  await runGit(resolvedRepo, ['worktree', 'prune']).catch(() => {})

  if (
    deleteBranch &&
    branchName &&
    (await branchExists(resolvedRepo, branchName))
  ) {
    await runGit(resolvedRepo, ['branch', force ? '-D' : '-d', branchName])
  }
}

/** 列出指定主仓库下由本系统托管的活跃 worktree 数量 */
export const countActiveWorktrees = async (
  repoPath: string
): Promise<number> => {
  try {
    const { stdout } = await runGit(repoPath, [
      'worktree',
      'list',
      '--porcelain',
    ])
    const baseDir = resolveWorktreeBaseDir()
    let count = 0
    for (const line of stdout.split('\n')) {
      if (!line.startsWith('worktree ')) continue
      const wtPath = line.slice('worktree '.length).trim()
      if (wtPath.startsWith(baseDir)) count += 1
    }
    return count
  } catch {
    return 0
  }
}
