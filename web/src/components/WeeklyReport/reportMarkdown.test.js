import { buildWeeklyReportMarkdown } from './reportMarkdown'

describe('buildWeeklyReportMarkdown', () => {
  it('formats a full report with metrics, delivery, platforms, and task lists', () => {
    const md = buildWeeklyReportMarkdown({
      periodLabel: '本周',
      rangeLabel: '12/25 - 12/31',
      scopeLabel: '本周',
      summaryLabel: '周度',
      agentNames: { 'software-engineer-agent': '软件工程师' },
      formatToolLabel: (key) => (key === 'codex' ? 'Codex' : key),
      report: {
        headline: '交付稳定推进',
        totalTasks: 5,
        completedTasks: 3,
        failedTasks: 1,
        pendingTasks: 1,
        totalTokens: 12000,
        totalTokenCoverage: 'FULL',
        delivery: { coveredRuns: 2, files: 8, added: 120, removed: 30 },
        byPlatform: [{ key: 'codex', threadCount: 4, totalTokens: 9000 }],
        completed: [
          {
            title: '完成图标升级',
            primaryAgent: 'software-engineer-agent',
            summary: '统一 27 个岗位图标',
          },
        ],
        failures: [
          {
            title: 'DSH 同步失败',
            primaryAgent: 'automation-tools-agent',
            summary: 'HTTP 401 额度耗尽',
          },
        ],
        pending: [],
      },
    })

    expect(md).toContain('# 本周团队与价值总结（12/25 - 12/31）')
    expect(md).toContain('> 周度价值摘要：交付稳定推进')
    expect(md).toContain('| 任务总数 | 5 |')
    expect(md).toContain('净变化 +90')
    expect(md).toContain('| Codex | 4 | 9,000 |')
    expect(md).toContain('**完成图标升级** · 软件工程师 — 统一 27 个岗位图标')
    expect(md).toContain(
      '**DSH 同步失败** · automation-tools-agent — HTTP 401 额度耗尽'
    )
    expect(md).toContain('当前没有待处理任务。')
  })

  it('returns empty string when report is missing', () => {
    expect(buildWeeklyReportMarkdown({ report: null })).toBe('')
  })
})
