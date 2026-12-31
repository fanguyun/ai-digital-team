import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { zstdCompressSync } from 'node:zlib'

import {
  describeToolCall,
  isInjectedUserMessage,
  parseAntigravityTrace,
  parseCodexTrace,
  parseDshTrace,
  parseSessionReference,
  stripSystemReminders,
} from './sessionTrace'
import { readZstdLines } from './zstdLines'

const record = (value: Record<string, unknown>) => `${JSON.stringify(value)}\n`

const userMessage = (text: string, turn = 1, time = 1) =>
  record({
    type: 'user/message',
    time,
    data: { turn, content: [{ type: 'text', text }] },
  })

const assistantMessage = (
  blocks: Array<{ type: string; text: string }>,
  turn = 1,
  time = 2
) =>
  record({
    type: 'assistant/message',
    time,
    data: { turn, step: 1, message: { role: 'assistant', content: blocks } },
  })

describe('session reference parsing', () => {
  it('parses team task runs', () => {
    expect(parseSessionReference('task:run-1:session-abc')).toEqual({
      sessionId: 'session-abc',
      turn: undefined,
    })
  })

  it('parses synced harness runs with a turn suffix', () => {
    expect(
      parseSessionReference('dsh-task:c32bf4fe-152d-4877-be44-662415559e9f:2')
    ).toEqual({
      sessionId: 'c32bf4fe-152d-4877-be44-662415559e9f',
      turn: 2,
      platform: 'dsh',
    })
  })

  it('parses synced codex runs', () => {
    expect(parseSessionReference('codex-task:abc:task-key-1')).toEqual({
      sessionId: 'abc',
      turn: undefined,
      platform: 'codex',
    })
  })

  it('parses synced antigravity runs with a turn suffix', () => {
    expect(
      parseSessionReference('agy-task:dae713bc-efb3-45f9-ab78-d374b6b58978:3')
    ).toEqual({
      sessionId: 'dae713bc-efb3-45f9-ab78-d374b6b58978',
      turn: 3,
      platform: 'antigravity',
    })
  })

  it('returns an empty session id for unknown references', () => {
    expect(parseSessionReference('task:only-run-id').sessionId).toBe('')
    expect(parseSessionReference(null).sessionId).toBe('')
    expect(parseSessionReference('something:else').sessionId).toBe('')
  })
})

describe('injected user message detection', () => {
  it('skips the AGENTS.md block Codex injects as the first user message', () => {
    expect(
      isInjectedUserMessage(
        'user',
        '# AGENTS.md instructions for /Users/fan/ai-digital-team\n<INSTRUCTIONS>'
      )
    ).toBe(true)
    expect(isInjectedUserMessage('user', '真实需求')).toBe(false)
    expect(isInjectedUserMessage('assistant', '# AGENTS.md instructions')).toBe(
      false
    )
  })

  it('detects system-reminder (closed and truncated) and runner meta user messages', () => {
    expect(
      isInjectedUserMessage(
        'user',
        '<system-reminder>\nInstructions from: ~/.dsh/AGENTS.md\n</system-reminder>'
      )
    ).toBe(true)
    expect(
      isInjectedUserMessage(
        'user',
        '<system-reminder>\nThe following workspace instructions may be relevant...'
      )
    ).toBe(true)
    expect(
      isInjectedUserMessage(
        'user',
        'Time sampled while preparing turn 1, step 1: 2026-12-30'
      )
    ).toBe(true)
    expect(
      isInjectedUserMessage(
        'user',
        '<environment_context>\ncwd\n</environment_context>'
      )
    ).toBe(true)
    expect(
      isInjectedUserMessage(
        'user',
        '<permissions instructions>sandbox</permissions instructions>'
      )
    ).toBe(true)
    expect(
      isInjectedUserMessage(
        'user',
        '帮我排查为什么会出现 <system-reminder> 标签'
      )
    ).toBe(false)
    expect(
      isInjectedUserMessage(
        'user',
        '看一下运行记录\n<system-reminder>\nThe following instructions are relevant\n</system-reminder>'
      )
    ).toBe(false)
    expect(
      isInjectedUserMessage(
        'assistant',
        '<system-reminder>\nInstructions\n</system-reminder>'
      )
    ).toBe(false)
  })
})

describe('system reminder stripping', () => {
  it('removes injected reminder blocks and keeps the real request', () => {
    const raw =
      '看一下运行记录\n<system-reminder>\nThe following instructions are relevant\n</system-reminder>'
    expect(stripSystemReminders(raw)).toBe('看一下运行记录')
  })
})

