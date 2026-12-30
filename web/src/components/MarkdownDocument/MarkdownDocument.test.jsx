import { fireEvent, render, screen } from '@cedarjs/testing/web'

let lastMarkdownProps = null
jest.mock('remark-gfm', () => () => null)
jest.mock('remark-math', () => () => null)
jest.mock('rehype-katex', () => () => null)
jest.mock('katex/dist/katex.min.css', () => ({}))
jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children, components = {}, remarkPlugins, rehypePlugins }) => {
    lastMarkdownProps = { remarkPlugins, rehypePlugins }
    const text = String(children || '')
    const codeMatch = text.match(/^```([a-z0-9_+-]*)\n([\s\S]*?)\n```$/i)
    if (codeMatch) {
      const lang = codeMatch[1]
      const body = codeMatch[2]
      const Pre = components.pre || ((props) => <pre {...props} />)
      return (
        <Pre>
          <code className={lang ? `language-${lang}` : undefined}>
            {`${body}\n`}
          </code>
        </Pre>
      )
    }

    const nodes = []
    const linkRe = /\[([^\]]+)\]\(([^)]+)\)/g
    let lastIndex = 0
    let match
    const Link =
      components.a ||
      (({ children: linkChildren, ...props }) => (
        <a {...props}>{linkChildren}</a>
      ))
    while ((match = linkRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        nodes.push(text.slice(lastIndex, match.index))
      }
      nodes.push(
        <Link key={match.index} href={match[2]}>
          {match[1]}
        </Link>
      )
      lastIndex = linkRe.lastIndex
    }
    if (lastIndex < text.length) {
      nodes.push(text.slice(lastIndex))
    }
    return <div>{nodes}</div>
  },
}))

import MarkdownDocument from './MarkdownDocument'

describe('MarkdownDocument', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: jest.fn(() => Promise.resolve()),
      },
    })
  })

  it('renders code block header with language label, line count, and copy button', () => {
    const md = ['```typescript', 'const a = 1', 'const b = 2', '```'].join('\n')
    render(<MarkdownDocument content={md} toggle={false} />)

    expect(screen.getByText('TYPESCRIPT')).toBeInTheDocument()
    expect(screen.getByText('2 行')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '复制代码' }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      'const a = 1\nconst b = 2'
    )
    expect(screen.getByText('已复制')).toBeInTheDocument()
  })

  it('enables remark-math and rehype-katex plugins for inline and block formulas', () => {
    const md =
      '行内 $E=mc^2$ 与块级 $$D \\longrightarrow S \\longrightarrow R$$'
    render(<MarkdownDocument content={md} toggle={false} />)
    expect(lastMarkdownProps?.remarkPlugins).toHaveLength(2)
    expect(lastMarkdownProps?.rehypePlugins).toHaveLength(1)
  })

  it('collapses long code blocks over 24 lines and toggles expansion', () => {
    const lines = Array.from({ length: 30 }, (_, idx) => `line ${idx + 1}`)
    const md = ['```js', ...lines, '```'].join('\n')
    render(<MarkdownDocument content={md} toggle={false} />)

    const expandBtn = screen.getByRole('button', {
      name: '展开全部（共 30 行）',
    })
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(expandBtn)
    expect(screen.getByRole('button', { name: '收起代码' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
  })

  it('marks file:// and vault:// links with md-file-link class and calls onOpenFileLink', () => {
    const onOpenFileLink = jest.fn()
    const md =
      '参考 [report.md](vault://reports/demo.md) 和 [官网](https://example.com)'
    render(
      <MarkdownDocument
        content={md}
        toggle={false}
        onOpenFileLink={onOpenFileLink}
      />
    )

    const vaultLink = screen.getByRole('link', { name: 'report.md' })
    expect(vaultLink).toHaveClass('md-file-link')
    expect(vaultLink).not.toHaveAttribute('target')
    fireEvent.click(vaultLink)
    expect(onOpenFileLink).toHaveBeenCalledWith('vault://reports/demo.md')

    const webLink = screen.getByRole('link', { name: '官网' })
    expect(webLink).not.toHaveClass('md-file-link')
    expect(webLink).toHaveAttribute('target', '_blank')
  })

  it('renders diff stats and line classes plus toggles line wrap', () => {
    const md = [
      '```diff',
      '@@ -1,2 +1,2 @@',
      '-const oldName = 1',
      '+const newName = 2',
      '```',
    ].join('\n')
    render(<MarkdownDocument content={md} toggle={false} />)

    expect(screen.getByText('DIFF')).toBeInTheDocument()
    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(screen.getByText('-1')).toBeInTheDocument()

    const wrapBtn = screen.getByRole('button', { name: '自动换行' })
    expect(wrapBtn).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(wrapBtn)
    expect(
      screen.getByRole('button', { name: '取消自动换行' })
    ).toHaveAttribute('aria-pressed', 'true')
  })
})
