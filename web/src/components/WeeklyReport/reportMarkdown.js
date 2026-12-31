import { formatTokenValue } from 'src/components/TaskDetail/taskDetailData'

const sanitizeLine = (text) =>
  String(text || '')
    .replace(/\s+/g, ' ')
    .trim()

const formatTaskSection = (title, items, agentNames, emptyText) => {
  const lines = [`## ${title}（${items.length}）`, '']
  if (!items.length) {
    lines.push(emptyText, '')
    return lines
  }
  for (const item of items) {
    const agent = agentNames[item.primaryAgent] || item.primaryAgent || '未指定'
    const summary = sanitizeLine(item.summary)
    lines.push(
      `- **${sanitizeLine(item.title) || '未命名任务'}** · ${agent}${summary ? ` — ${summary}` : ''}`
    )
  }
  lines.push('')
  return lines
}

export const buildWeeklyReportMarkdown = ({
  report,
  periodLabel = '本周',
  rangeLabel = '',
  scopeLabel = '本周',
  summaryLabel = '周度',
  agentNames = {},
  formatToolLabel = (key) => key,
}) => {
  if (!report) return ''
  const lines = [
    `# ${periodLabel}团队与价值总结${rangeLabel ? `（${rangeLabel}）` : ''}`,
    '',
    `> ${summaryLabel}价值摘要：${sanitizeLine(report.headline) || '暂无摘要'}`,
    '',
    '## 核心指标',
    '',
    '| 指标 | 数值 |',
    '| :--- | ---: |',
    `| 任务总数 | ${report.totalTasks ?? 0} |`,
    `| 已完成 | ${report.completedTasks ?? 0} |`,
    `| 失败 | ${report.failedTasks ?? 0} |`,
    `| 待处理 | ${report.pendingTasks ?? 0} |`,
    `| Token 消耗 | ${formatTokenValue(report.totalTokens, report.totalTokenCoverage)} |`,
    '',
  ]

  if (report.delivery?.coveredRuns) {
    const net = (report.delivery.added || 0) - (report.delivery.removed || 0)
    lines.push(
      '## 代码交付',
      '',
      `- 变更文件：**${report.delivery.files || 0}**`,
      `- 新增 / 删除：**+${report.delivery.added || 0}** / **-${report.delivery.removed || 0}**（净变化 ${net >= 0 ? '+' : ''}${net}）`,
      ''
    )
  }

  const platforms = report.byPlatform || []
  if (platforms.length > 0) {
    lines.push(
      '## 本地引擎效能',
      '',
      '| 引擎 | 线程数 | Token |',
      '| :--- | ---: | ---: |'
    )
    for (const row of platforms) {
      lines.push(
        `| ${formatToolLabel(row.key)} | ${row.threadCount ?? 0} | ${Math.round(row.totalTokens || 0).toLocaleString('zh-CN')} |`
      )
    }
    lines.push('')
  }

  lines.push(
    ...formatTaskSection(
      `${scopeLabel}完成`,
      report.completed || [],
      agentNames,
      `${scopeLabel}暂无已完成任务。`
    ),
    ...formatTaskSection(
      '失败与原因',
      report.failures || [],
      agentNames,
      `${scopeLabel}没有失败任务。`
    ),
    ...formatTaskSection(
      '待处理事项',
      report.pending || [],
      agentNames,
      '当前没有待处理任务。'
    )
  )

  return lines.join('\n').trim() + '\n'
}