describe('dsh trace parsing', () => {
  it('keeps user text, drops reasoning blocks and slices by turn', () => {
    const lines = [
      userMessage('第一轮需求', 1, 10),
      assistantMessage([{ type: 'reasoning', text: '内心活动' }], 1, 11),
      assistantMessage([{ type: 'text', text: '第一轮结论' }], 1, 12),
      userMessage('第二轮需求', 2, 20),
      assistantMessage([{ type: 'text', text: '第二轮结论' }], 2, 21),
    ]

    const trace = parseDshTrace(lines, 2)
    expect(trace.messages.map((message) => message.content)).toEqual([
      '第二轮需求',
      '第二轮结论',
    ])
    expect(trace).toMatchObject({ turn: 2, source: 'dsh', truncated: false })
  })

  it('skips runtime meta messages recorded as user turns', () => {
    const lines = [
      userMessage('真实需求', 1, 1),
      userMessage(
        'Time sampled while preparing turn 1, step 1: 2026-11-18',
        1,
        2
      ),
    ]
    expect(parseDshTrace(lines, 1).messages.map((m) => m.content)).toEqual([
      '真实需求',
    ])
  })

  it('pairs tool calls with their results and redacts sensitive ones', () => {
    const lines = [
      record({
        type: 'tool/call',
        time: 30,
        data: {
          turn: 1,
          callId: 'call-1',
          name: 'bash',
          arguments: JSON.stringify({ command: 'ls -la\necho extra' }),
        },
      }),
      record({
        type: 'tool/result',
        time: 31,
        data: {
          turn: 1,
          callId: 'call-1',
          message: { content: [{ type: 'text', text: 'file-a\nfile-b' }] },
        },
      }),
      record({
        type: 'tool/call',
        time: 32,
        data: {
          turn: 1,
          callId: 'call-2',
          name: 'read',
          arguments: JSON.stringify({ path: '.env' }),
        },
      }),
    ]

    const trace = parseDshTrace(lines, 1)
    expect(trace.tools).toHaveLength(2)
    expect(trace.tools[0]).toMatchObject({
      name: 'bash',
      detail: 'ls -la',
      result: 'file-a',
      redacted: false,
    })
    expect(trace.tools[0].resultTruncated).toBe(false)
    expect(trace.tools[1]).toMatchObject({
      name: 'read',
      detail: '已隐藏内容',
      redacted: true,
    })

    // 结果里出现 .env 文件名属于正常输出，不隐藏整段结果
    const listing = parseDshTrace([
      record({
        type: 'tool/call',
        time: 40,
        data: {
          turn: 1,
          callId: 'call-3',
          name: 'bash',
          arguments: JSON.stringify({ command: 'ls -la' }),
        },
      }),
      record({
        type: 'tool/result',
        time: 41,
        data: {
          turn: 1,
          callId: 'call-3',
          message: { content: [{ type: 'text', text: '.env\nAGENTS.md' }] },
        },
      }),
    ])
    expect(listing.tools[0]).toMatchObject({
      result: '.env',
      redacted: false,
    })
  })

  it('flags truncation and keeps latest messages when budget is exceeded', () => {
    const lines = [1, 2, 3, 4, 5].map((index) =>
      userMessage(`第 ${index} 条`, 1, index)
    )
    const trace = parseDshTrace(lines, 1, { messages: 2 })
    expect(trace.messages).toHaveLength(2)
    expect(trace.messages.map((m) => m.content)).toEqual(['第 4 条', '第 5 条'])
    expect(trace.truncated).toBe(true)
  })

  it('describes tool calls without dumping full arguments', () => {
    expect(
      describeToolCall(
        'bash',
        JSON.stringify({ command: 'yarn test', description: 'run' })
      )
    ).toBe('yarn test')
    expect(
      describeToolCall('read', JSON.stringify({ path: 'api/src/lib/db.ts' }))
    ).toBe('api/src/lib/db.ts')
    expect(describeToolCall('grep', 'not-json')).toBe('')
  })
})

describe('codex trace parsing', () => {
  it('parses user/assistant messages and pairs function_call with output while skipping injected AGENTS.md', () => {
    const lines = [
      record({
        type: 'response_item',
        timestamp: '2026-12-25T05:00:00Z',
        payload: {
          type: 'message',
          role: 'user',
          content: [
            { type: 'input_text', text: '# AGENTS.md instructions\n规则' },
          ],
        },
      }),
      record({
        type: 'response_item',
        timestamp: '2026-12-25T05:00:01Z',
        payload: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: '检查测试' }],
        },
      }),
      record({
        type: 'response_item',
        timestamp: '2026-12-25T05:00:02Z',
        payload: {
          type: 'function_call',
          call_id: 'call-1',
          name: 'shell',
          arguments: JSON.stringify({ command: 'git status' }),
        },
      }),
      record({
        type: 'response_item',
        timestamp: '2026-12-25T05:00:03Z',
        payload: {
          type: 'function_call_output',
          call_id: 'call-1',
          output: 'On branch main\nnothing to commit',
        },
      }),
      record({
        type: 'response_item',
        timestamp: '2026-12-25T05:00:04Z',
        payload: {
          type: 'message',
          role: 'assistant',
          content: [{ type: 'output_text', text: '工作区干净。' }],
        },
      }),
    ]

    const trace = parseCodexTrace(lines)
    expect(trace.source).toBe('codex')
    expect(trace.messages.map((m) => m.content)).toEqual([
      '检查测试',
      '工作区干净。',
    ])
    expect(trace.tools).toHaveLength(1)
    expect(trace.tools[0]).toMatchObject({
      name: 'shell',
      detail: 'git status',
      result: 'On branch main',
      redacted: false,
    })
  })

  it('keeps latest messages when codex message budget is exceeded', () => {
    const lines = [1, 2, 3, 4].map((index) =>
      record({
        type: 'response_item',
        timestamp: `2026-12-25T05:00:0${index}Z`,
        payload: {
          type: 'message',
          role: index % 2 === 1 ? 'user' : 'assistant',
          content: [{ type: 'input_text', text: `codex-${index}` }],
        },
      })
    )

    const trace = parseCodexTrace(lines, { messages: 2 })
    expect(trace.truncated).toBe(true)
    expect(trace.messages.map((m) => m.content)).toEqual(['codex-3', 'codex-4'])
  })
})

