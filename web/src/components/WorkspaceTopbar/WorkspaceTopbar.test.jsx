import { fireEvent, render, screen } from '@testing-library/react'

import WorkspaceTopbar from './WorkspaceTopbar'

describe('WorkspaceTopbar', () => {
  it('renders current view breadcrumb, live action pill, and working controls', () => {
    const onNavigate = jest.fn()
    const onOpenCommandPalette = jest.fn()
    const onOpenQuickLauncher = jest.fn()
    const onToggleTheme = jest.fn()
    const onRefresh = jest.fn()
    const onOpenSettings = jest.fn()
    const onToggleSidebarCollapse = jest.fn()

    render(
      <WorkspaceTopbar
        workspaceView="tasks"
        systemState={{ tone: 'active', label: '任务运行中' }}
        actionCount={3}
        theme="light"
        onToggleTheme={onToggleTheme}
        onOpenSidebar={jest.fn()}
        sidebarCollapsed={false}
        onToggleSidebarCollapse={onToggleSidebarCollapse}
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenQuickLauncher={onOpenQuickLauncher}
        onNavigate={onNavigate}
        onRefresh={onRefresh}
        onOpenSettings={onOpenSettings}
      />
    )

    expect(screen.getByText('任务')).toHaveAttribute('aria-current', 'page')

    fireEvent.click(screen.getByRole('button', { name: /折叠侧边栏/ }))
    expect(onToggleSidebarCollapse).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /快速指令/ }))
    expect(onOpenQuickLauncher).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /快速跳转/ }))
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /3 项待处理/ }))
    expect(onNavigate).toHaveBeenCalledWith('actions')

    fireEvent.click(screen.getByRole('button', { name: '刷新数据' }))
    expect(onRefresh).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /切换到深色模式/ }))
    expect(onToggleTheme).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /外观与团队设置/ }))
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('falls back to navigating health view when onOpenSettings is omitted', () => {
    const onNavigate = jest.fn()
    render(
      <WorkspaceTopbar
        workspaceView="actions"
        systemState={{ tone: 'idle', label: '系统空闲' }}
        actionCount={2}
        theme="dark"
        onToggleTheme={jest.fn()}
        onOpenSidebar={jest.fn()}
        onOpenCommandPalette={jest.fn()}
        onNavigate={onNavigate}
      />
    )

    expect(
      screen.queryByRole('button', { name: /2 项待处理/ })
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /外观与团队设置/ }))
    expect(onNavigate).toHaveBeenCalledWith('health')
  })
})
