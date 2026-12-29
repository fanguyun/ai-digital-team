import { fireEvent, render, screen } from '@testing-library/react'
import { ConfigProvider } from 'antd'

import { ThemeProvider } from 'src/theme'

import SkillMarket from './SkillMarket'

const mockPlugins = [
  {
    id: 'codex:figma@openai-api-curated',
    name: 'figma',
    displayName: 'Figma',
    agent: 'codex',
    enabled: true,
    version: '1.2.0',
    source: 'openai-api-curated',
    description: 'Figma design workflow',
    tags: ['design'],
    path: '/mock/.codex/plugins/cache/openai-api-curated/figma/1.2.0',
    capabilities: ['Skills (2)', 'MCP'],
    skillNames: ['figma-inspect', 'figma-tokens'],
    readme: '# Figma Plugin\n\nDetailed README',
    updatedAt: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'dsh:dsh-better-sidebar',
    name: 'dsh-better-sidebar',
    displayName: 'dsh-better-sidebar',
    agent: 'dsh',
    enabled: false,
    version: '0.37.0',
    source: 'npm',
    description: 'Better sidebar workbench',
    tags: [],
    path: '/mock/.dsh/profiles/desktop/node_modules/dsh-better-sidebar',
    capabilities: ['UI', 'Bundle'],
    skillNames: [],
    readme: '',
    updatedAt: '2026-12-29T00:00:00.000Z',
  },
  {
    id: 'agy:context7',
    name: 'context7',
    displayName: 'Context7',
    agent: 'agy',
    enabled: true,
    version: '1.0.1',
    source: 'antigravity-plugins-partners',
    description: 'Up-to-date docs lookup',
    tags: ['developer'],
    path: '/mock/.gemini/config/plugins/context7',
    capabilities: ['Skills (1)', 'MCP'],
    skillNames: ['context7-mcp'],
    readme: '# Context7\n\nDocs lookup README',
    updatedAt: '2026-12-29T00:00:00.000Z',
  },
]

const mockSkills = [
  {
    id: 'skill-parenting',
    name: '无条件养育',
    description: '《无条件养育》中文别名入口。',
    source: '技能库',
    tags: ['育儿'],
    path: '/mock/.skills-manager/skills/无条件养育',
    updatedAt: '2026-12-29T00:00:00.000Z',
    updatable: false,
    body: '# 无条件养育\n\n这是 Markdown 正文。',
    codexEnabled: true,
    dshEnabled: false,
    agyEnabled: true,
  },
]

const mockRefetch = jest.fn(() => Promise.resolve())
const mockUpdateSkill = jest.fn(() =>
  Promise.resolve({
    data: {
      updateInstalledSkill: {
        message: '更新完成',
        skill: mockSkills[0],
      },
    },
  })
)

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: () => ({
    data: {
      installedPlugins: mockPlugins,
      installedSkills: mockSkills,
    },
    loading: false,
    error: null,
    refetch: mockRefetch,
  }),
  useMutation: () => [mockUpdateSkill],
}))

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content, toggle = true }) => (
    <div data-testid="markdown-document" data-toggle={String(toggle)}>
      {content}
    </div>
  ),
}))

const renderMarket = (props = {}) =>
  render(
    <ThemeProvider>
      <ConfigProvider>
        <SkillMarket {...props} />
      </ConfigProvider>
    </ThemeProvider>
  )

describe('SkillMarket', () => {
  beforeAll(() => {
    if (!global.ResizeObserver) {
      global.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders 插件与 Skill header, dual tabs, agent filter, and plugin drawer', () => {
    renderMarket()

    expect(
      screen.getByRole('heading', { name: '插件与 Skill' })
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '插件 (3)' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Skill (1)' })).toBeInTheDocument()

    expect(screen.getByText('Figma')).toBeInTheDocument()
    expect(screen.getByText('dsh-better-sidebar')).toBeInTheDocument()
    expect(screen.getByText('Context7')).toBeInTheDocument()

    // Filter to Codex only
    fireEvent.click(screen.getByText('Codex (1)'))
    expect(screen.getByText('Figma')).toBeInTheDocument()
    expect(screen.queryByText('dsh-better-sidebar')).not.toBeInTheDocument()
    expect(screen.queryByText('Context7')).not.toBeInTheDocument()

    // Open plugin drawer
    fireEvent.click(screen.getByText('Figma'))
    expect(
      screen.getByText(
        '/mock/.codex/plugins/cache/openai-api-curated/figma/1.2.0'
      )
    ).toBeInTheDocument()
    expect(screen.getByText('figma-inspect')).toBeInTheDocument()
    expect(screen.getByTestId('markdown-document')).toHaveAttribute(
      'data-toggle',
      'true'
    )
    expect(screen.getByTestId('markdown-document')).toHaveTextContent(
      '# Figma Plugin'
    )
  })

  it('switches to Skill tab, shows AGY badge, and renders body with MarkdownDocument toggle', () => {
    renderMarket()

    fireEvent.click(screen.getByRole('tab', { name: 'Skill (1)' }))
    expect(screen.getByText('无条件养育')).toBeInTheDocument()
    expect(screen.getByLabelText('已启用 Codex')).toBeInTheDocument()
    expect(screen.getByLabelText('未启用 DSH')).toBeInTheDocument()
    expect(screen.getByLabelText('已启用 AGY')).toBeInTheDocument()

    fireEvent.click(screen.getByText('无条件养育'))
    const markdown = screen.getByTestId('markdown-document')
    expect(markdown).toHaveAttribute('data-toggle', 'true')
    expect(markdown).toHaveTextContent('# 无条件养育')
  })
})
