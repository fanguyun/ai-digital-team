import { fireEvent, render, screen } from '@testing-library/react'

import WorkspaceTopbar from './WorkspaceTopbar'

describe('WorkspaceTopbar', () => {
  it('renders current view breadcrumb, live action pill, and working controls', () => {
    const onNavigate = jest.fn()
    const onOpenCommandPalette = jest.fn()
    const onToggleTheme = jest.fn()

    render(
      <WorkspaceTopbar
        workspaceView="tasks"
        systemState={{ tone: 'active', label: '任务运行中' }}
        actionCount={3}
        theme="light"
        onToggleTheme={onToggleTheme}
        onOpenSidebar={jest.fn()}
        onOpenCommandPalette={onOpenCommandPalette}
        onNavigate={onNavigate}
      />
    )

    expect(screen.getByText('任务')).toHaveAttribute('aria-current', 'page')

    fireEvent.click(screen.getByRole('button', { name: /快速跳转/ }))
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /3 项待处理/ }))
    expect(onNavigate).toHaveBeenCalledWith('actions')

    fireEvent.click(screen.getByRole('button', { name: /切换到深色模式/ }))
    expect(onToggleTheme).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /能力健康/ }))
    expect(onNavigate).toHaveBeenCalledWith('health')
  })

  it('hides pending action pill when already on actions view', () => {
    render(
      <WorkspaceTopbar
        workspaceView="actions"
        systemState={{ tone: 'idle', label: '系统空闲' }}
        actionCount={2}
        theme="dark"
        onToggleTheme={jest.fn()}
        onOpenSidebar={jest.fn()}
        onOpenCommandPalette={jest.fn()}
        onNavigate={jest.fn()}
      />
    )

    expect(
      screen.queryByRole('button', { name: /2 项待处理/ })
    ).not.toBeInTheDocument()
  })
})
