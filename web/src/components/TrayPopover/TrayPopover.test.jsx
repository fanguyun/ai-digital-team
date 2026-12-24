import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import TrayPopover from './TrayPopover'

describe('TrayPopover', () => {
  let runTrayAction
  let pushState

  beforeEach(() => {
    runTrayAction = jest.fn()
    pushState = null
    window.flockLauncher = {
      getTrayState: jest.fn().mockResolvedValue({
        state: 'ready',
        tasks: { running: 2, queued: 1, waiting: 1 },
        pendingTasks: [
          { id: 't1', title: '修复登录超时', status: 'AWAITING_REVIEW' },
          { id: 't2', title: '审查路由改造', status: 'AWAITING_APPROVAL' },
          { id: 't3', title: '资料研究报告', status: 'WAITING_CONFIRMATION' },
          { id: 't4', title: '隐藏的第四条', status: 'ENVIRONMENT_BLOCKED' },
        ],
        missing: 0,
        shortcut: 'Option+Space',
        productName: 'Flock',
      }),
      onTrayState: jest.fn((cb) => {
        pushState = cb
        return () => {}
      }),
      runTrayAction,
    }
  })

  afterEach(() => {
    delete window.flockLauncher
  })

  it('renders live status, top 3 pending tasks, and dispatches whitelisted tray actions', async () => {
    render(<TrayPopover />)

    expect(await screen.findByText('服务运行正常')).toBeInTheDocument()
    expect(screen.getByText('修复登录超时')).toBeInTheDocument()
    expect(screen.queryByText('隐藏的第四条')).not.toBeInTheDocument()
    expect(screen.getByText('查看全部待处理…')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /修复登录超时/ }))
    expect(runTrayAction).toHaveBeenLastCalledWith('open-task', {
      id: 't1',
      title: '修复登录超时',
      status: 'AWAITING_REVIEW',
    })

    fireEvent.click(screen.getByRole('button', { name: /快速命令条/ }))
    expect(runTrayAction).toHaveBeenLastCalledWith('open-launcher', undefined)

    fireEvent.click(screen.getByRole('button', { name: '打开产物目录' }))
    expect(runTrayAction).toHaveBeenLastCalledWith('open-artifacts', undefined)

    fireEvent.click(screen.getByRole('button', { name: '退出' }))
    expect(runTrayAction).toHaveBeenLastCalledWith('quit', undefined)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(runTrayAction).toHaveBeenLastCalledWith('hide', undefined)

    await waitFor(() => expect(pushState).toBeTruthy())
  })
})
