import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'

import { resolveRepoRoot } from './roleEvaluationDispatch'

export const VAULT_PREFIX = 'vault://'
export const DEFAULT_ARTIFACT_MAX_BYTES = 200_000

const DEFAULT_DENY_SEGMENTS = [
  '.env',
  '.git',
  '.ssh',
  'node_modules',
  'file-history',
]

export const isVaultPath = (value?: string | null): boolean =>
  typeof value === 'string' && value.trim().startsWith(VAULT_PREFIX)

/**
 * 去掉 vault:// 前缀并规范化为相对 posix 路径；禁止绝对路径、空路径与 .. 逃逸。
 */
export const stripVaultPrefix = (value: string): string => {
  const trimmed = String(value || '').trim()
  if (!isVaultPath(trimmed)) {
    throw new Error(`不是有效的 vault 路径：${trimmed}`)
  }
  const raw = trimmed.slice(VAULT_PREFIX.length).replace(/\\/g, '/')
  if (!raw || raw.startsWith('/')) {
    throw new Error(`非法的 vault 相对路径：${trimmed}`)
  }
  const normalized = path.posix.normalize(raw).replace(/^\/+/, '')
  if (
    !normalized ||
    normalized === '.' ||
    normalized === '..' ||
    normalized.startsWith('../')
  ) {
    throw new Error(`非法的 vault 相对路径：${trimmed}`)
  }
  return normalized
}

export const toVaultPath = (...segments: string[]): string => {
  const joined = segments
    .map((segment) => String(segment || '').replace(/\\/g, '/'))
    .filter(Boolean)
    .join('/')
  return `${VAULT_PREFIX}${stripVaultPrefix(`${VAULT_PREFIX}${joined}`)}`
}

/**
 * 本地非代码产物空间根目录优先级：
 * 1. PDT_ARTIFACTS_DIR（显式配置）
 * 2. $PDT_DATA_DIR/artifacts（Electron 桌面端与应用数据目录）
 * 3. <repoRoot>/data/artifacts（本地开发回退，已加入 .gitignore）
 */
export const resolveArtifactsRoot = ({
  env = process.env,
  repoRoot,
}: {
  env?: NodeJS.ProcessEnv
  repoRoot?: string
} = {}): string => {
  const explicit = env.PDT_ARTIFACTS_DIR?.trim()
  if (explicit) return path.resolve(explicit)
  const dataDir = env.PDT_DATA_DIR?.trim()
  if (dataDir) return path.join(path.resolve(dataDir), 'artifacts')
  return path.join(repoRoot || resolveRepoRoot(), 'data', 'artifacts')
}

const isInsideRoot = (root: string, target: string) => {
  const relative = path.relative(root, target)
  return !relative.startsWith('..') && !path.isAbsolute(relative)
}

const isDeniedSegment = (relativePosix: string, denySegments: string[]) =>
  denySegments.some(
    (segment) =>
      relativePosix === segment || relativePosix.startsWith(`${segment}/`)
  )

const ensureSafeDirectory = (root: string, relativeDir: string) => {
  mkdirSync(root, { recursive: true })
  let current = realpathSync(root)
  const parts = relativeDir.split('/').filter((part) => part && part !== '.')
  for (const segment of parts) {
    if (segment === '..') {
      throw new Error('产物目录不能包含 ..')
    }
    current = path.join(current, segment)
    if (!existsSync(current)) {
      try {
        mkdirSync(current)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      }
    }
    const entry = lstatSync(current)
    if (entry.isSymbolicLink() || !entry.isDirectory()) {
      throw new Error('产物目录必须是真实目录，不能是符号链接')
    }
  }
  return current
}

const assertNoSymlinkEscape = (root: string, absolute: string) => {
  if (!existsSync(root)) return
  const realRoot = realpathSync(root)
  if (existsSync(absolute)) {
    if (!isInsideRoot(realRoot, realpathSync(absolute))) {
      throw new Error('产物路径通过符号链接逃逸出根目录')
    }
    return
  }
  let parent = path.dirname(absolute)
  while (!existsSync(parent) && parent !== path.dirname(parent)) {
    parent = path.dirname(parent)
  }
  if (existsSync(parent) && !isInsideRoot(realRoot, realpathSync(parent))) {
    throw new Error('产物父目录通过符号链接逃逸出根目录')
  }
}

export const resolveVaultFile = (
  vaultPath: string,
  {
    env = process.env,
    repoRoot,
    allowMissing = false,
  }: {
    env?: NodeJS.ProcessEnv
    repoRoot?: string
    allowMissing?: boolean
  } = {}
): string => {
  const relative = stripVaultPrefix(vaultPath)
  const root = resolveArtifactsRoot({ env, repoRoot })
  const absolute = path.resolve(root, relative)
  if (!isInsideRoot(root, absolute)) {
    throw new Error('产物路径不在本地产物空间内')
  }
  if (!allowMissing && !existsSync(absolute)) {
    throw new Error('产物文件不存在')
  }
  assertNoSymlinkEscape(root, absolute)
  return absolute
}

