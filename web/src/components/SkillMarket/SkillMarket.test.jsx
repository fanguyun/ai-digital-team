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

const mockMcpServers = [
  {
    id: 'codex:context7',
    name: 'context7',
    entryId: 'context7',
    agent: 'codex',
    source: 'Codex 配置',
    editable: true,
    enabled: true,
    transport: 'http',
    command: '',
    args: [],
    cwd: '',
    url: 'https://mcp.context7.com/mcp',
    timeoutMs: 60000,
    env: [],
    headers: [
      {
        key: 'CONTEXT7_API_KEY',
        value: '',
        secret: true,
        maskedPreview: 'ct•••999',
      },
    ],
    configPath: '/mock/.codex/config.toml',
    updatedAt: '2026-12-30T00:00:00.000Z',
  },
  {
    id: 'agy:plugin:context7:context7',
    name: 'context7-plugin',
    entryId: 'context7-plugin',
    agent: 'agy',
    source: '插件内置（context7）',
    editable: false,
    enabled: true,
    transport: 'streamable-http',
    command: '',
    args: [],
    cwd: '',
    url: 'https://mcp.context7.com/mcp',
    timeoutMs: null,
    env: [],
    headers: [],
    configPath: '/mock/.gemini/config/plugins/context7/mcp_config.json',
    updatedAt: '2026-12-30T00:00:00.000Z',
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
const mockSaveMcp = jest.fn(() =>
  Promise.resolve({
    data: {
      saveLocalMcpServer: {
        message: '已保存 MCP',
        server: mockMcpServers[0],
      },
    },
  })
)
const mockToggleMcp = jest.fn(() =>
  Promise.resolve({
    data: {
      toggleLocalMcpServer: {
        message: '已停用 MCP',
        server: { id: 'codex:context7', enabled: false },
      },
    },
  })
)
const mockDeleteMcp = jest.fn(() =>
  Promise.resolve({
    data: {
      deleteLocalMcpServer: {
        id: 'codex:context7',
        message: '已删除 MCP',
      },
    },
  })
)
const mockSyncMcp = jest.fn(() =>
  Promise.resolve({
    data: {
      syncLocalMcpServer: {
        message: '已同步到 DSH',
        server: { id: 'dsh:mcp-context7', name: 'context7', agent: 'dsh' },
      },
    },
  })
)
const mockTestMcp = jest.fn(() =>
  Promise.resolve({
    data: {
      testLocalMcpServer: {
        ok: true,
        latencyMs: 42,
        summary: '连接成功（HTTP 200）',
        detail: '端点已响应 MCP initialize 探测请求',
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
      installedMcpServers: mockMcpServers,
    },
    loading: false,
    error: null,
    refetch: mockRefetch,
  }),
  useMutation: (doc) => {
    const queryStr = String(doc?.loc?.source?.body || '')
    if (queryStr.includes('SaveLocalMcpServer')) return [mockSaveMcp]
    if (queryStr.includes('ToggleLocalMcpServer')) return [mockToggleMcp]
    if (queryStr.includes('DeleteLocalMcpServer')) return [mockDeleteMcp]
    if (queryStr.includes('SyncLocalMcpServer')) return [mockSyncMcp]
    if (queryStr.includes('TestLocalMcpServer')) return [mockTestMcp]
    return [mockUpdateSkill]
  },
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
    if (!window.matchMedia) {
      window.matchMedia = jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }))
    }
    if (!global.ResizeObserver) {
      global.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
    if (!global.MessageChannel) {
      global.MessageChannel = class {
        constructor() {
          this.port1 = {
            onmessage: null,
            close() {},
            postMessage: (data) =>
              setTimeout(() => this.port2.onmessage?.({ data }), 0),
          }
          this.port2 = {
            onmessage: null,
            close() {},
            postMessage: (data) =>
              setTimeout(() => this.port1.onmessage?.({ data }), 0),
          }
        }
      }
    }
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders 插件、Skill 与 MCP header, triple tabs, agent filter, and plugin drawer', () => {
    renderMarket()

    expect(
      screen.getByRole('heading', { name: '插件、Skill 与 MCP' })
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '插件 (3)' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Skill (1)' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'MCP (2)' })).toBeInTheDocument()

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

  it('switches to MCP tab, shows masked secrets, edits keeping secret, toggles, and deletes', async () => {
    const { waitFor } = require('@testing-library/react')
    renderMarket({ activeTab: 'mcp' })

    expect(screen.getByText('context7')).toBeInTheDocument()
    expect(screen.getByText('context7-plugin')).toBeInTheDocument()

    // Open read-only plugin MCP drawer: no edit/delete buttons
    fireEvent.click(screen.getByText('context7-plugin'))
    expect(
      screen.getByText('该 MCP 由插件内置提供（只读），请在对应插件中管理。')
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '编辑' })
    ).not.toBeInTheDocument()

    // Switch to editable user MCP drawer
    fireEvent.click(screen.getByText('context7'))
    expect(screen.getByText('ct•••999')).toBeInTheDocument()

    // Toggle off
    fireEvent.click(screen.getByRole('switch', { name: '启停 MCP context7' }))
    await waitFor(() => {
      expect(mockToggleMcp).toHaveBeenCalledWith({
        variables: { id: 'codex:context7', enabled: false },
      })
    })

    // Edit & save keeping masked secret
    fireEvent.click(screen.getByRole('button', { name: '编辑' }))
    await screen.findByDisplayValue('context7')
    fireEvent.click(screen.getByRole('button', { name: '保存修改' }))
    await waitFor(() => {
      expect(mockSaveMcp).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            id: 'codex:context7',
            agent: 'codex',
            name: 'context7',
            headers: [
              {
                key: 'CONTEXT7_API_KEY',
                value: '',
                keepExistingSecret: true,
              },
            ],
          }),
        },
      })
    })

    // Test connection probe
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }))
    await waitFor(() => {
      expect(mockTestMcp).toHaveBeenCalledWith({
        variables: { id: 'codex:context7' },
      })
    })
    expect(screen.getByText(/连接成功（HTTP 200）/)).toBeInTheDocument()

    // Sync to DSH
    fireEvent.click(screen.getByRole('button', { name: '同步到其他 Agent' }))
    const syncOption = await screen.findByText('同步到 DSH')
    fireEvent.click(syncOption)
    await waitFor(() => {
      expect(mockSyncMcp).toHaveBeenCalledWith({
        variables: { id: 'codex:context7', targetAgent: 'dsh' },
      })
    })

    // Delete with confirmation
    fireEvent.click(await screen.findByRole('button', { name: '删除' }))
    const confirmBtn = await screen.findByRole('button', { name: '确认删除' })
    fireEvent.click(confirmBtn)
    await waitFor(() => {
      expect(mockDeleteMcp).toHaveBeenCalledWith({
        variables: { id: 'codex:context7' },
      })
    })
  }, 15000)
})
