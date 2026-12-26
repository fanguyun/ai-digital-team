const MAX_HIGHLIGHT_LENGTH = 20000

const DIFF_LANGS = new Set(['diff', 'patch', 'udiff'])

const LANG_ALIASES = {
  js: 'js',
  javascript: 'js',
  mjs: 'js',
  cjs: 'js',
  jsx: 'js',
  ts: 'ts',
  typescript: 'ts',
  tsx: 'ts',
  json: 'json',
  py: 'python',
  python: 'python',
  sql: 'sql',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  shell: 'bash',
  yaml: 'yaml',
  yml: 'yaml',
  css: 'css',
  scss: 'css',
  less: 'css',
  html: 'html',
  xml: 'html',
  svg: 'html',
  go: 'go',
  golang: 'go',
  rs: 'rust',
  rust: 'rust',
  java: 'java',
}

const KEYWORD_SETS = {
  js: new Set([
    'async',
    'await',
    'break',
    'case',
    'catch',
    'class',
    'const',
    'continue',
    'default',
    'delete',
    'do',
    'else',
    'export',
    'extends',
    'false',
    'finally',
    'for',
    'from',
    'function',
    'if',
    'import',
    'in',
    'instanceof',
    'let',
    'new',
    'null',
    'of',
    'return',
    'static',
    'super',
    'switch',
    'this',
    'throw',
    'true',
    'try',
    'typeof',
    'undefined',
    'var',
    'void',
    'while',
    'yield',
  ]),
  ts: new Set([
    'abstract',
    'any',
    'as',
    'async',
    'await',
    'boolean',
    'break',
    'case',
    'catch',
    'class',
    'const',
    'continue',
    'declare',
    'default',
    'delete',
    'do',
    'else',
    'enum',
    'export',
    'extends',
    'false',
    'finally',
    'for',
    'from',
    'function',
    'if',
    'implements',
    'import',
    'in',
    'infer',
    'instanceof',
    'interface',
    'is',
    'keyof',
    'let',
    'never',
    'new',
    'null',
    'number',
    'object',
    'of',
    'private',
    'protected',
    'public',
    'readonly',
    'return',
    'satisfies',
    'static',
    'string',
    'super',
    'switch',
    'this',
    'throw',
    'true',
    'try',
    'type',
    'typeof',
    'undefined',
    'unknown',
    'var',
    'void',
    'while',
    'yield',
  ]),
  python: new Set([
    'and',
    'as',
    'assert',
    'async',
    'await',
    'break',
    'class',
    'continue',
    'def',
    'del',
    'elif',
    'else',
    'except',
    'False',
    'finally',
    'for',
    'from',
    'global',
    'if',
    'import',
    'in',
    'is',
    'lambda',
    'None',
    'nonlocal',
    'not',
    'or',
    'pass',
    'raise',
    'return',
    'True',
    'try',
    'while',
    'with',
    'yield',
  ]),
  sql: new Set([
    'select',
    'from',
    'where',
    'join',
    'left',
    'right',
    'inner',
    'outer',
    'on',
    'as',
    'and',
    'or',
    'not',
    'null',
    'is',
    'in',
    'like',
    'group',
    'by',
    'order',
    'asc',
    'desc',
    'limit',
    'offset',
    'insert',
    'into',
    'values',
    'update',
    'set',
    'delete',
    'create',
    'table',
    'alter',
    'drop',
    'index',
    'distinct',
    'union',
    'all',
    'having',
    'case',
    'when',
    'then',
    'else',
    'end',
    'exists',
    'true',
    'false',
  ]),
  bash: new Set([
    'if',
    'then',
    'else',
    'elif',
    'fi',
    'for',
    'while',
    'do',
    'done',
    'case',
    'esac',
    'in',
    'function',
    'return',
    'exit',
    'export',
    'local',
    'readonly',
    'source',
    'echo',
    'cd',
    'ls',
    'grep',
    'find',
    'git',
    'node',
    'npm',
    'yarn',
    'true',
    'false',
  ]),
  json: new Set(['true', 'false', 'null']),
  yaml: new Set(['true', 'false', 'null', 'yes', 'no']),
  go: new Set([
    'break',
    'case',
    'chan',
    'const',
    'continue',
    'default',
    'defer',
    'else',
    'fallthrough',
    'for',
    'func',
    'go',
    'goto',
    'if',
    'import',
    'interface',
    'map',
    'package',
    'range',
    'return',
    'select',
    'struct',
    'switch',
    'type',
    'var',
    'true',
    'false',
    'nil',
  ]),
  rust: new Set([
    'as',
    'async',
    'await',
    'break',
    'const',
    'continue',
    'crate',
    'else',
    'enum',
    'extern',
    'false',
    'fn',
    'for',
    'if',
    'impl',
    'in',
    'let',
    'loop',
    'match',
    'mod',
    'move',
    'mut',
    'pub',
    'ref',
    'return',
    'self',
    'Self',
    'static',
    'struct',
    'super',
    'trait',
    'true',
    'type',
    'unsafe',
    'use',
    'where',
    'while',
  ]),
  java: new Set([
    'abstract',
    'boolean',
    'break',
    'byte',
    'case',
    'catch',
    'char',
    'class',
    'const',
    'continue',
    'default',
    'do',
    'double',
    'else',
    'enum',
    'extends',
    'false',
    'final',
    'finally',
    'float',
    'for',
    'if',
    'implements',
    'import',
    'instanceof',
    'int',
    'interface',
    'long',
    'new',
    'null',
    'package',
    'private',
    'protected',
    'public',
    'return',
    'short',
    'static',
    'super',
    'switch',
    'this',
    'throw',
    'throws',
    'true',
    'try',
    'void',
    'while',
  ]),
}

