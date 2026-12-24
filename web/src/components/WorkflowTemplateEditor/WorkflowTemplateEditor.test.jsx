import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { useMutation, useQuery } from '@cedarjs/web'

import WorkflowTemplateEditor from './WorkflowTemplateEditor'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}))

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }))
})

describe('WorkflowTemplateEditor', () => {
  it('generates a draft from natural language, edits fields, and saves the template', async () => {
    const saveTemplate = jest.fn().mockResolvedValue({
      data: {
        saveWorkflowTemplate: {
          key: 'custom-demo',
          version: 1,
          name: '产品设计接力',
          enabled: true,
        },
      },
    })
    const draftTemplate = jest.fn().mockResolvedValue({
      data: {
        draftWorkflowTemplate: {
          key: 'custom-demo',
          name: '产品设计接力',
          description: '草稿',
          alias: '',
          defaultTool: 'codex',
          enabled: true,
          steps: [
            {
              key: 'step-1',
              name: '产品拆需求',
              kind: 'AGENT',
              agentSlug: 'product-solution-agent',
              prompt: '输出 PRD',
              inputFrom: [],
            },
            {
              key: 'gate-2',
              name: '人工确认',
              kind: 'HUMAN',
              agentSlug: 'user',
              inputFrom: ['step-1'],
            },
          ],
        },
      },
    })
    const refetch = jest.fn().mockResolvedValue({})

    useQuery.mockReturnValue({
      loading: false,
      error: null,
      refetch,
      data: {
        allWorkflowTemplates: [
          {
            key: 'research-knowledge',
            version: 1,
            name: '资料研究与知识沉淀',
            builtin: true,
            enabled: true,
            steps: [],
          },
        ],
      },
    })

    useMutation.mockImplementation((mutation) => {
      const name = mutation.definitions[0].name.value
      if (name === 'SaveWorkflowTemplate')
        return [saveTemplate, { loading: false }]
      if (name === 'DraftWorkflowTemplate')
        return [draftTemplate, { loading: false }]
      return [jest.fn(), { loading: false }]
    })

    render(<WorkflowTemplateEditor />)

    expect(screen.getByText('资料研究与知识沉淀')).toBeInTheDocument()

    fireEvent.change(
      screen.getByRole('textbox', { name: '用一句话描述期望的工作流' }),
      { target: { value: '产品拆需求 → 人工确认' } }
    )
    fireEvent.click(screen.getByRole('button', { name: /生成草稿/ }))

    await waitFor(() => expect(draftTemplate).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('textbox', { name: '模板名称' })).toHaveValue(
      '产品设计接力'
    )

    fireEvent.change(screen.getByRole('textbox', { name: '命令条短别名' }), {
      target: { value: '方案流' },
    })
    fireEvent.click(screen.getByRole('button', { name: /保存模板/ }))

    await waitFor(() => {
      expect(saveTemplate).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            key: 'custom-demo',
            name: '产品设计接力',
            alias: '方案流',
            steps: expect.arrayContaining([
              expect.objectContaining({ key: 'step-1', kind: 'AGENT' }),
              expect.objectContaining({ key: 'gate-2', kind: 'HUMAN' }),
            ]),
          }),
        },
      })
    })
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
