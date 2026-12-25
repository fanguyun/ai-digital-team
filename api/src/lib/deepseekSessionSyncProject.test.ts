jest.mock('src/lib/db', () => ({
  db: {},
  acquireMutationLock: jest.fn(),
  lockTaskRuns: jest.fn(),
}))

import { summarizeAntigravityLines } from './antigravitySessions'
import { summarizeCodexLines } from './codexSessions'
import { summarizeDeepSeekLines } from './deepseekSessions'
import { resolveWorkspaceProjectForSnapshot } from './deepseekSessionSync'

const projects = [
  {
    key: 'digital-team',
    name: '个人数字团队',
    repoPath: '/Users/fan/ai-digital-team',
    isBuiltin: true,
  },
  {
    key: 'gm-console',
    name: 'GM 后台',
    repoPath: '/Users/fan/game-master-console',
  },
  {
    key: 'gm-sub',
    name: 'GM 子模块',
    repoPath: '/Users/fan/game-master-console/packages/recharge',
  },
  {
    key: 'dup-a',
    name: '同名 A',
    repoPath: '/Users/fan/work-a/app',
  },
  {
    key: 'dup-b',
    name: '同名 B',
    repoPath: '/Users/fan/work-b/app',
  },
]

describe('resolveWorkspaceProjectForSnapshot', () => {
  it('prefers the longest matching rootPath prefix', () => {
    expect(
      resolveWorkspaceProjectForSnapshot(
        {
          cwdPath: '/Users/fan/game-master-console/packages/recharge/src',
          cwdName: 'src',
        },
        projects
      )
    ).toEqual({ projectKey: 'gm-sub', projectName: 'GM 子模块' })
  })

  it('matches .pdt-worktrees paths by project key', () => {
    expect(
      resolveWorkspaceProjectForSnapshot(
        {
          cwdPath: '/Users/fan/.pdt-worktrees/gm-console/task-1234',
          cwdName: 'task-1234',
        },
        projects
      )
    ).toEqual({ projectKey: 'gm-console', projectName: 'GM 后台' })
  })

  it('falls back to unique basename and avoids ambiguous duplicate names', () => {
    expect(
      resolveWorkspaceProjectForSnapshot(
        { cwdName: 'game-master-console' },
        projects
      )
    ).toEqual({ projectKey: 'gm-console', projectName: 'GM 后台' })

    expect(
      resolveWorkspaceProjectForSnapshot({ cwdName: 'app' }, projects)
    ).toBeNull()
  })

  it('emits cwdPath from codex, deepseek, and antigravity session summaries', () => {
    const teamAgents = [{ slug: 'main-agent', name: '数字总经理' }]
    const codex = summarizeCodexLines(
      [
        JSON.stringify({
          timestamp: '2026-12-24T01:00:00Z',
          type: 'session_meta',
          payload: { cwd: '/Users/fan/ai-digital-team' },
        }),
        JSON.stringify({
          timestamp: '2026-12-24T01:00:01Z',
          type: 'response_item',
          payload: {
            type: 'message',
            role: 'user',
            content: [{ type: 'input_text', text: '测试路径提取' }],
          },
        }),
      ],
      '11111111-1111-4111-8111-111111111111',
      Date.parse('2026-12-24T02:00:00Z'),
      undefined,
      teamAgents
    )
    expect(codex[0]?.cwdPath).toBe('/Users/fan/ai-digital-team')

    const dsh = summarizeDeepSeekLines(
      [
        JSON.stringify({
          type: 'session',
          cwd: '/Users/fan/ai-digital-team',
        }),
        JSON.stringify({
          type: 'user/message',
          time: Date.parse('2026-12-24T01:00:00Z'),
          data: { content: [{ type: 'text', text: '检查 DSH cwdPath' }] },
        }),
      ],
      '22222222-2222-4222-8222-222222222222',
      Date.parse('2026-12-24T02:00:00Z'),
      new Set(['main-agent'])
    )
    expect(dsh[0]?.cwdPath).toBe('/Users/fan/ai-digital-team')

    const agy = summarizeAntigravityLines(
      [
        JSON.stringify({
          type: 'USER_INPUT',
          created_at: '2026-12-24T01:00:00Z',
          content: '<USER_REQUEST>检查 AGY 路径</USER_REQUEST>',
        }),
        JSON.stringify({
          type: 'PLANNER_RESPONSE',
          created_at: '2026-12-24T01:00:05Z',
          status: 'DONE',
          tool_calls: [
            {
              name: 'read_file',
              args: { Path: '"/Users/fan/ai-digital-team/README.md"' },
            },
          ],
          content: 'done',
        }),
      ],
      '33333333-3333-4333-8333-333333333333',
      Date.parse('2026-12-24T02:00:00Z'),
      teamAgents
    )
    expect(agy[0]?.cwdPath).toBe('/Users/fan/ai-digital-team')
  })
})
