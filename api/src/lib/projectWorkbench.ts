import { execFile } from 'node:child_process'
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

import { UserInputError } from '@cedarjs/graphql-server'

const execFileAsync = promisify(execFile)

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  '.next',
  'dist',
  'dist-desktop',
  '.cache',
  'build',
  'coverage',
  '.turbo',
  '.redwood',
  '.cedar',
])

const MAX_FILE_BYTES = 512 * 1024
const MAX_DIFF_BYTES = 160 * 1024
const MAX_SEARCH_VISITS = 4000
const MAX_SEARCH_DEPTH = 8
const MAX_SEARCH_RESULTS = 60
const MAX_CMD_OUTPUT_BYTES = 160 * 1024
const CMD_TIMEOUT_MS = 30000

const SENSITIVE_NAME_PATTERNS = [
  /^\.env(?:\..+)?$/i,
  /\.pem$/i,
  /\.key$/i,
  /^id_rsa(?:\..+)?$/i,
  /^id_ed25519(?:\..+)?$/i,
  /^secrets\.json$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.keystore$/i,
  /\.jks$/i,
]

const EXT_LANGUAGE_MAP: Record<string, string> = {
  '.ts': 'ts',
  '.tsx': 'tsx',
  '.js': 'js',
  '.jsx': 'jsx',
  '.mjs': 'js',
  '.cjs': 'js',
  '.json': 'json',
  '.md': 'markdown',
  '.markdown': 'markdown',
  '.css': 'css',
  '.scss': 'css',
  '.less': 'css',
  '.html': 'html',
  '.htm': 'html',
  '.xml': 'xml',
  '.svg': 'xml',
  '.py': 'python',
  '.sh': 'bash',
  '.bash': 'bash',
  '.zsh': 'bash',
  '.sql': 'sql',
  '.yml': 'yaml',
  '.yaml': 'yaml',
  '.go': 'go',
  '.rs': 'rust',
  '.java': 'java',
  '.diff': 'diff',
  '.patch': 'diff',
  '.txt': 'text',
  '.log': 'text',
}

const BLOCKED_COMMAND_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i,
    reason: '包含递归强制删除（rm -rf），已按高危红线拦截。',
  },
  { re: /\bsudo\b/i, reason: '不支持在工作台命令台执行提权命令（sudo）。' },
  { re: /\bmkfs\b/i, reason: '包含磁盘格式化命令（mkfs），已拦截。' },
  { re: /\bdd\s+if=/i, reason: '包含底层写入命令（dd），已拦截。' },
  {
    re: /\b(shutdown|reboot|halt)\b/i,
    reason: '包含系统关机或重启命令，已拦截。',
  },
  {
    re: /\bchmod\s+(-R\s+)?777\b/i,
    reason: '包含危险权限放开（chmod 777），已拦截。',
  },
  { re: /\bkill\s+-9\b/i, reason: '包含强制杀进程命令（kill -9），已拦截。' },
  {
    re: /\bgit\s+push\b.*(--force|-f\b)/i,
    reason: '包含强制推送（git push --force），已按高危红线拦截。',
  },
  {
    re: /\bgit\s+reset\s+--hard\b/i,
    reason: '包含不可逆重置（git reset --hard），已拦截。',
  },
  {
    re: /\bDROP\s+(TABLE|DATABASE)\b/i,
    reason: '包含破坏性数据库操作（DROP），已拦截。',
  },
  {
    re: /\bTRUNCATE\s+TABLE\b/i,
    reason: '包含破坏性数据库操作（TRUNCATE），已拦截。',
  },
  {
    re: /\bkubectl\s+delete\b/i,
    reason: '包含集群资源删除（kubectl delete），已拦截。',
  },
  {
    re: /\bdocker\s+(system\s+prune|rm\s+-f)\b/i,
    reason: '包含不可逆容器清理操作，已拦截。',
  },
  {
    re: /\|\s*(ba|z)?sh\b/i,
    reason: '包含管道直接执行脚本（| sh），已拦截。',
  },
]

