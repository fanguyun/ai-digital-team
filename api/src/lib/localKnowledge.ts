import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'

import {
  resolveArtifactsRoot,
  stripVaultPrefix,
  toVaultPath,
} from './artifactVault'

export const KNOWLEDGE_SUBDIR = 'knowledge'
export const GLOBAL_KNOWLEDGE_SCOPE = '_global'
const MAX_NOTE_BYTES = 100_000
const SAFE_SCOPE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/

export type LocalKnowledgeNote = {
  id: string
  path: string
  title: string
  projectKey: string
  tags: string[]
  excerpt: string
  content: string
  sourceType: string
  sourceRef: string
  createdAt: string
}

export type SaveLocalKnowledgeInput = {
  title: string
  content: string
  projectKey?: string | null
  tags?: string[] | null
  sourceType?: string | null
  sourceRef?: string | null
  env?: NodeJS.ProcessEnv
  repoRoot?: string
}

const normalizeScope = (projectKey?: string | null) => {
  const trimmed = typeof projectKey === 'string' ? projectKey.trim() : ''
  if (!trimmed || trimmed === GLOBAL_KNOWLEDGE_SCOPE) {
    return GLOBAL_KNOWLEDGE_SCOPE
  }
  return SAFE_SCOPE_RE.test(trimmed) ? trimmed : GLOBAL_KNOWLEDGE_SCOPE
}

const slugifyTitle = (title: string) => {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
  if (ascii.length >= 3) return ascii
  return createHash('sha256').update(title).digest('hex').slice(0, 8)
}

const makeExcerpt = (content: string, maxLen = 180) => {
  const flat = content.replace(/\s+/g, ' ').trim()
  if (flat.length <= maxLen) return flat
  return `${flat.slice(0, maxLen - 1)}…`
}

const knowledgeRootDir = (opts?: {
  env?: NodeJS.ProcessEnv
  repoRoot?: string
}) => path.join(resolveArtifactsRoot(opts), KNOWLEDGE_SUBDIR)

const assertKnowledgeVaultPath = (
  vaultPath: string,
  opts?: { env?: NodeJS.ProcessEnv; repoRoot?: string }
) => {
  const rel = stripVaultPrefix(vaultPath)
  if (!rel.startsWith(`${KNOWLEDGE_SUBDIR}/`) || !rel.endsWith('.md')) {
    throw new Error(`非法的知识库路径：${vaultPath}`)
  }
  const root = path.resolve(knowledgeRootDir(opts))
  const full = path.resolve(resolveArtifactsRoot(opts), rel)
  const inside = path.relative(root, full)
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) {
    throw new Error(`知识库路径超出安全边界：${vaultPath}`)
  }
  return full
}

const serializeNote = (
  meta: {
    title: string
    projectKey: string
    tags: string[]
    sourceType: string
    sourceRef: string
    createdAt: string
  },
  content: string
) => {
  const lines = [
    '---',
    `title: ${JSON.stringify(meta.title)}`,
    `projectKey: ${JSON.stringify(meta.projectKey)}`,
    `tags: ${JSON.stringify(meta.tags)}`,
    `sourceType: ${JSON.stringify(meta.sourceType)}`,
    `sourceRef: ${JSON.stringify(meta.sourceRef)}`,
    `createdAt: ${JSON.stringify(meta.createdAt)}`,
    '---',
    '',
    content.trim(),
    '',
  ]
  return lines.join('\n')
}

const parseStringMeta = (raw: string | undefined, fallback: string) => {
  if (!raw) return fallback
  const trimmed = raw.trim()
  try {
    const parsed = JSON.parse(trimmed)
    return typeof parsed === 'string' ? parsed : fallback
  } catch {
    return trimmed
  }
}

const parseTagsMeta = (raw: string | undefined): string[] => {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw.trim())
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
      .slice(0, 12)
  } catch {
    return []
  }
}

