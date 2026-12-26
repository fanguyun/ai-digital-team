import {
  isDiffLanguage,
  parseDiffLines,
  tokenizeCode,
  tokenizeCodeByLine,
} from './codeHighlight'

describe('codeHighlight', () => {
  it('detects diff language explicitly and by content signature', () => {
    expect(isDiffLanguage('diff', 'any')).toBe(true)
    expect(isDiffLanguage('patch', 'any')).toBe(true)
    expect(isDiffLanguage('code', '@@ -1,2 +1,2 @@\n-old\n+new')).toBe(true)
    expect(isDiffLanguage('ts', '@@ -1,2 +1,2 @@\n-old\n+new')).toBe(false)
    expect(isDiffLanguage('code', 'const x = 1 + 2')).toBe(false)
  })

  it('parses diff lines and counts added/removed rows', () => {
    const sample = [
      'diff --git a/a.ts b/a.ts',
      '--- a/a.ts',
      '+++ b/a.ts',
      '@@ -1,2 +1,3 @@',
      ' const keep = true',
      '-const oldVal = 1',
      '+const newVal = 2',
      '+const extra = 3',
    ].join('\n')

    const parsed = parseDiffLines(sample)
    expect(parsed.added).toBe(2)
    expect(parsed.removed).toBe(1)
    expect(parsed.lines[0].type).toBe('meta')
    expect(parsed.lines[3].type).toBe('hunk')
    expect(parsed.lines[4].type).toBe('ctx')
    expect(parsed.lines[5].type).toBe('del')
    expect(parsed.lines[6].type).toBe('add')
  })

  it('tokenizes TypeScript keywords, strings, comments, numbers, and types', () => {
    const code = '// header\nconst count: Number = 42\nconst s = "ok"'
    const tokens = tokenizeCode(code, 'ts')
    expect(tokens.some((t) => t.type === 'comment')).toBe(true)
    expect(tokens.some((t) => t.type === 'keyword' && t.text === 'const')).toBe(
      true
    )
    expect(tokens.some((t) => t.type === 'type' && t.text === 'Number')).toBe(
      true
    )
    expect(tokens.some((t) => t.type === 'number' && t.text === '42')).toBe(
      true
    )
    expect(tokens.some((t) => t.type === 'string' && t.text === '"ok"')).toBe(
      true
    )

    const lines = tokenizeCodeByLine(code, 'ts')
    expect(lines).toHaveLength(3)
  })

  it('falls back to plain text for unknown languages or huge inputs', () => {
    const unknown = tokenizeCode('hello world', 'brainfuck')
    expect(unknown).toEqual([{ type: 'plain', text: 'hello world' }])

    const huge = 'const x = 1\n'.repeat(2500)
    const fallback = tokenizeCode(huge, 'ts')
    expect(fallback).toEqual([{ type: 'plain', text: huge }])
  })
})
