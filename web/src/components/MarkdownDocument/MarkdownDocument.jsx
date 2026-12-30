import { isValidElement, useMemo, useState } from 'react'

import { Segmented, Skeleton } from 'antd'
import { Check, ChevronDown, Copy, WrapText } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import 'katex/dist/katex.min.css'

import { useQuery } from '@cedarjs/web'

import {
  isDiffLanguage,
  parseDiffLines,
  tokenizeCodeByLine,
} from './codeHighlight'

const IMAGE_QUERY = gql`
  query TaskImageDataUrl($id: ID!) {
    taskImageDataUrl(id: $id)
  }
`

const IMAGE_PATH = /^\/images\/([0-9a-f-]{36})$/i
const CODE_COLLAPSE_LINES = 24
const LANG_RE = /language-([a-z0-9_+-]+)/i
const FILE_LINK_RE = /^(?:file|vault):\/\//i

const extractText = (node) => {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (isValidElement(node)) return extractText(node.props?.children)
  return ''
}

/** 编辑器里插入的图片用 /images/<id> 引用，渲染时换成 data URL */
const MarkdownImage = ({ src, alt, ...props }) => {
  const match = IMAGE_PATH.exec(String(src || ''))
  const { data, loading } = useQuery(IMAGE_QUERY, {
    variables: { id: match?.[1] },
    skip: !match,
    fetchPolicy: 'cache-first',
  })

  if (!match) return <img src={src} alt={alt} {...props} />
  if (loading)
    return <Skeleton.Image active style={{ width: 160, height: 100 }} />

  return <img src={data?.taskImageDataUrl} alt={alt} {...props} />
}

const MarkdownCodeBlock = ({ children, ...props }) => {
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [wrapped, setWrapped] = useState(false)

  const childArray = Array.isArray(children) ? children : [children]
  const codeNode = childArray.find((child) => isValidElement(child))
  const className = codeNode?.props?.className || ''
  const langMatch = LANG_RE.exec(String(className))
  const rawLang = langMatch ? langMatch[1] : ''
  const languageLabel = rawLang ? rawLang.toUpperCase() : 'CODE'
  const rawCode = extractText(codeNode ? codeNode.props?.children : children)
  const codeText = rawCode.replace(/\n$/, '')
  const lineCount = codeText ? codeText.split('\n').length : 0
  const isDiff = isDiffLanguage(rawLang, codeText)
  const isCollapsible = lineCount > CODE_COLLAPSE_LINES
  const isCollapsed = isCollapsible && !expanded

  const diffData = useMemo(
    () => (isDiff ? parseDiffLines(codeText) : null),
    [isDiff, codeText]
  )

  const tokenLines = useMemo(
    () => (!isDiff && codeText ? tokenizeCodeByLine(codeText, rawLang) : null),
    [isDiff, codeText, rawLang]
  )

  const handleCopy = () => {
    if (!codeText) return
    navigator.clipboard?.writeText(codeText).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <div className="md-code-title">
          <span className="md-code-lang">
            {isDiff ? 'DIFF' : languageLabel}
          </span>
          {isDiff && diffData ? (
            <span className="md-diff-stats">
              <span className="md-diff-stat-add">+{diffData.added}</span>
              <span className="md-diff-stat-del">-{diffData.removed}</span>
            </span>
          ) : (
            lineCount > 0 && (
              <span className="md-code-meta">{lineCount} 行</span>
            )
          )}
        </div>
        <div className="md-code-actions">
          <button
            type="button"
            className={`md-code-copy${wrapped ? ' is-active' : ''}`}
            aria-label={wrapped ? '取消自动换行' : '自动换行'}
            aria-pressed={wrapped}
            title={wrapped ? '取消自动换行' : '自动换行'}
            onClick={() => setWrapped((prev) => !prev)}
          >
            <WrapText size={12} aria-hidden="true" />
            <span>换行</span>
          </button>
          <button
            type="button"
            className="md-code-copy"
            aria-label={copied ? '已复制代码' : '复制代码'}
            onClick={handleCopy}
          >
            {copied ? (
              <Check size={12} aria-hidden="true" />
            ) : (
              <Copy size={12} aria-hidden="true" />
            )}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>
        </div>
      </div>
      <div
        className={`md-code-body${isCollapsed ? ' is-collapsed' : ''}${wrapped ? ' is-wrapped' : ''}`}
      >
        {isDiff && diffData ? (
          <pre className="md-diff-code" {...props}>
            <code>
              {diffData.lines.map((line) => (
                <span
                  key={line.index}
                  className={`md-diff-line is-${line.type}`}
                >
                  {line.text || ' '}
                </span>
              ))}
            </code>
          </pre>
        ) : tokenLines ? (
          <pre {...props}>
            <code>
              {tokenLines.map((tokens, lineIdx) => (
                <span key={lineIdx} className="md-code-line">
                  {tokens.length === 0
                    ? '\n'
                    : tokens.map((tok, tokIdx) =>
                        tok.type === 'plain' ? (
                          tok.text
                        ) : (
                          <span key={tokIdx} className={`md-tok-${tok.type}`}>
                            {tok.text}
                          </span>
                        )
                      )}
                  {lineIdx < tokenLines.length - 1 ? '\n' : ''}
                </span>
              ))}
            </code>
          </pre>
        ) : (
          <pre {...props}>{children}</pre>
        )}
      </div>
      {isCollapsible && (
        <button
          type="button"
          className="md-code-expand"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <ChevronDown
            size={12}
            aria-hidden="true"
            style={{
              transform: expanded ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.14s ease',
            }}
          />
          <span>
            {expanded ? '收起代码' : `展开全部（共 ${lineCount} 行）`}
          </span>
        </button>
      )}
    </div>
  )
}

function MarkdownDocument({ content, toggle = true, onOpenFileLink }) {
  const [mode, setMode] = useState('preview')
  const source = String(content || '')

  const components = useMemo(
    () => ({
      a: ({ node: _node, href, className, children, ...props }) => {
        const isFileLink = FILE_LINK_RE.test(String(href || ''))
        const mergedClass = [className, isFileLink ? 'md-file-link' : '']
          .filter(Boolean)
          .join(' ')
        if (isFileLink) {
          return (
            <a
              href={href}
              className={mergedClass}
              title={href}
              onClick={
                onOpenFileLink
                  ? (event) => {
                      event.preventDefault()
                      onOpenFileLink(href)
                    }
                  : undefined
              }
              {...props}
            >
              {children}
            </a>
          )
        }
        return (
          <a
            href={href}
            className={mergedClass || undefined}
            target="_blank"
            rel="noopener noreferrer"
            {...props}
          >
            {children}
          </a>
        )
      },
      img: ({ node: _node, ...props }) => <MarkdownImage {...props} />,
      pre: ({ node: _node, ...props }) => <MarkdownCodeBlock {...props} />,
      table: ({ node: _node, ...props }) => (
        <div className="md-table">
          <table {...props} />
        </div>
      ),
    }),
    [onOpenFileLink]
  )

  const preview = (
    <div className="markdown-document">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {source}
      </ReactMarkdown>
    </div>
  )

  if (!toggle) return preview

  return (
    <div className="md-viewer">
      <div className="md-toolbar">
        <Segmented
          size="small"
          value={mode}
          onChange={setMode}
          options={[
            { label: '预览', value: 'preview' },
            { label: '源码', value: 'source' },
          ]}
        />
      </div>
      {mode === 'source' ? <pre className="md-source">{source}</pre> : preview}
    </div>
  )
}

export default MarkdownDocument
