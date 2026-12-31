import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import Database from 'better-sqlite3'

import {
  extractAntigravityUserText,
  findAntigravityTranscriptFile,
  hasAntigravityCliConversation,
  loadAntigravitySessions,
  summarizeAntigravityLines,
} from './antigravitySessions'

const line = (value: Record<string, unknown>) => JSON.stringify(value)

const TEAM_AGENTS = [
  { slug: 'main-agent', name: '数字总经理', en: 'Main Agent' },
  {
    slug: 'software-engineer-agent',
    name: '软件工程师',
    en: 'Software Engineer Agent',
  },
  {
    slug: 'qa-security-engineer-agent',
    name: '质量与安全工程师',
    en: 'QA & Security Engineer Agent',
  },
]

describe('antigravitySessions', () => {
  it('extracts user text from USER_REQUEST tags and strips metadata', () => {
    expect(
      extractAntigravityUserText(
        '<USER_REQUEST>\n接入 Antigravity 运行记录\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nnow\n</ADDITIONAL_METADATA>'
      )
    ).toBe('接入 Antigravity 运行记录')

    expect(
      extractAntigravityUserText(
        '直接提问\n<ADDITIONAL_METADATA>\nmeta\n</ADDITIONAL_METADATA>'
      )
    ).toBe('直接提问')
  })

  it('summarizes multi-turn Antigravity sessions with agent routing, tokens, and completion status', () => {
    const now = Date.parse('2026-12-04T04:15:00Z')
    const lines = [
      line({
        step_index: 0,
        type: 'USER_INPUT',
        status: 'DONE',
        created_at: '2026-12-04T04:05:00Z',
        content:
          '<USER_REQUEST>\n帮我实现运行记录接入 Antigravity 会话同步，并且顺便确认一下这个超长标题能否被正常截断而不会丢失掉全部内容导致记录为空\n</USER_REQUEST>',
      }),
      line({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-04T04:05:10Z',
        model: 'gemini-4-neon-high',
        input_tokens: 1000,
        cache_read_tokens: 0,
        output_tokens: 200,
        tool_calls: [
          {
            name: 'read_file',
            args: {
              Path: '"/Users/fan/ai-digital-team/agents/software-engineer-agent/AGENTS.md"',
            },
          },
        ],
      }),
      line({
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-04T04:06:00Z',
        model: 'gemini-4-neon-high',
        input_tokens: 300,
        cache_read_tokens: 1100,
        output_tokens: 450,
        content:
          '本次使用：软件工程师（Software Engineer Agent）；Skill：base-guidelines；原因：设计接入方案。\n\n已完成方案。',
      }),
      line({
        step_index: 3,
        type: 'USER_INPUT',
        status: 'DONE',
        created_at: '2026-12-04T04:10:00Z',
        content: '<USER_REQUEST>\n确认实施\n</USER_REQUEST>',
      }),
      line({
        step_index: 4,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-04T04:11:00Z',
        model: 'gemini-4-neon-high',
        input_tokens: 500,
        cache_read_tokens: 1500,
        output_tokens: 120,
        tool_calls: [
          {
            name: 'edit_file',
            args: {
              Path: '"/Users/fan/ai-digital-team/api/src/lib/deepseekSessionSync.ts"',
            },
          },
        ],
      }),
    ]

    const snapshots = summarizeAntigravityLines(
      lines,
      'conv-1',
      now,
      TEAM_AGENTS
    )

    expect(snapshots).toHaveLength(2)
    expect(snapshots[0]).toMatchObject({
      sessionId: 'conv-1:1',
      platform: 'antigravity',
      cwdName: 'ai-digital-team',
      primaryAgent: 'software-engineer-agent',
      status: 'COMPLETED',
      stage: 'DELIVERY',
      modelId: 'gemini-4-neon-high',
      inputTokens: 1300,
      outputTokens: 650,
      cachedTokens: 1100,
    })
    expect(snapshots[0].title.length).toBeLessThanOrEqual(80)
    expect(snapshots[0].title).toContain('帮我实现运行记录接入 Antigravity')

    expect(snapshots[1]).toMatchObject({
      sessionId: 'conv-1:2',
      platform: 'antigravity',
      title: '确认实施',
      cwdName: 'ai-digital-team',
      primaryAgent: 'main-agent',
      status: 'RUNNING',
      stage: 'EXECUTION',
      inputTokens: 500,
      outputTokens: 120,
      cachedTokens: 1500,
    })
  })

  it('ignores sessions unrelated to personal digital team', () => {
    const lines = [
      line({
        type: 'USER_INPUT',
        created_at: '2026-12-04T04:00:00Z',
        content: '<USER_REQUEST>\n今天吃什么\n</USER_REQUEST>',
      }),
      line({
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-04T04:00:05Z',
        content: '可以试试拉面。',
      }),
    ]

    expect(
      summarizeAntigravityLines(
        lines,
        'conv-other',
        Date.parse('2026-12-04T04:01:00Z'),
        TEAM_AGENTS
      )
    ).toEqual([])
  })

  it('recognizes cross-workspace sessions via plugin skill references or route headers', () => {
    const lines = [
      line({
        type: 'USER_INPUT',
        created_at: '2026-12-04T04:00:00Z',
        content: '<USER_REQUEST>\n检查订单接口安全风险\n</USER_REQUEST>',
      }),
      line({
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-04T04:00:10Z',
        tool_calls: [
          {
            name: 'read_file',
            args: {
              Path: '"/Users/fan/.gemini/config/plugins/personal-digital-team/skills/main-agent/references/qa-security-engineer-agent.md"',
            },
          },
          {
            name: 'read_file',
            args: {
              Path: '"/Users/fan/my-shop/src/order.ts"',
            },
          },
        ],
      }),
      line({
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-04T04:00:20Z',
        content:
          '本次使用：质量与安全工程师（QA & Security Engineer Agent）；Skill：security-reviewer；原因：审查订单接口权限。\n\n审查报告。',
      }),
    ]

    const snapshots = summarizeAntigravityLines(
      lines,
      'conv-shop',
      Date.parse('2026-12-04T04:01:00Z'),
      TEAM_AGENTS
    )
    expect(snapshots).toHaveLength(1)
    expect(snapshots[0]).toMatchObject({
      sessionId: 'conv-shop:1',
      platform: 'antigravity',
      title: '检查订单接口安全风险',
      cwdName: 'my-shop',
      primaryAgent: 'qa-security-engineer-agent',
      status: 'COMPLETED',
    })
  })

  it('loads transcripts from ANTIGRAVITY_BRAIN_ROOT and rejects path traversal', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'agy-brain-'))
    const originalRoot = process.env.ANTIGRAVITY_BRAIN_ROOT
    try {
      const logDir = path.join(root, 'conv-abc', '.system_generated', 'logs')
      mkdirSync(logDir, { recursive: true })
      writeFileSync(
        path.join(logDir, 'transcript.jsonl'),
        [
          line({
            type: 'USER_INPUT',
            created_at: '2026-12-04T04:00:00Z',
            content: '<USER_REQUEST>\n梳理数字团队规则\n</USER_REQUEST>',
          }),
          line({
            type: 'PLANNER_RESPONSE',
            status: 'DONE',
            created_at: '2026-12-04T04:00:10Z',
            content:
              '本次使用：未使用子 Agent；Skill：未使用 Skill；原因：直接问答。\n\n整理完毕。',
          }),
        ].join('\n')
      )

      expect(findAntigravityTranscriptFile('conv-abc', root)).toBe(
        path.join(logDir, 'transcript.jsonl')
      )
      expect(findAntigravityTranscriptFile('../escape', root)).toBeNull()

      process.env.ANTIGRAVITY_BRAIN_ROOT = root
      const loaded = await loadAntigravitySessions(
        root,
        Date.parse('2026-12-04T04:05:00Z')
      )
      expect(loaded).toHaveLength(1)
      expect(loaded[0]).toMatchObject({
        sessionId: 'conv-abc:1',
        platform: 'antigravity',
        title: '梳理数字团队规则',
        primaryAgent: 'main-agent',
        status: 'COMPLETED',
      })
    } finally {
      if (originalRoot === undefined) delete process.env.ANTIGRAVITY_BRAIN_ROOT
      else process.env.ANTIGRAVITY_BRAIN_ROOT = originalRoot
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('distinguishes CLI conversations and searches both app and CLI brain roots', () => {
    const temp = mkdtempSync(path.join(tmpdir(), 'agy-dual-'))
    const appBrain = path.join(temp, 'app-brain')
    const cliRoot = path.join(temp, 'cli-root')
    const cliBrain = path.join(cliRoot, 'brain')
    const origApp = process.env.ANTIGRAVITY_BRAIN_ROOT
    const origCli = process.env.ANTIGRAVITY_CLI_ROOT
    const origCliBrain = process.env.ANTIGRAVITY_CLI_BRAIN_ROOT

    try {
      const appLogDir = path.join(
        appBrain,
        'conv-desktop',
        '.system_generated',
        'logs'
      )
      const cliLogDir = path.join(
        cliBrain,
        'conv-cli',
        '.system_generated',
        'logs'
      )
      const cliConvDir = path.join(cliRoot, 'conversations')
      mkdirSync(appLogDir, { recursive: true })
      mkdirSync(cliLogDir, { recursive: true })
      mkdirSync(cliConvDir, { recursive: true })

      writeFileSync(path.join(appLogDir, 'transcript.jsonl'), '{}')
      writeFileSync(path.join(cliLogDir, 'transcript.jsonl'), '{}')
      writeFileSync(path.join(cliConvDir, 'conv-cli-db.db'), '')

      process.env.ANTIGRAVITY_BRAIN_ROOT = appBrain
      process.env.ANTIGRAVITY_CLI_ROOT = cliRoot
      process.env.ANTIGRAVITY_CLI_BRAIN_ROOT = cliBrain

      expect(hasAntigravityCliConversation('conv-desktop', cliRoot)).toBe(false)
      expect(hasAntigravityCliConversation('conv-cli', cliRoot)).toBe(true)
      expect(hasAntigravityCliConversation('conv-cli-db', cliRoot)).toBe(true)
      expect(hasAntigravityCliConversation('../bad', cliRoot)).toBe(false)

      expect(findAntigravityTranscriptFile('conv-desktop')).toBe(
        path.join(appLogDir, 'transcript.jsonl')
      )
      expect(findAntigravityTranscriptFile('conv-cli')).toBe(
        path.join(cliLogDir, 'transcript.jsonl')
      )

      const fullPath = path.join(appLogDir, 'transcript_full.jsonl')
      writeFileSync(fullPath, '{}\n')
      expect(
        findAntigravityTranscriptFile('conv-desktop', undefined, {
          preferFull: true,
        })
      ).toBe(fullPath)
      expect(
        findAntigravityTranscriptFile('conv-cli', undefined, {
          preferFull: true,
        })
      ).toBe(path.join(cliLogDir, 'transcript.jsonl'))
    } finally {
      if (origApp === undefined) delete process.env.ANTIGRAVITY_BRAIN_ROOT
      else process.env.ANTIGRAVITY_BRAIN_ROOT = origApp
      if (origCli === undefined) delete process.env.ANTIGRAVITY_CLI_ROOT
      else process.env.ANTIGRAVITY_CLI_ROOT = origCli
      if (origCliBrain === undefined)
        delete process.env.ANTIGRAVITY_CLI_BRAIN_ROOT
      else process.env.ANTIGRAVITY_CLI_BRAIN_ROOT = origCliBrain
      rmSync(temp, { recursive: true, force: true })
    }
  })

  it('keeps the latest turn snapshot when a reused conversation repeats the same title', () => {
    const now = Date.parse('2026-12-29T02:10:00Z')
    const lines = [
      line({
        step_index: 0,
        type: 'USER_INPUT',
        status: 'DONE',
        created_at: '2026-12-09T02:00:00Z',
        content:
          '<USER_REQUEST>\n每天北京时间10:00交付每日早报\n</USER_REQUEST>',
      }),
      line({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-09T02:05:00Z',
        content:
          '本次使用：未使用子 Agent；Skill：main-agent；原因：旧一轮早报',
      }),
      line({
        step_index: 2,
        type: 'USER_INPUT',
        status: 'DONE',
        created_at: '2026-12-29T02:00:00Z',
        content:
          '<USER_REQUEST>\n每天北京时间10:00交付每日早报\n</USER_REQUEST>',
      }),
      line({
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: '2026-12-29T02:06:00Z',
        content: '本次使用：未使用子 Agent；Skill：main-agent；原因：今日早报',
      }),
    ]

    const snapshots = summarizeAntigravityLines(
      lines,
      'conv-reused',
      now,
      TEAM_AGENTS
    )
    expect(snapshots).toHaveLength(1)
    expect(snapshots[0]).toMatchObject({
      sessionId: 'conv-reused:2',
      platform: 'antigravity',
      status: 'COMPLETED',
    })
    expect(snapshots[0].startedAt.toISOString()).toBe(
      '2026-12-09T02:00:00.000Z'
    )
    expect(snapshots[0].updatedAt.toISOString()).toBe(
      '2026-12-29T02:06:00.000Z'
    )
  })

  it('treats an unfinished AGY turn as failed once the local summaries DB is idle', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'agy-idle-'))
    const dbPath = path.join(root, 'conversation_summaries.db')
    const originalRoot = process.env.ANTIGRAVITY_BRAIN_ROOT
    const originalDb = process.env.ANTIGRAVITY_SUMMARIES_DB
    try {
      const logDir = path.join(root, 'conv-idle', '.system_generated', 'logs')
      mkdirSync(logDir, { recursive: true })
      writeFileSync(
        path.join(logDir, 'transcript.jsonl'),
        [
          line({
            type: 'USER_INPUT',
            created_at: '2026-12-31T10:16:24Z',
            content: '<USER_REQUEST>\n分析流量日志\n</USER_REQUEST>',
          }),
          line({
            type: 'PLANNER_RESPONSE',
            status: 'DONE',
            created_at: '2026-12-31T10:16:25Z',
            content: '本次使用：未使用子 Agent',
            tool_calls: [{ name: 'run_command', args: {} }],
          }),
          line({
            type: 'USER_INPUT',
            created_at: '2026-12-31T10:17:40Z',
            content: '<USER_REQUEST>\n分析流量日志\n</USER_REQUEST>',
          }),
        ].join('\n')
      )
      const db = new Database(dbPath)
      db.exec(
        'CREATE TABLE conversation_summaries (conversation_id TEXT, status TEXT, non_top_level INTEGER)'
      )
      db.prepare(
        'INSERT INTO conversation_summaries (conversation_id, status, non_top_level) VALUES (?, ?, 0)'
      ).run('conv-idle', 'CASCADE_RUN_STATUS_IDLE')
      db.close()

      process.env.ANTIGRAVITY_BRAIN_ROOT = root
      process.env.ANTIGRAVITY_SUMMARIES_DB = dbPath
      const loaded = await loadAntigravitySessions(
        root,
        Date.parse('2026-12-31T10:25:00Z')
      )
      expect(loaded).toHaveLength(1)
      expect(loaded[0].status).toBe('FAILED')
    } finally {
      if (originalRoot === undefined) delete process.env.ANTIGRAVITY_BRAIN_ROOT
      else process.env.ANTIGRAVITY_BRAIN_ROOT = originalRoot
      if (originalDb === undefined) delete process.env.ANTIGRAVITY_SUMMARIES_DB
      else process.env.ANTIGRAVITY_SUMMARIES_DB = originalDb
      rmSync(root, { recursive: true, force: true })
    }
  })
})
