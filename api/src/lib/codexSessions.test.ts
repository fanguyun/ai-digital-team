import { parentSessionId, summarizeCodexLines } from './codexSessions'

const teamAgents = [
  { slug: 'main-agent', name: '数字总经理', en: 'Main Agent' },
  {
    slug: 'software-engineer-agent',
    name: '软件工程师',
    en: 'Software Engineer Agent',
  },
]
const sessionId = '11111111-1111-4111-8111-111111111111'
const teamCwd = '/workspace/ai-digital-team'

const meta = (cwd: string) =>
  JSON.stringify({
    timestamp: '2026-10-15T01:00:00.000Z',
    type: 'session_meta',
    payload: { cwd, session_id: sessionId },
  })

const task = (iso: string) =>
  JSON.stringify({
    timestamp: iso,
    type: 'event_msg',
    payload: { type: 'task_started' },
  })

const request = (text: string, iso: string) =>
  JSON.stringify({
    timestamp: iso,
    type: 'response_item',
    payload: {
      type: 'message',
      role: 'user',
      content: [{ type: 'input_text', text: `前文\nMy request:\n${text}` }],
    },
  })

const taskComplete = (iso: string) =>
  JSON.stringify({
    timestamp: iso,
    type: 'event_msg',
    payload: { type: 'task_complete', turn_id: 'turn-1' },
  })

