import { fireEvent, render, screen } from '@testing-library/react'

import CommandPalette from './CommandPalette'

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
})
