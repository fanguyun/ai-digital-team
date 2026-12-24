import { render, screen, within } from '@testing-library/react'

import AgentCurrentTasks, {
  formatAgentPlatformTag,
  groupActiveTasksByAgent,
} from './AgentCurrentTasks'

const formatStage = (stage) =>
  ({
    INTAKE: '需求接收',
    PLANNING: '方案规划',
    EXECUTION: '执行实现',
    VERIFICATION: '验证检查',
    DELIVERY: '交付汇报',
  })[stage] || stage

describe('formatAgentPlatformTag', () => {
  it('归一化 codex / dsh / agy 并兜底未知平台与空值', () => {
    expect(formatAgentPlatformTag('codex')).toBe('codex')
    expect(formatAgentPlatformTag('Codex')).toBe('codex')
    expect(formatAgentPlatformTag('deepseek-harness')).toBe('dsh')
    expect(formatAgentPlatformTag('DSH')).toBe('dsh')
    expect(formatAgentPlatformTag('antigravity')).toBe('agy')
    expect(formatAgentPlatformTag('agy')).toBe('agy')
    expect(formatAgentPlatformTag('custom-cli')).toBe('custom-cli')
    expect(formatAgentPlatformTag('')).toBe('')
    expect(formatAgentPlatformTag(null)).toBe('')
  })
})

describe('groupActiveTasksByAgent', () => {
  it('保留同一角色在多个 agent 工具下的全部活跃任务并按优先级与更新时间排序', () => {
    const grouped = groupActiveTasksByAgent([
      {
        node: {
          id: 't-queued',
          title: '排队任务',
          primaryAgent: 'main-agent',
          platform: 'deepseek-harness',
          status: 'QUEUED',
          currentStage: 'INTAKE',
          updatedAt: '2026-12-24T04:10:00Z',
        },
      },
      {
        node: {
          id: 't-running-old',
          title: '较早运行任务',
          primaryAgent: 'main-agent',
          platform: 'codex',
          status: 'RUNNING',
          currentStage: 'EXECUTION',
          updatedAt: '2026-12-24T04:01:00Z',
        },
      },
      {
        node: {
          id: 't-running-new',
          title: '较新运行任务',
          primaryAgent: 'main-agent',
          platform: 'antigravity',
          status: 'RUNNING',
          currentStage: 'EXECUTION',
          updatedAt: '2026-12-24T04:05:00Z',
        },
      },
      {
        node: {
          id: 't-waiting',
          title: '待确认任务',
          primaryAgent: 'main-agent',
          platform: 'codex',
          status: 'WAITING_CONFIRMATION',
          currentStage: 'VERIFICATION',
          updatedAt: '2026-12-24T04:00:00Z',
        },
      },
      {
        node: {
          id: 't-other',
          title: '其他角色任务',
          primaryAgent: 'software-engineer-agent',
          platform: 'codex',
          status: 'RUNNING',
          currentStage: 'EXECUTION',
          updatedAt: '2026-12-24T04:02:00Z',
        },
      },
      { node: null },
      { node: { id: 't-missing-agent', title: '无角色' } },
    ])

    expect(grouped.get('main-agent').map((task) => task.id)).toEqual([
      't-waiting',
      't-running-new',
      't-running-old',
      't-queued',
    ])
    expect(
      grouped.get('software-engineer-agent').map((task) => task.id)
    ).toEqual(['t-other'])
  })
})

describe('AgentCurrentTasks', () => {
  it('空列表不渲染', () => {
    const { container } = render(
      <AgentCurrentTasks tasks={[]} formatStage={formatStage} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('单条任务时不显示数量计数，仍显示标题、阶段和平台短标', () => {
    render(
      <AgentCurrentTasks
        tasks={[
          {
            id: 't-1',
            title: '下一步计划那',
            platform: 'antigravity',
            status: 'RUNNING',
            currentStage: 'EXECUTION',
          },
        ]}
        formatStage={formatStage}
      />
    )

    expect(screen.getByText('当前任务')).toBeInTheDocument()
    expect(screen.queryByText('1 项')).not.toBeInTheDocument()
    expect(screen.getByText('下一步计划那')).toBeInTheDocument()
    expect(screen.getByText('执行实现')).toBeInTheDocument()
    expect(screen.getByText('agy')).toBeInTheDocument()
  })

  it('多条并发任务时显示数量并逐条标注 codex / dsh / agy 与状态', () => {
    render(
      <AgentCurrentTasks
        tasks={[
          {
            id: 't-1',
            title: '等待审批的方案',
            platform: 'codex',
            status: 'WAITING_CONFIRMATION',
            currentStage: 'VERIFICATION',
          },
          {
            id: 't-2',
            title: '下一步计划那',
            platform: 'antigravity',
            status: 'RUNNING',
            currentStage: 'EXECUTION',
          },
          {
            id: 't-3',
            title: '整理会议纪要',
            platform: 'deepseek-harness',
            status: 'QUEUED',
            currentStage: 'INTAKE',
          },
        ]}
        formatStage={formatStage}
      />
    )

    expect(screen.getByText('3 项')).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)

    expect(within(items[0]).getByText('等待审批的方案')).toBeInTheDocument()
    expect(within(items[0]).getByText('待确认')).toBeInTheDocument()
    expect(within(items[0]).getByText('codex')).toHaveClass('is-codex')

    expect(within(items[1]).getByText('下一步计划那')).toBeInTheDocument()
    expect(within(items[1]).getByText('agy')).toHaveClass('is-agy')

    expect(within(items[2]).getByText('整理会议纪要')).toBeInTheDocument()
    expect(within(items[2]).getByText('排队中')).toBeInTheDocument()
    expect(within(items[2]).getByText('dsh')).toHaveClass('is-dsh')
  })
})
