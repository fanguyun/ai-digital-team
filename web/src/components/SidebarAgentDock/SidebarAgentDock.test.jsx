import { fireEvent, render, screen } from '@testing-library/react'
import { ConfigProvider } from 'antd'

import { ThemeProvider } from 'src/theme'

import SidebarAgentDock from './SidebarAgentDock'

const renderDock = (props = {}) =>
  render(
    <ThemeProvider>
      <ConfigProvider>
        <SidebarAgentDock {...props} />
      </ConfigProvider>
    </ThemeProvider>
  )

describe('SidebarAgentDock', () => {
  it('renders all 3 local agents in idle state and navigates to runs on click', () => {
    const onOpenRuns = jest.fn()
    renderDock({ runs: [], onOpenRuns })

    expect(screen.getByText('本地 Agent')).toBeInTheDocument()
    expect(screen.getAllByText('空闲')).toHaveLength(4)

    fireEvent.click(screen.getByRole('button', { name: 'Codex 空闲' }))
    expect(onOpenRuns).toHaveBeenCalledTimes(1)
  })

  it('shows working animation state, concurrency badge, and opens the active run', () => {
    const onOpenRun = jest.fn()
    const onOpenRuns = jest.fn()
    renderDock({
      runs: [
        {
          id: 'run-queued',
          platform: 'deepseek-harness',
          status: 'QUEUED',
          title: '排队任务',
        },
        {
          id: 'run-running',
          platform: 'deepseek-harness',
          status: 'RUNNING',
          title: '修复同步消息',
        },
        {
          id: 'run-wait',
          platform: 'antigravity',
          status: 'WAITING_CONFIRMATION',
          title: '待确认变更',
        },
      ],
      onOpenRun,
      onOpenRuns,
    })

    expect(screen.getByText('2 运行中')).toBeInTheDocument()

    const dshTile = screen.getByRole('button', { name: 'DSH 工作中' })
    expect(dshTile).toHaveClass('is-working')
    expect(dshTile).toHaveTextContent('2')

    const agyTile = screen.getByRole('button', { name: 'AGY 待确认' })
    expect(agyTile).toHaveClass('is-waiting')

    fireEvent.click(dshTile)
    expect(onOpenRun).toHaveBeenCalledWith('run-running')

    fireEvent.click(agyTile)
    expect(onOpenRun).toHaveBeenCalledWith('run-wait')
  })

  it('renders compact collapsed layout while keeping working badge and click action', () => {
    const onOpenRun = jest.fn()
    const { container } = renderDock({
      collapsed: true,
      runs: [
        {
          id: 'run-codex-1',
          platform: 'codex',
          status: 'RUNNING',
          title: '代码审查',
        },
      ],
      onOpenRun,
    })

    expect(
      container.querySelector('.sidebar-agent-dock.is-collapsed')
    ).toBeInTheDocument()
    expect(screen.queryByText('本地 Agent')).not.toBeInTheDocument()

    const codexTile = screen.getByRole('button', { name: 'Codex 工作中' })
    expect(codexTile).toHaveClass('is-working')
    expect(codexTile).toHaveTextContent('1')
    fireEvent.click(codexTile)
    expect(onOpenRun).toHaveBeenCalledWith('run-codex-1')
  })

  it('shows diagnosed failure alert state when an idle agent recently failed with quota/auth error', () => {
    const onOpenRun = jest.fn()
    renderDock({
      runs: [
        {
          id: 'run-quota-fail',
          platform: 'deepseek-harness',
          status: 'FAILED',
          title: '深圳天气提醒',
          summary:
            'PackyCodeALL: 该令牌额度已用尽 RemainQuota = -59857 (HTTP 401, packy_api_error)',
          updatedAt: new Date().toISOString(),
        },
      ],
      onOpenRun,
    })

    expect(screen.getByText('1 异常')).toBeInTheDocument()
    const dshTile = screen.getByRole('button', { name: 'DSH 额度已用尽' })
    expect(dshTile).toHaveClass('is-alert')
    fireEvent.click(dshTile)
    expect(onOpenRun).toHaveBeenCalledWith('run-quota-fail')
  })
})