const parseNoteFile = (
  raw: string,
  vaultPath: string,
  fallbackScope: string,
  fallbackCreatedAt: string
): LocalKnowledgeNote => {
  let title = path.posix.basename(vaultPath, '.md')
  let projectKey = fallbackScope
  let tags: string[] = []
  let sourceType = 'manual'
  let sourceRef = ''
  let createdAt = fallbackCreatedAt
  let body = raw

  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (match) {
    const header = match[1]
    body = match[2] || ''
    const fields = new Map<string, string>()
    for (const line of header.split(/\r?\n/)) {
      const idx = line.indexOf(':')
      if (idx <= 0) continue
      const k = line.slice(0, idx).trim()
      const v = line.slice(idx + 1).trim()
      fields.set(k, v)
    }
    title = parseStringMeta(fields.get('title'), title)
    projectKey = normalizeScope(
      parseStringMeta(fields.get('projectKey'), fallbackScope)
    )
    tags = parseTagsMeta(fields.get('tags'))
    sourceType = parseStringMeta(fields.get('sourceType'), 'manual')
    sourceRef = parseStringMeta(fields.get('sourceRef'), '')
    createdAt = parseStringMeta(fields.get('createdAt'), fallbackCreatedAt)
  }

  const cleanBody = body.trim()
  return {
    id: createHash('sha1').update(vaultPath).digest('hex').slice(0, 16),
    path: vaultPath,
    title,
    projectKey,
    tags,
    excerpt: makeExcerpt(cleanBody),
    content: cleanBody,
    sourceType,
    sourceRef,
    createdAt,
  }
}

export const saveLocalKnowledgeNote = ({
  title,
  content,
  projectKey,
  tags,
  sourceType,
  sourceRef,
  env,
  repoRoot,
}: SaveLocalKnowledgeInput): LocalKnowledgeNote => {
  const cleanTitle = String(title || '').trim()
  if (!cleanTitle || cleanTitle.length > 120) {
    throw new Error('知识标题需为 1～120 个字符')
  }
  const cleanContent = String(content || '').trim()
  if (!cleanContent) {
    throw new Error('知识正文不能为空')
  }
  if (Buffer.byteLength(cleanContent, 'utf8') > MAX_NOTE_BYTES) {
    throw new Error('单条知识正文不能超过 100KB')
  }

  const scope = normalizeScope(projectKey)
  const cleanTags = Array.isArray(tags)
    ? [
        ...new Set(tags.map((t) => String(t || '').trim()).filter(Boolean)),
      ].slice(0, 12)
    : []
  const createdAt = new Date().toISOString()
  const stamp = createdAt.replace(/[-:.TZ]/g, '').slice(0, 14)
  const slug = slugifyTitle(cleanTitle)
  const shortHash = createHash('sha256')
    .update(`${cleanTitle}:${createdAt}:${Math.random()}`)
    .digest('hex')
    .slice(0, 6)
  const fileName = `${stamp}-${slug}-${shortHash}.md`
  const scopeDir = path.join(knowledgeRootDir({ env, repoRoot }), scope)
  mkdirSync(scopeDir, { recursive: true })

  const vaultPath = toVaultPath(KNOWLEDGE_SUBDIR, scope, fileName)
  const fullPath = assertKnowledgeVaultPath(vaultPath, { env, repoRoot })
  const meta = {
    title: cleanTitle,
    projectKey: scope,
    tags: cleanTags,
    sourceType:
      String(sourceType || 'manual')
        .trim()
        .slice(0, 40) || 'manual',
    sourceRef: String(sourceRef || '')
      .trim()
      .slice(0, 300),
    createdAt,
  }
  writeFileSync(fullPath, serializeNote(meta, cleanContent), 'utf8')

  return {
    id: createHash('sha1').update(vaultPath).digest('hex').slice(0, 16),
    path: vaultPath,
    ...meta,
    excerpt: makeExcerpt(cleanContent),
    content: cleanContent,
  }
}

const readNotesInScope = (
  scope: string,
  opts?: { env?: NodeJS.ProcessEnv; repoRoot?: string }
): LocalKnowledgeNote[] => {
  const dir = path.join(knowledgeRootDir(opts), scope)
  if (!existsSync(dir)) return []
  const notes: LocalKnowledgeNote[] = []
  for (const entry of readdirSync(dir)) {
    if (!entry.endsWith('.md')) continue
    const full = path.join(dir, entry)
    try {
      const stat = statSync(full)
      if (!stat.isFile() || stat.size > MAX_NOTE_BYTES * 2) continue
      const raw = readFileSync(full, 'utf8')
      const vaultPath = toVaultPath(KNOWLEDGE_SUBDIR, scope, entry)
      notes.push(parseNoteFile(raw, vaultPath, scope, stat.mtime.toISOString()))
    } catch {
      // 跳过单个损坏或不可读文件
    }
  }
  return notes
}

