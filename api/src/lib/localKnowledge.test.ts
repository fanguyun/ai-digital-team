import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import {
  deleteLocalKnowledgeNote,
  listLocalKnowledgeNotes,
  saveLocalKnowledgeNote,
  searchLocalKnowledgeForPrompt,
} from './localKnowledge'

describe('localKnowledge vault storage', () => {
  const tmpRoot = mkdtempSync(path.join(tmpdir(), 'pdt-kb-'))
  const env = { PDT_ARTIFACTS_DIR: tmpRoot } as unknown as NodeJS.ProcessEnv

  afterAll(() => {
    rmSync(tmpRoot, { recursive: true, force: true })
  })

  it('saves notes scoped by projectKey and lists them cleanly', () => {
    const savedFlock = saveLocalKnowledgeNote({
      title: 'Flock 打包签名说明',
      content: '本地打包采用 ad-hoc 签名，不会覆盖 /Applications/Flock.app。',
      projectKey: 'flock-app',
      tags: ['打包', 'macOS'],
      sourceType: 'scenario-reply',
      sourceRef: 'scenario:main-chat',
      env,
    })
    const savedGlobal = saveLocalKnowledgeNote({
      title: '通用排查清单',
      content: '先看日志与环境变量，再查依赖版本。',
      projectKey: null,
      tags: ['排查'],
      env,
    })

    expect(savedFlock.path).toMatch(/^vault:\/\/knowledge\/flock-app\/.+\.md$/)
    expect(savedGlobal.path).toMatch(/^vault:\/\/knowledge\/_global\/.+\.md$/)

    const flockNotes = listLocalKnowledgeNotes({ projectKey: 'flock-app', env })
    expect(flockNotes).toHaveLength(1)
    expect(flockNotes[0].title).toBe('Flock 打包签名说明')
    expect(flockNotes[0].tags).toEqual(['打包', 'macOS'])

    const allNotes = listLocalKnowledgeNotes({ env })
    expect(allNotes).toHaveLength(2)
  })

  it('scores relevant notes and caps prompt budget', () => {
    saveLocalKnowledgeNote({
      title: 'gRPC 商品接口规范',
      content: 'A'.repeat(1200) + ' product-display 读写说明',
      projectKey: 'flock-app',
      tags: ['grpc', '商品'],
      env,
    })

    const hits = searchLocalKnowledgeForPrompt({
      projectKey: 'flock-app',
      query: '商品接口 gRPC 规范怎么写',
      limit: 2,
      maxTotalChars: 500,
      env,
    })
    expect(hits.length).toBeGreaterThanOrEqual(1)
    expect(hits[0].title).toBe('gRPC 商品接口规范')
    expect(hits[0].excerpt.length).toBeLessThanOrEqual(501)
  })

  it('rejects path traversal and non-knowledge paths on delete', () => {
    expect(() =>
      deleteLocalKnowledgeNote({ path: 'vault://reports/other.md', env })
    ).toThrow()
    expect(() =>
      deleteLocalKnowledgeNote({
        path: 'vault://knowledge/../../etc/passwd.md',
        env,
      })
    ).toThrow()

    const note = saveLocalKnowledgeNote({
      title: '临时笔记',
      content: '用于删除测试',
      projectKey: 'tmp-proj',
      env,
    })
    expect(deleteLocalKnowledgeNote({ path: note.path, env })).toBe(true)
    expect(deleteLocalKnowledgeNote({ path: note.path, env })).toBe(false)
  })
})
