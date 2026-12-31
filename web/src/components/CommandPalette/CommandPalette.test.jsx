import { fireEvent, render, screen } from '@testing-library/react'

import { copyText } from 'src/lib/clipboard'

import CommandPalette from './CommandPalette'

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useLazyQuery: jest.fn(() => [jest.fn(), { data: null, loading: false }]),
}))

jest.mock('src/lib/clipboard', () => ({
  copyText: jest.fn().mockResolvedValue(true),
}))

const mockAgents = [
  {
    id: 'main',
    slug: 'main-agent',
    name: '数字总经理',
    en: 'Main Agent',
    group: '管理中枢',
    role: '默认入口、任务路由与结果整合',
    skills: ['base-guidelines', 'writing-plans'],
    icon: '🧭',
    color: '#6e62d9',
  },
  {
    id: 'ui',
    slug: 'interaction-ui-designer-agent',
    name: '交互 UI 设计师',
    en: 'Interaction UI Designer Agent',
    group: '设计体验',
    role: '页面设计、交互优化与 UI 审查',
    skills: ['frontend-design', 'ui-ux-pro-max'],
    icon: '🎨',
    color: '#2e938a',
  },
]

describe('CommandPalette', () => {
  it('opens Agent Office from a keyboard search', () => {
    const onNavigate = jest.fn()
    render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={jest.fn()}
        onNavigate={onNavigate}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: 'Agent Office' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onNavigate).toHaveBeenCalledWith('agent-office')
  })

  it('navigates directly to MCP management and profile settings', () => {
    const onNavigate = jest.fn()
    const { rerender } = render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={jest.fn()}
        onNavigate={onNavigate}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: 'MCP' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onNavigate).toHaveBeenCalledWith('market', { marketTab: 'mcp' })

    rerender(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={jest.fn()}
        onNavigate={onNavigate}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )
    fireEvent.change(input, { target: { value: '头像' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onNavigate).toHaveBeenCalledWith('health', {
      settingsTab: 'security',
    })
  })

  it('filters views and agents and executes selection with keyboard', () => {
    const onSelectAgent = jest.fn()
    const onClose = jest.fn()

    render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={onClose}
        onNavigate={jest.fn()}
        onSelectAgent={onSelectAgent}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: '交互 UI' } })

    expect(screen.getByText('交互 UI 设计师')).toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onSelectAgent).toHaveBeenCalledWith(mockAgents[1])
  })

  it('closes on Escape and shows clear empty feedback when unmatched', () => {
    const onClose = jest.fn()

    render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="dark"
        onClose={onClose}
        onNavigate={jest.fn()}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: '不存在的命令xyz' } })

    expect(screen.getByRole('status')).toHaveTextContent('没有找到')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('opens appearance settings when searching for accent color', () => {
    const onOpenAppearance = jest.fn()
    render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={jest.fn()}
        onNavigate={jest.fn()}
        onOpenAppearance={onOpenAppearance}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: '主题色' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onOpenAppearance).toHaveBeenCalledTimes(1)
  })

  it('triggers pinned registry action when searching by short alias', () => {
    const onTriggerAction = jest.fn()
    render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={jest.fn()}
        onNavigate={jest.fn()}
        onTriggerAction={onTriggerAction}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: '修复问题闭环' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onTriggerAction).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'fix', alias: '修' })
    )
  })

  it('dispatches parameterized quick commands on Enter and copies L0 context on Shift+Enter', async () => {
    const onRunQuickCommand = jest.fn()
    render(
      <CommandPalette
        open
        agents={mockAgents}
        workspaceView="overview"
        theme="light"
        onClose={jest.fn()}
        onNavigate={jest.fn()}
        onRunQuickCommand={onRunQuickCommand}
        onSelectAgent={jest.fn()}
        onToggleTheme={jest.fn()}
        onCreateTask={jest.fn()}
      />
    )

    const input = screen.getByRole('textbox', { name: /搜索命令/ })
    fireEvent.change(input, { target: { value: '修 登录超时' } })
    expect(screen.getByText(/执行指令：/)).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(copyText).toHaveBeenCalled()
    expect(await screen.findByRole('status')).toHaveTextContent(
      '已复制前台上下文'
    )

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onRunQuickCommand).toHaveBeenCalledWith('修 登录超时', {
      autoSubmit: true,
    })
  })
})