const normalizeLang = (raw) => {
  const key = String(raw || '')
    .trim()
    .toLowerCase()
  return LANG_ALIASES[key] || null
}

export const isDiffLanguage = (lang, code) => {
  const normalized = String(lang || '')
    .trim()
    .toLowerCase()
  if (DIFF_LANGS.has(normalized)) return true
  if (normalized && normalized !== 'code' && normalized !== 'text') return false

  const text = String(code || '')
  const firstLines = text.split('\n').slice(0, 6)
  const hasDiffHeader = firstLines.some(
    (line) => line.startsWith('diff --git ') || line.startsWith('@@ ')
  )
  if (!hasDiffHeader) return false
  const lines = text.split('\n')
  return lines.some((l) => l.startsWith('+') || l.startsWith('-'))
}

export const parseDiffLines = (code) => {
  const rawLines = String(code || '').split('\n')
  let added = 0
  let removed = 0
  const lines = rawLines.map((text, index) => {
    let type = 'ctx'
    if (
      text.startsWith('diff --git ') ||
      text.startsWith('index ') ||
      text.startsWith('+++ ') ||
      text.startsWith('--- ') ||
      text.startsWith('new file mode ') ||
      text.startsWith('deleted file mode ')
    ) {
      type = 'meta'
    } else if (text.startsWith('@@')) {
      type = 'hunk'
    } else if (text.startsWith('+')) {
      type = 'add'
      added += 1
    } else if (text.startsWith('-')) {
      type = 'del'
      removed += 1
    }
    return { type, text, index }
  })

  return { added, removed, lines }
}

const pushToken = (tokens, type, text) => {
  if (!text) return
  const prev = tokens[tokens.length - 1]
  if (prev && prev.type === type) {
    prev.text += text
  } else {
    tokens.push({ type, text })
  }
}