export const listLocalKnowledgeNotes = ({
  projectKey,
  query,
  limit = 50,
  env,
  repoRoot,
}: {
  projectKey?: string | null
  query?: string | null
  limit?: number | null
  env?: NodeJS.ProcessEnv
  repoRoot?: string
} = {}): LocalKnowledgeNote[] => {
  const root = knowledgeRootDir({ env, repoRoot })
  if (!existsSync(root)) return []

  const scopes = projectKey?.trim()
    ? [normalizeScope(projectKey)]
    : readdirSync(root).filter((entry) => {
        try {
          return statSync(path.join(root, entry)).isDirectory()
        } catch {
          return false
        }
      })

  let notes = scopes.flatMap((scope) =>
    readNotesInScope(scope, { env, repoRoot })
  )
  const q = typeof query === 'string' ? query.trim().toLowerCase() : ''
  if (q) {
    notes = notes.filter(
      (note) =>
        note.title.toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q) ||
        note.path.toLowerCase().includes(q) ||
        note.tags.some((tag) => tag.toLowerCase().includes(q))
    )
  }

  const max = Math.min(Math.max(Number(limit || 50), 1), 100)
  return notes
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, max)
}

const tokenizeQuery = (query: string) => {
  const lowered = query.toLowerCase()
  const rawTokens = lowered
    .split(/[\s,，。！？；;：:()（）\[\]{}"'`/\\|-]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2)
  const tokens = new Set<string>(rawTokens)
  // 对连续中文短语补充 2-gram，提高中文命中率
  for (const token of rawTokens) {
    if (/^[\u4e00-\u9fa5]{3,}$/.test(token)) {
      for (let i = 0; i <= token.length - 2; i += 1) {
        tokens.add(token.slice(i, i + 2))
      }
    }
  }
  return [...tokens].slice(0, 24)
}

export const searchLocalKnowledgeForPrompt = ({
  projectKey,
  query,
  limit = 3,
  maxTotalChars = 2400,
  env,
  repoRoot,
}: {
  projectKey?: string | null
  query: string
  limit?: number
  maxTotalChars?: number
  env?: NodeJS.ProcessEnv
  repoRoot?: string
}): LocalKnowledgeNote[] => {
  const trimmedQuery = String(query || '').trim()
  if (trimmedQuery.length < 2) return []

  const normalizedProject = projectKey?.trim()
    ? normalizeScope(projectKey)
    : GLOBAL_KNOWLEDGE_SCOPE
  const scopes =
    normalizedProject === GLOBAL_KNOWLEDGE_SCOPE
      ? [GLOBAL_KNOWLEDGE_SCOPE]
      : [normalizedProject, GLOBAL_KNOWLEDGE_SCOPE]

  const candidates = scopes.flatMap((scope) =>
    readNotesInScope(scope, { env, repoRoot })
  )
  if (!candidates.length) return []

  const tokens = tokenizeQuery(trimmedQuery)
  if (!tokens.length) return []

  const scored = candidates
    .map((note) => {
      const titleLow = note.title.toLowerCase()
      const tagsLow = note.tags.map((t) => t.toLowerCase())
      const contentLow = note.content.toLowerCase()
      let score = 0
      for (const token of tokens) {
        if (titleLow.includes(token)) score += 3
        if (tagsLow.some((t) => t.includes(token))) score += 2
        if (contentLow.includes(token)) score += 1
      }
      if (score > 0 && note.projectKey === normalizedProject) {
        score += 1
      }
      return { note, score }
    })
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score || b.note.createdAt.localeCompare(a.note.createdAt)
    )
    .slice(0, limit)

  let remaining = maxTotalChars
  const selected: LocalKnowledgeNote[] = []
  for (const { note } of scored) {
    if (remaining <= 80) break
    const budget = Math.min(note.content.length, Math.min(remaining, 900))
    const trimmedContent =
      note.content.length > budget
        ? `${note.content.slice(0, budget)}…`
        : note.content
    remaining -= trimmedContent.length
    selected.push({
      ...note,
      excerpt: trimmedContent,
    })
  }
  return selected
}

export const deleteLocalKnowledgeNote = ({
  path: vaultPath,
  env,
  repoRoot,
}: {
  path: string
  env?: NodeJS.ProcessEnv
  repoRoot?: string
}): boolean => {
  const fullPath = assertKnowledgeVaultPath(vaultPath, { env, repoRoot })
  if (!existsSync(fullPath)) return false
  unlinkSync(fullPath)
  return true
}
