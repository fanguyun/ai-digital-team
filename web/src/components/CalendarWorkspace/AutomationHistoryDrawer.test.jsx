import { fireEvent, render, screen } from '@cedarjs/testing/web'
import { useQuery } from '@cedarjs/web'

import AutomationHistoryDrawer from './AutomationHistoryDrawer'

jest.mock('@cedarjs/web', () => {
  const actual = jest.requireActual('@cedarjs/web')
  return {
    ...actual,
    useQuery: jest.fn(),
    useMutation: jest.fn(() => [jest.fn(), { loading: false }]),
  }
})

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => <div>{content}</div>,
}))

jest.mock('src/components/SaveKnowledgeModal/SaveKnowledgeModal', () => ({
  __esModule: true,
  default: ({ open, initialTitle, initialContent }) =>
    open ? (
      <div data-testid="kb-modal">
        <span>{initialTitle}</span>
        <span>{initialContent}</span>
      </div>
    ) : null,
}))

describe('AutomationHistoryDrawer', () => {
  beforeEach(() => {
    useQuery.mockReturnValue({
      loading: false,
      error: undefined,
      refetch: jest.fn(),
      data: {
        automationOutputs: [
          {
            id: 'out-1',
            title: '每日早报 | 2026-12-29',
            preview: 'AI 芯片动态',
            content: '今天英伟达发布新款架构。',
            status: 'COMPLETED',
            origin: 'native',
            tool: 'codex',
            createdAt: '2026-12-29T02:00:00.000Z',
            threadKey: null,
            runId: null,
            taskId: null,
          },
          {
            id: 'out-2',
            title: '每日早报 | 2026-12-28',
            preview: '央行利率观察',
            content: '美联储维持当前基准利率不变。',
            status: 'COMPLETED',
            origin: 'native',
            tool: 'codex',
            createdAt: '2026-12-28T02:00:00.000Z',
            threadKey: null,
            runId: null,
            taskId: null,
          },
        ],
      },
    })
  })

  it('filters historical outputs by keyword and opens SaveKnowledgeModal with prefilled content', () => {
    render(
      <AutomationHistoryDrawer
        item={{
          id: 'codex:daily-brief',
          name: '每日早报',
          source: 'codex',
          tool: 'codex',
          editable: false,
          schedule: { summary: '每天 10:00' },
        }}
        onClose={jest.fn()}
      />
    )

    expect(screen.getAllByText('每日早报 | 2026-12-29').length).toBeGreaterThan(
      0
    )
    expect(screen.getAllByText('每日早报 | 2026-12-28').length).toBeGreaterThan(
      0
    )

    fireEvent.change(screen.getByRole('textbox', { name: '搜索历史输出' }), {
      target: { value: '美联储' },
    })

    expect(screen.getByText('匹配 1 / 2 期')).toBeInTheDocument()
    expect(screen.queryByText('每日早报 | 2026-12-29')).not.toBeInTheDocument()
    expect(screen.getAllByText('每日早报 | 2026-12-28').length).toBeGreaterThan(
      0
    )

    fireEvent.click(screen.getByRole('button', { name: '沉淀到知识库' }))
    const modal = screen.getByTestId('kb-modal')
    expect(modal).toHaveTextContent('每日早报 · 每日早报 | 2026-12-28')
    expect(modal).toHaveTextContent('美联储维持当前基准利率不变。')
  })
})