describe('Codex task summary', () => {
  it('marks a task complete as soon as the session says so', () => {
    // 刚结束 30 秒：仅靠时间窗会被判成"仍在运行"，有 task_complete 就是已完成
    const now = Date.parse('2026-11-18T10:18:00.000Z')
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        task('2026-11-18T10:13:44.000Z'),
        request('修一下运行状态', '2026-11-18T10:13:45.000Z'),
        taskComplete('2026-11-18T10:17:47.000Z'),
      ],
      sessionId,
      now,
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
    expect(tasks[0].status).toBe('COMPLETED')
    expect(tasks[0].stage).toBe('DELIVERY')
  })

  it('splits a digital team thread into individual requests', () => {
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        task('2026-10-15T01:01:00.000Z'),
        request('增加上边距', '2026-10-15T01:01:01.000Z'),
        task('2026-10-15T01:20:00.000Z'),
        request('登录按钮改名', '2026-10-15T01:20:01.000Z'),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      '整段线程名',
      teamAgents
    )

    expect(tasks.map((item) => item.title)).toEqual([
      '增加上边距',
      '登录按钮改名',
    ])
    expect(tasks[0].sessionId).toBe(`${sessionId}:1`)
    expect(JSON.stringify(tasks)).not.toContain('整段线程名')
  })

  it('ignores another project unless that task opens a team role', () => {
    const tasks = summarizeCodexLines(
      [
        meta('/workspace/sample-app'),
        task('2026-10-15T01:01:00.000Z'),
        request('改首页', '2026-10-15T01:01:01.000Z'),
        task('2026-10-15T01:05:00.000Z'),
        request('交给数字团队', '2026-10-15T01:05:01.000Z'),
        JSON.stringify({
          timestamp: '2026-10-15T01:05:02.000Z',
          type: 'response_item',
          payload: {
            type: 'function_call',
            name: 'exec_command',
            arguments: '{"name":"main-agent"}',
          },
        }),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks.map((item) => item.title)).toEqual(['交给数字团队'])
    expect(tasks[0].primaryAgent).toBe('main-agent')
  })

  it('keeps one row when later turns repeat the same request', () => {
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        task('2026-10-15T01:01:00.000Z'),
        request('报错，当前不能安装到deepseek吗', '2026-10-15T01:01:01.000Z'),
        task('2026-10-15T01:02:00.000Z'),
        request('报错，当前不能安装到deepseek吗', '2026-10-15T01:02:01.000Z'),
        task('2026-10-15T01:03:00.000Z'),
        request('报错，当前不能安装到deepseek吗', '2026-10-15T01:03:01.000Z'),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
  })

  it('does not use the agent rulebook as a task title', () => {
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        task('2026-10-15T01:01:00.000Z'),
        JSON.stringify({
          timestamp: '2026-10-15T01:01:01.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: '本文件是 Codex 在当前目录中的工作准则，作用是统一行为。',
              },
            ],
          },
        }),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toEqual([])
  })

  it('uses the first request block instead of a later context-summary marker', () => {
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        request(
          [
            '修复标题解析',
            '',
            'Another language model started to solve this problem.',
            'My request:',
            '` 后的内容；同一会话里相同标题只留一条。规则文档开头也丢弃。',
          ].join('\n'),
          '2026-10-15T01:01:01.000Z'
        ),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks.map((item) => item.title)).toEqual(['修复标题解析'])
  })

  it('normalizes punctuation before deduplicating titles in one session', () => {
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        request('处理重复记录', '2026-10-15T01:01:01.000Z'),
        request('处理重复记录。', '2026-10-15T01:02:01.000Z'),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
  })

  it('reads the thread id from segmented Codex rollout filenames', () => {
    expect(
      parentSessionId(
        '/sessions/rollout-2026-10-16T15-53-05-11111111-1111-4111-8111-111111111111_22222222-2222-4222-8222-222222222222.jsonl'
      )
    ).toBe(sessionId)
  })

  it('records a plain request and resolves the routed team agent', () => {
    const tasks = summarizeCodexLines(
      [
        meta('/workspace/another-project'),
        request('普通项目中的团队任务', '2026-10-15T01:01:01.000Z').replace(
          '前文\\nMy request:\\n',
          ''
        ),
        JSON.stringify({
          timestamp: '2026-10-15T01:01:02.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'assistant',
            content: [
              {
                type: 'output_text',
                text: '本次使用：软件工程师（Software Engineer Agent）；Skill：main-agent、base-guidelines；原因：工程实现',
              },
            ],
          },
        }),
      ],
      sessionId,
      Date.parse('2026-10-15T03:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
    expect(tasks[0]).toMatchObject({
      title: '普通项目中的团队任务',
      primaryAgent: 'software-engineer-agent',
    })
  })

  it('keeps non-team project runs when the reply includes a team route header with no subagent', () => {
    const tasks = summarizeCodexLines(
      [
        meta('/workspace/sample-blog'),
        JSON.stringify({
          timestamp: '2026-12-24T04:01:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: '确认发布' }],
          },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T04:01:10.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'assistant',
            content: [
              {
                type: 'output_text',
                text: '本次使用：未使用子 Agent；Skill：main-agent；原因：直接发布核对',
              },
            ],
          },
        }),
      ],
      sessionId,
      Date.parse('2026-12-24T06:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
    expect(tasks[0]).toMatchObject({
      title: '确认发布',
      primaryAgent: 'main-agent',
      cwdName: 'sample-blog',
    })
  })

  it('extracts titles from markdown ## My request headings in file-attached messages', () => {
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        JSON.stringify({
          timestamp: '2026-12-24T05:01:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: '\n# Files mentioned by the user:\n\n## shot.png: /tmp/shot.png\n\n## My request:\n整体小程序页面优化',
              },
            ],
          },
        }),
      ],
      sessionId,
      Date.parse('2026-12-24T06:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks.map((item) => item.title)).toEqual(['整体小程序页面优化'])
  })

  it('truncates long real user messages to 80 chars and skips Codex system/history prompts', () => {
    const longPrompt = '需要排查登录态超时问题并补充完整的错误提示文案'.repeat(
      5
    )
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        JSON.stringify({
          timestamp: '2026-12-24T05:00:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: '# AGENTS.md instructions\n\n<INSTRUCTIONS>\n规则正文',
              },
            ],
          },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T05:00:05.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: 'The following is the Codex agent history whose request action you are assessing.',
              },
            ],
          },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T05:00:10.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: longPrompt }],
          },
        }),
      ],
      sessionId,
      Date.parse('2026-12-24T06:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
    expect(tasks[0].title).toBe(longPrompt.slice(0, 80))
  })

  it('detects team agents inside custom_tool_call payload.input', () => {
    const tasks = summarizeCodexLines(
      [
        meta('/workspace/sample-console'),
        JSON.stringify({
          timestamp: '2026-12-24T05:01:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: '排查接口超时' }],
          },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T05:01:05.000Z',
          type: 'response_item',
          payload: {
            type: 'custom_tool_call',
            name: 'exec',
            input: 'cat agents/software-engineer-agent/AGENTS.md',
          },
        }),
      ],
      sessionId,
      Date.parse('2026-12-24T06:00:00.000Z'),
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(1)
    expect(tasks[0].primaryAgent).toBe('software-engineer-agent')
  })

  it('marks the previous task completed when a new user request starts without task_complete', () => {
    const now = Date.parse('2026-12-24T05:05:00.000Z')
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        JSON.stringify({
          timestamp: '2026-12-24T05:01:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: '第一个任务' }],
          },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T05:02:00.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: '第二个任务' }],
          },
        }),
      ],
      sessionId,
      now,
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(2)
    expect(tasks[0].status).toBe('COMPLETED')
    expect(tasks[0].stage).toBe('DELIVERY')
    expect(tasks[1].status).toBe('RUNNING')
  })

  it('creates a RUNNING task for PLEASE IMPLEMENT THIS PLAN after task_complete', () => {
    const now = Date.parse('2026-12-24T08:12:00.000Z')
    const tasks = summarizeCodexLines(
      [
        meta(teamCwd),
        task('2026-12-24T08:00:00.000Z'),
        JSON.stringify({
          timestamp: '2026-12-24T08:00:01.000Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: '输出优惠券接入方案' }],
          },
        }),
        taskComplete('2026-12-24T08:08:23.000Z'),
        task('2026-12-24T08:08:57.000Z'),
        JSON.stringify({
          timestamp: '2026-12-24T08:08:57.500Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: 'PLEASE IMPLEMENT THIS PLAN:\n# 充值中心优惠券管理接入方案\n\n## 一、概述',
              },
            ],
          },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T08:11:00.000Z',
          type: 'response_item',
          payload: { type: 'custom_tool_call', name: 'exec', input: 'ls' },
        }),
      ],
      sessionId,
      now,
      undefined,
      teamAgents
    )

    expect(tasks).toHaveLength(2)
    expect(tasks[0]).toMatchObject({
      title: '输出优惠券接入方案',
      status: 'COMPLETED',
    })
    expect(tasks[1]).toMatchObject({
      title: '实施计划：充值中心优惠券管理接入方案',
      status: 'RUNNING',
      stage: 'EXECUTION',
    })
  })

  it('reopens the current task as RUNNING when a resumed turn reuses a duplicate title', () => {
    const now = Date.parse('2026-12-24T08:15:00.000Z')
    const baseLines = [
      meta(teamCwd),
      task('2026-12-24T08:00:00.000Z'),
      JSON.stringify({
        timestamp: '2026-12-24T08:00:01.000Z',
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: '继续修复问题' }],
        },
      }),
      taskComplete('2026-12-24T08:05:00.000Z'),
      task('2026-12-24T08:10:00.000Z'),
      JSON.stringify({
        timestamp: '2026-12-24T08:10:01.000Z',
        type: 'response_item',
        payload: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: '继续修复问题' }],
        },
      }),
      JSON.stringify({
        timestamp: '2026-12-24T08:14:00.000Z',
        type: 'response_item',
        payload: { type: 'custom_tool_call', name: 'exec', input: 'yarn test' },
      }),
    ]

    const runningTasks = summarizeCodexLines(
      baseLines,
      sessionId,
      now,
      undefined,
      teamAgents
    )
    expect(runningTasks).toHaveLength(1)
    expect(runningTasks[0].status).toBe('RUNNING')

    const completedTasks = summarizeCodexLines(
      [...baseLines, taskComplete('2026-12-24T08:14:30.000Z')],
      sessionId,
      now,
      undefined,
      teamAgents
    )
    expect(completedTasks).toHaveLength(1)
    expect(completedTasks[0].status).toBe('COMPLETED')
  })
})