describe('antigravity trace parsing', () => {
  it('slices by turn, drops thinking, and redacts sensitive tool calls', () => {
    const lines = [
      record({
        step_index: 0,
        type: 'USER_INPUT',
        created_at: '2026-12-04T04:05:00Z',
        content: '<USER_REQUEST>\n第一轮需求\n</USER_REQUEST>',
      }),
      record({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-04T04:05:10Z',
        thinking: '内部思考不应暴露',
        content: '第一轮答复',
      }),
      record({
        step_index: 2,
        type: 'USER_INPUT',
        created_at: '2026-12-04T04:06:00Z',
        content:
          '<USER_REQUEST>\n第二轮需求\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nnow\n</ADDITIONAL_METADATA>',
      }),
      record({
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-04T04:06:05Z',
        thinking: '隐藏思考',
        tool_calls: [
          {
            name: 'read_file',
            args: { Path: '"/Users/fan/ai-digital-team/api/src/lib/db.ts"' },
          },
          {
            name: 'read_file',
            args: { Path: '"/Users/fan/ai-digital-team/.env"' },
          },
        ],
      }),
      record({
        step_index: 4,
        type: 'GENERIC',
        created_at: '2026-12-04T04:06:06Z',
        content:
          'Created At: 2026-12-04\nCompleted At: 2026-12-04\nShowing lines 1-20',
      }),
      record({
        step_index: 5,
        type: 'GENERIC',
        created_at: '2026-12-04T04:06:07Z',
        content: 'SECRET_KEY=12345',
      }),
      record({
        step_index: 6,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-04T04:06:10Z',
        content: '第二轮答复',
      }),
    ]

    const trace = parseAntigravityTrace(lines, 2)
    expect(trace.source).toBe('antigravity')
    expect(trace.turn).toBe(2)
    expect(
      trace.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ['user', '第二轮需求'],
      ['assistant', '第二轮答复'],
    ])
    expect(trace.tools).toHaveLength(2)
    expect(trace.tools[0]).toMatchObject({
      name: 'read_file',
      detail: '/Users/fan/ai-digital-team/api/src/lib/db.ts',
      result: 'Showing lines 1-20',
      redacted: false,
    })
    expect(trace.tools[1]).toMatchObject({
      name: 'read_file',
      detail: '已隐藏内容',
      result: '已隐藏内容',
      redacted: true,
    })
  })

  it('keeps latest messages when antigravity message budget is exceeded', () => {
    const lines = [1, 2, 3, 4].flatMap((index) => [
      record({
        step_index: index * 2 - 1,
        type: 'USER_INPUT',
        created_at: `2026-12-25T05:00:0${index}Z`,
        content: `<USER_REQUEST>\nagy-u-${index}\n</USER_REQUEST>`,
      }),
      record({
        step_index: index * 2,
        type: 'PLANNER_RESPONSE',
        created_at: `2026-12-25T05:00:0${index}Z`,
        content: `agy-a-${index}`,
      }),
    ])

    const trace = parseAntigravityTrace(lines, undefined, { messages: 2 })
    expect(trace.truncated).toBe(true)
    expect(trace.messages.map((m) => m.content)).toEqual(['agy-u-4', 'agy-a-4'])
  })
})

describe('multi-frame zstd reading', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'dsh-session-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('reads every frame of an append-written session log', async () => {
    const file = path.join(dir, 'session.v4.jsonl.zstd')
    const first = `${JSON.stringify({ type: 'session' })}\n${JSON.stringify({ type: 'turn/start', data: { turn: 1 } })}\n`
    const second = `${JSON.stringify({ type: 'user/message', data: { turn: 1 } })}\n`
    writeFileSync(
      file,
      Buffer.concat([
        zstdCompressSync(Buffer.from(first, 'utf8')),
        zstdCompressSync(Buffer.from(second, 'utf8')),
      ])
    )

    const lines: string[] = []
    for await (const line of readZstdLines(file)) lines.push(line)
    expect(lines.map((line) => JSON.parse(line).type)).toEqual([
      'session',
      'turn/start',
      'user/message',
    ])
  })
})