const SHELL_CHAIN_OR_REDIRECT_RE = /(>>?|;|&&|\|\||`|\$\()/

const READ_ONLY_COMMAND_PATTERNS: RegExp[] = [
  /^git\s+(status|diff|log|branch|show|rev-parse)\b/,
  /^(ls|ll|pwd|cat|head|tail|wc|grep|find|rg|which|tree|stat)\b/,
  /^node\s+(-v|--version)$/,
  /^npm\s+(-v|--version)$/,
  /^yarn\s+(-v|--version)$/,
  /^python3?\s+(--version|-V)$/,
  /^(df|du|ps)\b/,
  /^kubectl\s+(get|describe|logs)\b/,
  /^docker\s+(ps|logs)\b/,
]

export const isSensitiveFile = (relPath: string): boolean => {
  const base = path.basename(String(relPath || ''))
  return SENSITIVE_NAME_PATTERNS.some((pattern) => pattern.test(base))
}

const languageForFile = (filePath: string): string => {
  const ext = path.extname(filePath).toLowerCase()
  return EXT_LANGUAGE_MAP[ext] || 'text'
}

const toPosixRel = (repoRoot: string, absolutePath: string): string => {
  const rel = path.relative(repoRoot, absolutePath)
  return rel ? rel.split(path.sep).join('/') : ''
}

export const resolveSafeProjectPath = (
  repoRoot: string,
  relativePath = ''
): { rootReal: string; targetReal: string; relativePath: string } => {
  if (!repoRoot || !existsSync(repoRoot)) {
    throw new UserInputError('项目目录不存在或无法访问')
  }
  const rootReal = realpathSync(repoRoot)
  const raw = String(relativePath || '').trim()
  if (raw.includes('\0')) {
    throw new UserInputError('路径包含非法字符')
  }

  const candidate = path.isAbsolute(raw)
    ? path.resolve(raw)
    : path.resolve(rootReal, raw || '.')

  const lexicalRelative = path.relative(rootReal, candidate)
  if (lexicalRelative.startsWith('..') || path.isAbsolute(lexicalRelative)) {
    throw new UserInputError('禁止访问项目目录之外的文件')
  }

  let targetReal: string
  if (existsSync(candidate)) {
    targetReal = realpathSync(candidate)
  } else {
    const parent = path.dirname(candidate)
    if (!existsSync(parent)) {
      throw new UserInputError('目标路径不存在')
    }
    const parentReal = realpathSync(parent)
    targetReal = path.join(parentReal, path.basename(candidate))
  }

  const relative = path.relative(rootReal, targetReal)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new UserInputError('禁止访问项目目录之外的文件')
  }

  return {
    rootReal,
    targetReal,
    relativePath: relative ? relative.split(path.sep).join('/') : '',
  }
}

const loadGitStatusMap = async (
  rootReal: string
): Promise<Map<string, string>> => {
  const statusMap = new Map<string, string>()
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['status', '--porcelain=v1', '-uall'],
      { cwd: rootReal, timeout: 6000, maxBuffer: 2 * 1024 * 1024 }
    )
    for (const line of stdout.split('\n')) {
      if (line.length < 4) continue
      const xy = line.slice(0, 2)
      let filePath = line.slice(3).trim()
      const renameIdx = filePath.indexOf(' -> ')
      if (renameIdx !== -1) filePath = filePath.slice(renameIdx + 4).trim()
      const normalized = filePath.replace(/^"|"$/g, '')
      const code =
        xy === '??'
          ? '?'
          : xy[1] && xy[1] !== ' '
            ? xy[1]
            : xy[0] && xy[0] !== ' '
              ? xy[0]
              : 'M'
      statusMap.set(normalized, code)
    }
  } catch {
    // 非 Git 仓库或 git 不可用时静默返回空映射
  }
  return statusMap
}

export interface WorkbenchDirEntry {
  name: string
  path: string
  kind: 'dir' | 'file'
  size: number | null
  gitStatus: string | null
  sensitive: boolean
}

export const listProjectDirectory = async (
  repoRoot: string,
  dirPath = '',
  query = ''
): Promise<WorkbenchDirEntry[]> => {
  const { rootReal, targetReal } = resolveSafeProjectPath(repoRoot, dirPath)
  const stat = statSync(targetReal)
  if (!stat.isDirectory()) {
    throw new UserInputError('目标路径不是目录')
  }

  const gitMap = await loadGitStatusMap(rootReal)
  const needle = String(query || '')
    .trim()
    .toLowerCase()

  if (!needle) {
    const dirents = readdirSync(targetReal, { withFileTypes: true })
    const entries: WorkbenchDirEntry[] = []

    for (const dirent of dirents) {
      if (dirent.isDirectory() && SKIP_DIRS.has(dirent.name)) continue
      const abs = path.join(targetReal, dirent.name)
      const rel = toPosixRel(rootReal, abs)
      const isDir = dirent.isDirectory()
      let size: number | null = null
      if (!isDir) {
        try {
          size = statSync(abs).size
        } catch {
          size = null
        }
      }
      entries.push({
        name: dirent.name,
        path: rel,
        kind: isDir ? 'dir' : 'file',
        size,
        gitStatus: gitMap.get(rel) || null,
        sensitive: !isDir && isSensitiveFile(rel),
      })
    }

    entries.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    return entries
  }

  // 有界 DFS/BFS 搜索文件与目录
  const results: WorkbenchDirEntry[] = []
  const stack: Array<{ dir: string; depth: number }> = [
    { dir: targetReal, depth: 0 },
  ]
  let visited = 0

  while (
    stack.length > 0 &&
    visited < MAX_SEARCH_VISITS &&
    results.length < MAX_SEARCH_RESULTS
  ) {
    const current = stack.pop()
    if (!current) break
    let dirents
    try {
      dirents = readdirSync(current.dir, { withFileTypes: true })
    } catch {
      continue
    }

    for (const dirent of dirents) {
      visited += 1
      if (visited > MAX_SEARCH_VISITS || results.length >= MAX_SEARCH_RESULTS) {
        break
      }
      if (dirent.isDirectory() && SKIP_DIRS.has(dirent.name)) continue
      const abs = path.join(current.dir, dirent.name)
      const rel = toPosixRel(rootReal, abs)
      const isDir = dirent.isDirectory()

      if (rel.toLowerCase().includes(needle)) {
        let size: number | null = null
        if (!isDir) {
          try {
            size = statSync(abs).size
          } catch {
            size = null
          }
        }
        results.push({
          name: dirent.name,
          path: rel,
          kind: isDir ? 'dir' : 'file',
          size,
          gitStatus: gitMap.get(rel) || null,
          sensitive: !isDir && isSensitiveFile(rel),
        })
      }

      if (isDir && current.depth < MAX_SEARCH_DEPTH) {
        stack.push({ dir: abs, depth: current.depth + 1 })
      }
    }
  }

  results.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1
    return a.path.localeCompare(b.path)
  })
  return results
}

export interface WorkbenchFileResult {
  path: string
  name: string
  absolutePath: string
  language: string
  size: number
  lineCount: number
  content: string
  truncated: boolean
  binary: boolean
}

export const readProjectFile = (
  repoRoot: string,
  filePath: string
): WorkbenchFileResult => {
  if (!String(filePath || '').trim()) {
    throw new UserInputError('文件路径不能为空')
  }
  const { targetReal, relativePath } = resolveSafeProjectPath(
    repoRoot,
    filePath
  )
  if (isSensitiveFile(relativePath)) {
    throw new UserInputError('敏感凭证文件不支持在工作台预览')
  }
  if (!existsSync(targetReal)) {
    throw new UserInputError('文件不存在')
  }
  const stat = statSync(targetReal)
  if (stat.isDirectory()) {
    throw new UserInputError('无法按文本预览目录')
  }

  const rawBuf = readFileSync(targetReal)
  const sampleLen = Math.min(rawBuf.length, 8192)
  let isBinary = false
  for (let i = 0; i < sampleLen; i += 1) {
    if (rawBuf[i] === 0) {
      isBinary = true
      break
    }
  }

  if (isBinary) {
    return {
      path: relativePath,
      name: path.basename(targetReal),
      absolutePath: targetReal,
      language: 'text',
      size: stat.size,
      lineCount: 0,
      content: '',
      truncated: false,
      binary: true,
    }
  }

  const truncated = rawBuf.length > MAX_FILE_BYTES
  const slice = truncated ? rawBuf.subarray(0, MAX_FILE_BYTES) : rawBuf
  const content = slice.toString('utf8')
  const lineCount = content ? content.split('\n').length : 0

  return {
    path: relativePath,
    name: path.basename(targetReal),
    absolutePath: targetReal,
    language: languageForFile(targetReal),
    size: stat.size,
    lineCount,
    content,
    truncated,
    binary: false,
  }
}

export interface WorkbenchGitFileEntry {
  path: string
  indexStatus: string
  worktreeStatus: string
  staged: boolean
  untracked: boolean
}

export interface WorkbenchGitCommitEntry {
  hash: string
  shortHash: string
  subject: string
  author: string
  date: string
}

export interface WorkbenchGitStatusResult {
  valid: boolean
  branch: string
  ahead: number
  behind: number
  files: WorkbenchGitFileEntry[]
  commits: WorkbenchGitCommitEntry[]
  error: string | null
}

export const readProjectGitStatus = async (
  repoRoot: string
): Promise<WorkbenchGitStatusResult> => {
  let rootReal: string
  try {
    rootReal = resolveSafeProjectPath(repoRoot, '').rootReal
  } catch (err) {
    return {
      valid: false,
      branch: '',
      ahead: 0,
      behind: 0,
      files: [],
      commits: [],
      error: err instanceof Error ? err.message : '项目目录不可访问',
    }
  }

  try {
    const { stdout } = await execFileAsync(
      'git',
      ['status', '--porcelain=v1', '-b', '-uall'],
      { cwd: rootReal, timeout: 8000, maxBuffer: 2 * 1024 * 1024 }
    )

    const lines = stdout.split('\n').filter(Boolean)
    let branch = ''
    let ahead = 0
    let behind = 0
    const files: WorkbenchGitFileEntry[] = []

    for (const line of lines) {
      if (line.startsWith('## ')) {
        const header = line.slice(3).trim()
        const branchMatch = header.match(/^([^.\s]+)/)
        branch = branchMatch ? branchMatch[1] : header
        const aheadMatch = header.match(/ahead (\d+)/)
        const behindMatch = header.match(/behind (\d+)/)
        ahead = aheadMatch ? Number(aheadMatch[1]) : 0
        behind = behindMatch ? Number(behindMatch[1]) : 0
        continue
      }
      if (line.length < 4) continue
      const indexStatus = line[0]
      const worktreeStatus = line[1]
      let filePath = line.slice(3).trim()
      const renameIdx = filePath.indexOf(' -> ')
      if (renameIdx !== -1) filePath = filePath.slice(renameIdx + 4).trim()
      const cleaned = filePath.replace(/^"|"$/g, '')
      const untracked = indexStatus === '?' && worktreeStatus === '?'
      const staged = !untracked && indexStatus !== ' '

      files.push({
        path: cleaned,
        indexStatus,
        worktreeStatus,
        staged,
        untracked,
      })
    }

    let commits: WorkbenchGitCommitEntry[] = []
    try {
      const logRes = await execFileAsync(
        'git',
        ['log', '-n', '10', '--format=%H%x1f%h%x1f%s%x1f%an%x1f%aI'],
        { cwd: rootReal, timeout: 8000, maxBuffer: 1024 * 1024 }
      )
      commits = logRes.stdout
        .split('\n')
        .filter(Boolean)
        .map((row) => {
          const [hash, shortHash, subject, author, date] = row.split('\x1f')
          return {
            hash: hash || '',
            shortHash: shortHash || '',
            subject: subject || '',
            author: author || '',
            date: date || '',
          }
        })
    } catch {
      commits = []
    }

    return {
      valid: true,
      branch,
      ahead,
      behind,
      files,
      commits,
      error: null,
    }
  } catch (err) {
    return {
      valid: false,
      branch: '',
      ahead: 0,
      behind: 0,
      files: [],
      commits: [],
      error: err instanceof Error ? err.message : '当前目录不是有效的 Git 仓库',
    }
  }
}

const countDiffStats = (diffText: string) => {
  let added = 0
  let removed = 0
  for (const line of diffText.split('\n')) {
    if (line.startsWith('+++') || line.startsWith('---')) continue
    if (line.startsWith('+')) added += 1
    else if (line.startsWith('-')) removed += 1
  }
  return { added, removed }
}

const truncateUtf8 = (text: string, maxBytes: number) => {
  const buf = Buffer.from(text, 'utf8')
  if (buf.length <= maxBytes) return { text, truncated: false }
  return {
    text: buf.subarray(0, maxBytes).toString('utf8'),
    truncated: true,
  }
}

export const readProjectGitDiff = async (
  repoRoot: string,
  options: {
    filePath?: string | null
    staged?: boolean | null
    commitHash?: string | null
  } = {}
) => {
  const { rootReal } = resolveSafeProjectPath(repoRoot, '')
  const commitHash = String(options.commitHash || '').trim()
  const filePath = String(options.filePath || '').trim()
  const staged = Boolean(options.staged)

  if (commitHash) {
    if (!/^[0-9a-f]{6,40}$/i.test(commitHash)) {
      throw new UserInputError('提交哈希格式无效')
    }
    const { stdout } = await execFileAsync(
      'git',
      ['show', '--stat', '--patch', '--no-color', commitHash],
      { cwd: rootReal, timeout: 10000, maxBuffer: 4 * 1024 * 1024 }
    )
    const clipped = truncateUtf8(stdout, MAX_DIFF_BYTES)
    const stats = countDiffStats(clipped.text)
    return {
      title: `Commit ${commitHash.slice(0, 7)}`,
      diff: clipped.text,
      added: stats.added,
      removed: stats.removed,
      truncated: clipped.truncated,
    }
  }

  if (filePath) {
    const safe = resolveSafeProjectPath(rootReal, filePath)
    if (isSensitiveFile(safe.relativePath)) {
      throw new UserInputError('敏感凭证文件不支持查看 Diff')
    }
    const args = ['diff', '--no-color']
    if (staged) args.push('--cached')
    args.push('--', safe.relativePath)

    const { stdout } = await execFileAsync('git', args, {
      cwd: rootReal,
      timeout: 8000,
      maxBuffer: 4 * 1024 * 1024,
    })

    if (stdout.trim()) {
      const clipped = truncateUtf8(stdout, MAX_DIFF_BYTES)
      const stats = countDiffStats(clipped.text)
      return {
        title: safe.relativePath,
        diff: clipped.text,
        added: stats.added,
        removed: stats.removed,
        truncated: clipped.truncated,
      }
    }

    // 检查是否为未跟踪新文件
    try {
      const statusOut = await execFileAsync(
        'git',
        ['status', '--porcelain=v1', '--', safe.relativePath],
        { cwd: rootReal, timeout: 6000 }
      )
      if (statusOut.stdout.trim().startsWith('??')) {
        const file = readProjectFile(rootReal, safe.relativePath)
        const synthetic = [
          `--- /dev/null`,
          `+++ b/${safe.relativePath}`,
          file.binary
            ? 'Binary file (preview skipped)'
            : `@@ -0,0 +1,${Math.max(1, file.lineCount)} @@`,
          ...(file.binary
            ? []
            : file.content.split('\n').map((line) => `+${line}`)),
        ].join('\n')
        const clipped = truncateUtf8(synthetic, MAX_DIFF_BYTES)
        const stats = countDiffStats(clipped.text)
        return {
          title: `${safe.relativePath}（新文件）`,
          diff: clipped.text,
          added: stats.added,
          removed: stats.removed,
          truncated: clipped.truncated || file.truncated,
        }
      }
    } catch {
      // 忽略并走空结果
    }

    return {
      title: safe.relativePath,
      diff: '',
      added: 0,
      removed: 0,
      truncated: false,
    }
  }

  const statRes = await execFileAsync('git', ['diff', '--no-color', '--stat'], {
    cwd: rootReal,
    timeout: 8000,
  })
  const patchRes = await execFileAsync('git', ['diff', '--no-color'], {
    cwd: rootReal,
    timeout: 10000,
    maxBuffer: 4 * 1024 * 1024,
  })
  const combined = [statRes.stdout.trim(), patchRes.stdout.trim()]
    .filter(Boolean)
    .join('\n\n')
  const clipped = truncateUtf8(combined, MAX_DIFF_BYTES)
  const stats = countDiffStats(clipped.text)

  return {
    title: '工作区全部未暂存变更',
    diff: clipped.text,
    added: stats.added,
    removed: stats.removed,
    truncated: clipped.truncated,
  }
}

export type WorkbenchCommandRisk = 'READ_ONLY' | 'MUTATING' | 'BLOCKED'

export const classifyWorkbenchCommand = (
  rawCommand: string
): { riskLevel: WorkbenchCommandRisk; reason: string } => {
  const command = String(rawCommand || '').trim()
  if (!command) {
    return { riskLevel: 'BLOCKED', reason: '命令不能为空。' }
  }

  for (const rule of BLOCKED_COMMAND_PATTERNS) {
    if (rule.re.test(command)) {
      return { riskLevel: 'BLOCKED', reason: rule.reason }
    }
  }

  if (
    !SHELL_CHAIN_OR_REDIRECT_RE.test(command) &&
    READ_ONLY_COMMAND_PATTERNS.some((re) => re.test(command))
  ) {
    return { riskLevel: 'READ_ONLY', reason: '只读诊断命令，可直接执行。' }
  }

  return {
    riskLevel: 'MUTATING',
    reason: '该命令可能修改工作区文件或触发构建/测试，请确认后执行。',
  }
}

export interface WorkbenchCommandExecutionResult {
  status: 'EXECUTED' | 'NEEDS_CONFIRMATION' | 'BLOCKED' | 'TIMEOUT'
  riskLevel: WorkbenchCommandRisk
  reason: string
  command: string
  cwd: string
  exitCode: number | null
  stdout: string
  stderr: string
  durationMs: number
  truncated: boolean
}

export const executeWorkbenchCommand = async (
  repoRoot: string,
  rawCommand: string,
  confirmed = false
): Promise<WorkbenchCommandExecutionResult> => {
  const { rootReal } = resolveSafeProjectPath(repoRoot, '')
  const command = String(rawCommand || '').trim()
  const { riskLevel, reason } = classifyWorkbenchCommand(command)

  if (riskLevel === 'BLOCKED') {
    return {
      status: 'BLOCKED',
      riskLevel,
      reason,
      command,
      cwd: rootReal,
      exitCode: null,
      stdout: '',
      stderr: '',
      durationMs: 0,
      truncated: false,
    }
  }

  if (riskLevel === 'MUTATING' && !confirmed) {
    return {
      status: 'NEEDS_CONFIRMATION',
      riskLevel,
      reason,
      command,
      cwd: rootReal,
      exitCode: null,
      stdout: '',
      stderr: '',
      durationMs: 0,
      truncated: false,
    }
  }

  const startedAt = Date.now()
  const sanitizedEnv: NodeJS.ProcessEnv = { ...process.env }
  for (const key of Object.keys(sanitizedEnv)) {
    if (/(SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY)/i.test(key)) {
      delete sanitizedEnv[key]
    }
  }

  return new Promise((resolve) => {
    execFile(
      '/bin/zsh',
      ['-lc', command],
      {
        cwd: rootReal,
        env: sanitizedEnv,
        timeout: CMD_TIMEOUT_MS,
        maxBuffer: 512 * 1024,
      },
      (error, stdout, stderr) => {
        const durationMs = Date.now() - startedAt
        const outClipped = truncateUtf8(
          String(stdout || ''),
          MAX_CMD_OUTPUT_BYTES
        )
        const errClipped = truncateUtf8(
          String(stderr || ''),
          MAX_CMD_OUTPUT_BYTES
        )
        const timedOut = Boolean(
          error &&
          (error as NodeJS.ErrnoException & { killed?: boolean }).killed
        )
        const exitCode =
          error && typeof (error as { code?: unknown }).code === 'number'
            ? ((error as { code: number }).code as number)
            : error
              ? 1
              : 0

        resolve({
          status: timedOut ? 'TIMEOUT' : 'EXECUTED',
          riskLevel,
          reason: timedOut ? '命令执行超过 30 秒已超时终止。' : reason,
          command,
          cwd: rootReal,
          exitCode: timedOut ? null : exitCode,
          stdout: outClipped.text,
          stderr: errClipped.text,
          durationMs,
          truncated: outClipped.truncated || errClipped.truncated,
        })
      }
    )
  })
}

export interface WorkbenchSearchHit {
  path: string
  name: string
  line: number
  text: string
}

const MAX_GREP_FILE_BYTES = 256 * 1024

export const searchProjectContent = async (
  repoRoot: string,
  rawQuery: string,
  limit = 80
): Promise<WorkbenchSearchHit[]> => {
  const { rootReal } = resolveSafeProjectPath(repoRoot, '')
  const query = String(rawQuery || '').trim()
  if (!query) {
    throw new UserInputError('搜索关键词不能为空')
  }
  if (query.length > 160) {
    throw new UserInputError('搜索关键词不能超过 160 个字符')
  }
  const maxHits = Math.max(1, Math.min(120, Number(limit) || 80))
  const hits: WorkbenchSearchHit[] = []

  // Git 仓库优先使用 git grep（速度快且自动尊重 .gitignore）
  let usedGitGrep = false
  if (existsSync(path.join(rootReal, '.git'))) {
    try {
      const { stdout } = await execFileAsync(
        'git',
        ['grep', '-n', '-I', '--fixed-strings', '-i', '--', query],
        { cwd: rootReal, timeout: 8000, maxBuffer: 2 * 1024 * 1024 }
      )
      usedGitGrep = true
      for (const row of stdout.split('\n')) {
        if (!row) continue
        const firstColon = row.indexOf(':')
        const secondColon =
          firstColon === -1 ? -1 : row.indexOf(':', firstColon + 1)
        if (firstColon === -1 || secondColon === -1) continue
        const relPath = row.slice(0, firstColon)
        if (isSensitiveFile(relPath)) continue
        const lineNum = Number(row.slice(firstColon + 1, secondColon))
        const snippet = row
          .slice(secondColon + 1)
          .trim()
          .slice(0, 240)
        if (!Number.isFinite(lineNum) || lineNum < 1) continue
        hits.push({
          path: relPath,
          name: path.basename(relPath),
          line: lineNum,
          text: snippet,
        })
        if (hits.length >= maxHits) break
      }
      return hits
    } catch (error) {
      const errCode = (error as { code?: unknown })?.code
      if (errCode === 1) {
        return []
      }
      usedGitGrep = false
    }
  }

  if (usedGitGrep) return hits

  // 非 Git 目录兜底：有界文本文件扫描
  const needle = query.toLowerCase()
  const stack: Array<{ dir: string; depth: number }> = [
    { dir: rootReal, depth: 0 },
  ]
  let visited = 0

  while (
    stack.length > 0 &&
    visited < MAX_SEARCH_VISITS &&
    hits.length < maxHits
  ) {
    const current = stack.pop()
    if (!current) break
    let dirents
    try {
      dirents = readdirSync(current.dir, { withFileTypes: true })
    } catch {
      continue
    }

    for (const dirent of dirents) {
      visited += 1
      if (visited > MAX_SEARCH_VISITS || hits.length >= maxHits) break
      if (dirent.isDirectory()) {
        if (!SKIP_DIRS.has(dirent.name) && current.depth < MAX_SEARCH_DEPTH) {
          stack.push({
            dir: path.join(current.dir, dirent.name),
            depth: current.depth + 1,
          })
        }
        continue
      }
      const abs = path.join(current.dir, dirent.name)
      const rel = toPosixRel(rootReal, abs)
      if (isSensitiveFile(rel)) continue
      try {
        const stat = statSync(abs)
        if (stat.size > MAX_GREP_FILE_BYTES) continue
        const buf = readFileSync(abs)
        const sampleLen = Math.min(buf.length, 4096)
        let isBinary = false
        for (let i = 0; i < sampleLen; i += 1) {
          if (buf[i] === 0) {
            isBinary = true
            break
          }
        }
        if (isBinary) continue
        const lines = buf.toString('utf8').split('\n')
        for (let idx = 0; idx < lines.length; idx += 1) {
          if (lines[idx].toLowerCase().includes(needle)) {
            hits.push({
              path: rel,
              name: dirent.name,
              line: idx + 1,
              text: lines[idx].trim().slice(0, 240),
            })
            if (hits.length >= maxHits) break
          }
        }
      } catch {
        continue
      }
    }
  }

  return hits
}

export const stageProjectFiles = async (
  repoRoot: string,
  filePaths: string[] = [],
  unstage = false
): Promise<WorkbenchGitStatusResult> => {
  const { rootReal } = resolveSafeProjectPath(repoRoot, '')
  const cleaned = Array.isArray(filePaths)
    ? filePaths.map((p) => String(p || '').trim()).filter(Boolean)
    : []

  if (cleaned.length === 0) {
    const args = unstage ? ['reset', 'HEAD'] : ['add', '-A']
    await execFileAsync('git', args, { cwd: rootReal, timeout: 10000 })
  } else {
    const safePaths = cleaned.map(
      (p) => resolveSafeProjectPath(rootReal, p).relativePath
    )
    const args = unstage
      ? ['reset', 'HEAD', '--', ...safePaths]
      : ['add', '--', ...safePaths]
    await execFileAsync('git', args, { cwd: rootReal, timeout: 10000 })
  }

  return readProjectGitStatus(rootReal)
}

export interface WorkbenchCommitResult {
  hash: string
  shortHash: string
  summary: string
}

export const commitProjectChanges = async (
  repoRoot: string,
  rawMessage: string
): Promise<WorkbenchCommitResult> => {
  const { rootReal } = resolveSafeProjectPath(repoRoot, '')
  const message = String(rawMessage || '').trim()
  if (!message) {
    throw new UserInputError('提交说明不能为空')
  }
  if (message.length > 500) {
    throw new UserInputError('提交说明不能超过 500 个字符')
  }

  const stagedCheck = await execFileAsync(
    'git',
    ['diff', '--cached', '--name-only'],
    { cwd: rootReal, timeout: 8000 }
  )
  const stagedFiles = stagedCheck.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (stagedFiles.length === 0) {
    throw new UserInputError('暂无已暂存的变更可提交')
  }

  await execFileAsync('git', ['commit', '-m', message], {
    cwd: rootReal,
    timeout: 15000,
  })

  const revRes = await execFileAsync('git', ['rev-parse', 'HEAD'], {
    cwd: rootReal,
    timeout: 6000,
  })
  const hash = revRes.stdout.trim()
  return {
    hash,
    shortHash: hash.slice(0, 7),
    summary: `已本地提交 ${stagedFiles.length} 个文件（${hash.slice(0, 7)}），未自动推送。`,
  }
}