export const tokenizeCode = (code, rawLanguage) => {
  const source = String(code || '')
  if (!source) return []
  const lang = normalizeLang(rawLanguage)
  if (!lang || source.length > MAX_HIGHLIGHT_LENGTH) {
    return [{ type: 'plain', text: source }]
  }

  const keywords = KEYWORD_SETS[lang] || null
  const supportsSlashComment =
    lang === 'js' ||
    lang === 'ts' ||
    lang === 'css' ||
    lang === 'go' ||
    lang === 'rust' ||
    lang === 'java'
  const supportsHashComment =
    lang === 'python' || lang === 'bash' || lang === 'yaml'
  const supportsDashComment = lang === 'sql'
  const supportsHtmlComment = lang === 'html'
  const caseInsensitiveKw = lang === 'sql'

  const tokens = []
  let i = 0
  const len = source.length

  while (i < len) {
    const ch = source[i]
    const next = source[i + 1]

    // HTML comment <!-- ... -->
    if (supportsHtmlComment && source.startsWith('<!--', i)) {
      const end = source.indexOf('-->', i + 4)
      const sliceEnd = end === -1 ? len : end + 3
      pushToken(tokens, 'comment', source.slice(i, sliceEnd))
      i = sliceEnd
      continue
    }

    // Block comment /* ... */
    if (supportsSlashComment && ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2)
      const sliceEnd = end === -1 ? len : end + 2
      pushToken(tokens, 'comment', source.slice(i, sliceEnd))
      i = sliceEnd
      continue
    }

    // Line comment //
    if (supportsSlashComment && ch === '/' && next === '/') {
      const nl = source.indexOf('\n', i)
      const sliceEnd = nl === -1 ? len : nl
      pushToken(tokens, 'comment', source.slice(i, sliceEnd))
      i = sliceEnd
      continue
    }

    // Line comment #
    if (supportsHashComment && ch === '#') {
      const nl = source.indexOf('\n', i)
      const sliceEnd = nl === -1 ? len : nl
      pushToken(tokens, 'comment', source.slice(i, sliceEnd))
      i = sliceEnd
      continue
    }

    // Line comment --
    if (supportsDashComment && ch === '-' && next === '-') {
      const nl = source.indexOf('\n', i)
      const sliceEnd = nl === -1 ? len : nl
      pushToken(tokens, 'comment', source.slice(i, sliceEnd))
      i = sliceEnd
      continue
    }

    // Strings: '...', "...", `...`
    if (
      ch === '"' ||
      ch === "'" ||
      (ch === '`' && (lang === 'js' || lang === 'ts'))
    ) {
      let j = i + 1
      while (j < len) {
        if (source[j] === '\\' && j + 1 < len) {
          j += 2
          continue
        }
        if (source[j] === ch) {
          j += 1
          break
        }
        if (ch !== '`' && source[j] === '\n') {
          break
        }
        j += 1
      }
      pushToken(tokens, 'string', source.slice(i, j))
      i = j
      continue
    }

    // HTML tag name
    if (lang === 'html' && ch === '<') {
      let j = i + 1
      if (source[j] === '/') j += 1
      while (j < len && /[a-zA-Z0-9_-]/.test(source[j])) j += 1
      if (j > i + 1) {
        pushToken(tokens, 'type', source.slice(i, j))
        i = j
        continue
      }
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i + 1
      while (j < len && /[0-9._xXa-fA-F]/.test(source[j])) j += 1
      pushToken(tokens, 'number', source.slice(i, j))
      i = j
      continue
    }

    // Identifiers & keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1
      while (j < len && /[a-zA-Z0-9_$-]/.test(source[j])) {
        if (source[j] === '-' && lang !== 'css' && lang !== 'bash') break
        j += 1
      }
      const word = source.slice(i, j)
      const lookup = caseInsensitiveKw ? word.toLowerCase() : word
      if (keywords && keywords.has(lookup)) {
        pushToken(tokens, 'keyword', word)
      } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word) && lang !== 'sql') {
        pushToken(tokens, 'type', word)
      } else {
        pushToken(tokens, 'plain', word)
      }
      i = j
      continue
    }

    pushToken(tokens, 'plain', ch)
    i += 1
  }

  return tokens
}

export const tokenizeCodeByLine = (code, rawLanguage) => {
  const tokens = tokenizeCode(code, rawLanguage)
  const lines = [[]]
  for (const token of tokens) {
    const parts = token.text.split('\n')
    parts.forEach((part, idx) => {
      if (idx > 0) lines.push([])
      if (part) {
        lines[lines.length - 1].push({ type: token.type, text: part })
      }
    })
  }
  return lines
}