export const writeVaultFile = (
  vaultPath: string,
  content: string,
  {
    env = process.env,
    repoRoot,
    exclusive = false,
  }: {
    env?: NodeJS.ProcessEnv
    repoRoot?: string
    exclusive?: boolean
  } = {}
): string => {
  const relative = stripVaultPrefix(vaultPath)
  const root = resolveArtifactsRoot({ env, repoRoot })
  const dir = path.posix.dirname(relative)
  const fileName = path.posix.basename(relative)
  const targetDir = ensureSafeDirectory(root, dir === '.' ? '' : dir)
  const target = path.join(targetDir, fileName)

  if (exclusive) {
    try {
      writeFileSync(target, content, { flag: 'wx', encoding: 'utf8' })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      if (
        lstatSync(target).isSymbolicLink() ||
        readFileSync(target, 'utf8') !== content
      ) {
        throw new Error('该产物已存在且内容不同，不能覆盖')
      }
    }
  } else {
    if (existsSync(target) && lstatSync(target).isSymbolicLink()) {
      throw new Error('目标产物不能是符号链接')
    }
    writeFileSync(target, content, { encoding: 'utf8' })
  }

  return `${VAULT_PREFIX}${relative}`
}

export const resolveStoredFilePath = (
  storedPath: string,
  {
    projectRoot,
    repoRoot,
    env = process.env,
  }: {
    projectRoot?: string | null
    repoRoot?: string
    env?: NodeJS.ProcessEnv
  } = {}
): {
  scope: 'vault' | 'repo'
  root: string
  absolute: string
  relative: string
} => {
  if (isVaultPath(storedPath)) {
    const relative = stripVaultPrefix(storedPath)
    const root = resolveArtifactsRoot({ env, repoRoot })
    const absolute = resolveVaultFile(storedPath, {
      env,
      repoRoot,
      allowMissing: true,
    })
    return { scope: 'vault', root, absolute, relative }
  }

  const fallbackRoot = repoRoot || resolveRepoRoot()
  const primaryRoot = projectRoot || fallbackRoot
  const primaryAbsolute = path.resolve(primaryRoot, storedPath)
  if (
    isInsideRoot(primaryRoot, primaryAbsolute) &&
    (existsSync(primaryAbsolute) || primaryRoot === fallbackRoot)
  ) {
    return {
      scope: 'repo',
      root: primaryRoot,
      absolute: primaryAbsolute,
      relative: path.relative(primaryRoot, primaryAbsolute),
    }
  }

  const fallbackAbsolute = path.resolve(fallbackRoot, storedPath)
  if (
    isInsideRoot(fallbackRoot, fallbackAbsolute) &&
    existsSync(fallbackAbsolute)
  ) {
    return {
      scope: 'repo',
      root: fallbackRoot,
      absolute: fallbackAbsolute,
      relative: path.relative(fallbackRoot, fallbackAbsolute),
    }
  }

  return {
    scope: 'repo',
    root: primaryRoot,
    absolute: primaryAbsolute,
    relative: path.relative(primaryRoot, primaryAbsolute),
  }
}

export const readVaultOrRepoText = (
  storedPath: string,
  {
    projectRoot,
    repoRoot,
    env = process.env,
    maxBytes = DEFAULT_ARTIFACT_MAX_BYTES,
    denySegments = DEFAULT_DENY_SEGMENTS,
  }: {
    projectRoot?: string | null
    repoRoot?: string
    env?: NodeJS.ProcessEnv
    maxBytes?: number
    denySegments?: string[]
  } = {}
): string => {
  const resolved = resolveStoredFilePath(storedPath, {
    projectRoot,
    repoRoot,
    env,
  })
  const normalizedRel = resolved.relative.split(path.sep).join('/')

  if (!isInsideRoot(resolved.root, resolved.absolute)) {
    throw new Error(
      resolved.scope === 'vault' ? '路径不在本地产物空间内' : '路径不在仓库内'
    )
  }
  if (
    resolved.scope === 'repo' &&
    isDeniedSegment(normalizedRel, denySegments)
  ) {
    throw new Error('该路径不允许读取')
  }
  if (!existsSync(resolved.absolute)) {
    throw new Error('文件不存在')
  }
  const canonicalRel = path.relative(
    realpathSync(resolved.root),
    realpathSync(resolved.absolute)
  )
  const canonicalPosix = canonicalRel.split(path.sep).join('/')
  if (
    canonicalRel.startsWith('..') ||
    path.isAbsolute(canonicalRel) ||
    (resolved.scope === 'repo' && isDeniedSegment(canonicalPosix, denySegments))
  ) {
    throw new Error('该路径不允许读取')
  }
  const stat = statSync(resolved.absolute)
  if (!stat.isFile()) throw new Error('路径不是文件')
  if (stat.size > maxBytes) {
    throw new Error('文件超过 200KB，请在本地打开')
  }

  return readFileSync(resolved.absolute, 'utf8')
}

export const archiveRepoFileToVault = (
  repoRoot: string,
  relativePath: string,
  targetVaultPath: string,
  options: { env?: NodeJS.ProcessEnv; exclusive?: boolean } = {}
): string | null => {
  const absolute = path.resolve(repoRoot, relativePath)
  if (!isInsideRoot(repoRoot, absolute) || !existsSync(absolute)) {
    return null
  }
  const entry = lstatSync(absolute)
  if (entry.isSymbolicLink() || !entry.isFile()) {
    return null
  }
  const content = readFileSync(absolute, 'utf8')
  const saved = writeVaultFile(targetVaultPath, content, {
    env: options.env,
    repoRoot,
    exclusive: options.exclusive,
  })
  unlinkSync(absolute)
  return saved
}
