import { fireEvent, render, screen } from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import CapabilityHealthCenter from './CapabilityHealthCenter'

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => <div>{content}</div>,
}))

jest.mock('src/components/AppearanceSettings/AppearanceSettings', () => ({
  __esModule: true,
  default: () => <div>外观设置面板</div>,
}))

jest.mock('@cedarjs/web', () => {
  const actual = jest.requireActual('@cedarjs/web')
  return {
    ...actual,
    useQuery: jest.fn(),
    useMutation: jest.fn(),
  }
})

const SAMPLE_DATA = {
  capabilityHealth: {
    generatedAt: '2026-12-28T02:00:00.000Z',
    cli: [
      {
        id: 'codex',
        name: 'Codex CLI',
        status: 'UP',
        path: '/opt/homebrew/bin/codex',
        message: '已安装',
      },
    ],
    reports: [
      {
        platform: 'codex',
        generatedAt: '2026-12-28T02:00:00.000Z',
        summary: {
          total: 2,
          complete: 1,
          partial: 1,
          notInstalled: 0,
          unbound: 0,
        },
        agents: [
          {
            slug: 'main-agent',
            name: '数字总经理',
            status: 'complete',
            platformSupported: true,
            agentInstalled: true,
            missingRequiredSkills: [],
            missingOptionalSkills: [],
            missingRequiredTools: [],
            unboundRequiredSkills: [],
            suggestions: [],
          },
          {
            slug: 'ops-agent',
            name: '平台与运维',
            status: 'partial',
            platformSupported: true,
            agentInstalled: true,
            missingRequiredSkills: ['docker-k8s-ops'],
            missingOptionalSkills: [],
            missingRequiredTools: [],
            unboundRequiredSkills: [],
            suggestions: ['安装缺失 Skill'],
          },
        ],
      },
    ],
  },
  runtimeHealth: {
    database: { status: 'UP', message: 'SQLite 正常' },
    realtime: { status: 'UP', message: '订阅正常' },
    serverTime: '2026-12-28T02:00:00.000Z',
  },
  installedSkills: [],
}

describe('CapabilityHealthCenter', () => {
  beforeEach(() => {
    useQuery.mockReturnValue({
      data: SAMPLE_DATA,
      loading: false,
      error: undefined,
      refetch: jest.fn(),
    })
    useMutation.mockReturnValue([jest.fn(), { loading: false }])
  })

  it('switches grouped nav, filters agents via stat cards and search, and renders official icon', () => {
    const onTabChange = jest.fn()
    const { container } = render(
      <CapabilityHealthCenter onTabChange={onTabChange} />
    )

    // Official codex icon rendered as <img>
    const officialImg = container.querySelector('img.agent-tool-icon')
    expect(officialImg).toHaveAttribute('src', '/agent-icons/codex-light.png')

    // Default shows only issue agent
    expect(screen.getByText('平台与运维')).toBeInTheDocument()
    expect(screen.queryByText('数字总经理')).not.toBeInTheDocument()

    // Click stat button to view all agents
    fireEvent.click(screen.getByRole('button', { name: /岗位总数/ }))
    expect(screen.getByText('数字总经理')).toBeInTheDocument()

    // Search filters down to matching skill/agent
    fireEvent.change(
      screen.getByRole('textbox', { name: '搜索岗位或缺失 Skill' }),
      { target: { value: 'docker-k8s-ops' } }
    )
    expect(screen.getByText('平台与运维')).toBeInTheDocument()
    expect(screen.queryByText('数字总经理')).not.toBeInTheDocument()

    // Switch left nav to appearance
    fireEvent.click(screen.getByRole('button', { name: '外观与主题' }))
    expect(onTabChange).toHaveBeenCalledWith('appearance')
    expect(screen.getByText('外观设置面板')).toBeInTheDocument()
  })
})
