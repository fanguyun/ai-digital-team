import {
  groupTaskRuns,
  groupTaskRunsByThread,
  normalizedActivityTitle,
} from './activityGroups'

const task = (
  id: string,
  title: string,
  status: string,
  updatedAt: string,
  externalReference: string
) => ({
  id,
  title,
  platform: 'codex',
  externalReference,
  primaryAgent: 'main-agent',
  summary: 'Codex · ai-digital-team',
  status,
  updatedAt,
})

describe('activity groups', () => {
  it('groups normalized duplicate titles from the same imported session', () => {
    const groups = groupTaskRuns([
      task(
        '1',
        '修复运行记录',
        'COMPLETED',
        '2026-10-15T01:00:00Z',
        'codex-task:session:1'
      ),
      task(
        '2',
        '修复运行记录。',
        'COMPLETED',
        '2026-10-15T02:00:00Z',
        'codex-task:session:2'
      ),
    ])

    expect(groups).toHaveLength(1)
    expect(groups[0].items.map((item) => item.id)).toEqual(['2', '1'])
    expect(normalizedActivityTitle(' 修复运行记录。')).toBe('修复运行记录')
  })

  it('keeps the same title separate across sources and prioritizes active work', () => {
    const groups = groupTaskRuns([
      task(
        'completed',
        '同一任务',
        'COMPLETED',
        '2026-10-15T03:00:00Z',
        'codex-task:a:1'
      ),
      task(
        'running',
        '同一任务',
        'RUNNING',
        '2026-10-15T01:00:00Z',
        'codex-task:a:2'
      ),
      task(
        'other',
        '同一任务',
        'COMPLETED',
        '2026-10-15T04:00:00Z',
        'codex-task:b:1'
      ),
    ])

    expect(groups).toHaveLength(2)
    expect(groups.find((group) => group.items.length === 2)?.task.id).toBe(
      'running'
    )
  })

  it('preserves the server order instead of re-sorting groups by updatedAt', () => {
    const groups = groupTaskRuns([
      task(
        'newest-start',
        '最新开始的任务',
        'COMPLETED',
        '2026-10-15T01:00:00Z',
        'codex-task:a:1'
      ),
      task(
        'older-start',
        '较早开始的任务',
        'COMPLETED',
        '2026-10-15T09:00:00Z',
        'codex-task:b:1'
      ),
    ])

    expect(groups.map((group) => group.task.id)).toEqual([
      'newest-start',
      'older-start',
    ])
  })

  it('groups duplicate titles from the same Antigravity session', () => {
    const groups = groupTaskRuns([
      {
        ...task(
          'agy-1',
          '检查运行记录',
          'COMPLETED',
          '2026-12-04T01:00:00Z',
          'agy-task:conv-1:1'
        ),
        platform: 'antigravity',
        summary: 'Antigravity · ai-digital-team',
      },
      {
        ...task(
          'agy-2',
          '检查运行记录！',
          'COMPLETED',
          '2026-12-04T02:00:00Z',
          'agy-task:conv-1:2'
        ),
        platform: 'antigravity',
        summary: 'Antigravity · ai-digital-team',
      },
    ])

    expect(groups).toHaveLength(1)
    expect(groups[0].items.map((item) => item.id)).toEqual(['agy-2', 'agy-1'])
  })

  it('groups multi-turn runs by session thread and sums tokens', () => {
    const groups = groupTaskRunsByThread([
      {
        ...task(
          'r1',
          '首轮',
          'COMPLETED',
          '2026-12-25T01:00:00Z',
          'dsh-task:sess-abc:1'
        ),
        platform: 'deepseek-harness',
        startedAt: '2026-12-25T01:00:00Z',
        inputTokens: 100,
        outputTokens: 50,
      },
      {
        ...task(
          'r2',
          '追问',
          'RUNNING',
          '2026-12-25T01:05:00Z',
          'dsh-task:sess-abc:2'
        ),
        platform: 'deepseek-harness',
        startedAt: '2026-12-25T01:05:00Z',
        inputTokens: 200,
        outputTokens: 80,
      },
      {
        ...task(
          'r3',
          '独立任务',
          'COMPLETED',
          '2026-12-25T02:00:00Z',
          'codex-task:sess-xyz:1'
        ),
        taskId: 't-1',
        startedAt: '2026-12-25T02:00:00Z',
      },
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0].turnCount).toBe(2)
    expect(groups[0].latestTask.id).toBe('r2')
    expect(groups[0].totalTokens).toBe(430)
    expect(groups[0].items.map((item) => item.id)).toEqual(['r1', 'r2'])
    expect(groups[1].key).toBe('task:t-1')
  })
})
