import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import ArtifactExplorer from './ArtifactExplorer'

jest.mock('src/lib/clipboard', () => ({
  copyText: jest.fn().mockResolvedValue(true),
}))

jest.mock('src/components/CodePreview/CodePreview', () => ({
  __esModule: true,
  default: ({ content, language, wordWrap }) => (
    <pre
      data-testid="mock-code-preview"
      data-language={language}
      data-word-wrap={String(Boolean(wordWrap))}
    >
      {content}
    </pre>
  ),
}))

jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => (
    <div data-testid="mock-markdown-doc">{content}</div>
  ),
}))

const sampleArtifacts = [
  {
    id: 'a1',
    kind: 'file',
    source: 'git',
    path: 'api/src/lib/workflowDefinition.ts',
    label: 'workflowDefinition.ts',
    projectName: '个人数字团队',
    lastRunId: 'r1',
  },
  {
    id: 'a2',
    kind: 'file',
    source: 'git',
    path: 'api/src/lib/workflowRuntime.ts',
    label: 'workflowRuntime.ts',
    projectName: '个人数字团队',
    lastRunId: 'r1',
  },
  {
    id: 'a3',
    kind: 'report',
    source: 'manual',
    path: 'docs/plans/review.md',
    label: '审查报告',
    projectName: '个人数字团队',
    lastRunId: 'r1',
  },
]

describe('ArtifactExplorer', () => {
  beforeAll(() => {
    if (!global.ResizeObserver) {
      global.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
  })

  it('渲染压缩目录树并支持点击切换与搜索过滤', () => {
    const onSelect = jest.fn()
    render(
      <ArtifactExplorer
        artifacts={sampleArtifacts}
        selectedArtifact={sampleArtifacts[0]}
        onSelect={onSelect}
        content="export const ok = true"
      />
    )

    expect(screen.getByText('api')).toBeInTheDocument()
    expect(screen.getByText('src')).toBeInTheDocument()
    expect(screen.getByText('lib')).toBeInTheDocument()
    expect(screen.getByTestId('mock-code-preview')).toHaveAttribute(
      'data-language',
      'ts'
    )
    expect(screen.getByText('3/3')).toBeInTheDocument()

    fireEvent.click(screen.getByText('workflowRuntime.ts'))
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining(sampleArtifacts[1])
    )

    fireEvent.change(screen.getByLabelText('筛选产物'), {
      target: { value: 'review' },
    })
    expect(screen.getByText('1/3')).toBeInTheDocument()
    expect(screen.queryByText('workflowDefinition.ts')).not.toBeInTheDocument()
    expect(screen.getByText('审查报告')).toBeInTheDocument()
  })

  it('支持 Markdown 渲染/源码切换、软换行与删除确认', async () => {
    const onRemove = jest.fn().mockResolvedValue(undefined)
    render(
      <ArtifactExplorer
        artifacts={sampleArtifacts}
        selectedArtifact={sampleArtifacts[2]}
        onRemove={onRemove}
        content="# 报告标题"
      />
    )

    expect(screen.getByTestId('mock-markdown-doc')).toHaveTextContent(
      '# 报告标题'
    )

    fireEvent.click(screen.getByText('源码'))
    const preview = await screen.findByTestId('mock-code-preview')
    expect(preview).toHaveAttribute('data-language', 'markdown')
    expect(preview).toHaveAttribute('data-word-wrap', 'false')

    fireEvent.click(screen.getByRole('button', { name: '换行' }))
    expect(screen.getByTestId('mock-code-preview')).toHaveAttribute(
      'data-word-wrap',
      'true'
    )

    fireEvent.click(screen.getByRole('button', { name: '删除' }))
    fireEvent.click(await screen.findByRole('button', { name: '删 除' }))
    await waitFor(() => {
      expect(onRemove).toHaveBeenCalledWith(
        expect.objectContaining(sampleArtifacts[2])
      )
    })
  })

  it('区分标注本地产物空间与仓库文件并剥离 vault:// 前缀', () => {
    const vaultArtifact = {
      id: 'v1',
      kind: 'report',
      source: 'vault',
      storageScope: 'vault',
      path: 'vault://reports/flock/t1/r1.md',
      label: '分析报告',
      projectName: 'Flock',
      lastRunId: 'r1',
    }
    render(
      <ArtifactExplorer
        artifacts={[vaultArtifact, sampleArtifacts[0]]}
        selectedArtifact={vaultArtifact}
        content="# 分析结论"
      />
    )

    expect(screen.getByText('本地产物空间')).toBeInTheDocument()
    expect(screen.getByText('reports/flock/t1/r1.md')).toBeInTheDocument()
    expect(screen.getByText('本地')).toBeInTheDocument()
  })
})
