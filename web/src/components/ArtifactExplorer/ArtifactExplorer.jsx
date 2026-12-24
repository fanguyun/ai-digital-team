import { useEffect, useMemo, useState } from 'react'

import {
  Alert,
  Button,
  Input,
  Popconfirm,
  Segmented,
  Splitter,
  Tag,
  Tree,
} from 'antd'
import {
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  Folder,
  Maximize2,
  Search,
  WrapText,
} from 'lucide-react'

import {
  buildArtifactTree,
  compactArtifactTree,
  displayArtifactPath,
  filterArtifacts,
  isMarkdownPath,
  isVaultArtifactPath,
  languageForPath,
} from 'src/components/CodePreview/artifactTree'
import CodePreview from 'src/components/CodePreview/CodePreview'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import { copyText } from 'src/lib/clipboard'

const sourceLabel = (source) => {
  if (source === 'git') return 'git 改动'
  if (source === 'manual') return '手动'
  if (source === 'vault') return '本地报告'
  if (source === 'workflow') return '工作流'
  return '声明'
}

const sourceShortLabel = (source) => {
  if (source === 'git') return 'git'
  if (source === 'manual') return '手动'
  if (source === 'vault') return '本地'
  if (source === 'workflow') return '流程'
  return '声明'
}

const iconForArtifact = (artifact) => {
  if (artifact.kind === 'report') return <FileText size={13} />
  if (artifact.kind === 'url') return <ExternalLink size={13} />
  return <FileCode2 size={13} />
}

const buildCompactTreeData = (nodes = []) =>
  nodes.map((node) => {
    if (node.isLeaf) {
      const artifact = node.artifact
      const unavailable = ['missing', 'unavailable'].includes(
        artifact.availability
      )
      return {
        key: node.key,
        isLeaf: true,
        artifact,
        title: (
          <span
            className={`task-artifact-node-compact${unavailable ? ' is-unavailable' : ''}`}
            title={displayArtifactPath(artifact.path)}
          >
            <span className="task-artifact-icon">
              {iconForArtifact(artifact)}
            </span>
            <span className="task-artifact-name">
              {artifact.label || node.title}
            </span>
            {unavailable && (
              <span className="task-artifact-missing-dot" title="文件不可用" />
            )}
            <span
              className={`task-artifact-source-pill is-${artifact.source || 'declared'}`}
            >
              {sourceShortLabel(artifact.source)}
            </span>
          </span>
        ),
      }
    }

    const segments =
      Array.isArray(node.segments) && node.segments.length
        ? node.segments
        : [node.title]

    return {
      key: node.key,
      selectable: false,
      isLeaf: false,
      title: (
        <span className="task-artifact-dir" title={segments.join('/')}>
          <Folder size={13} />
          <span className="task-artifact-dir-path">
            {segments.map((segment, index) => (
              <span key={`${node.key}:${index}`}>
                {index > 0 && <span className="task-artifact-dir-sep">/</span>}
                <span>{segment}</span>
              </span>
            ))}
          </span>
        </span>
      ),
      children: buildCompactTreeData(node.children),
    }
  })

const ArtifactExplorer = ({
  artifacts = [],
  selectedArtifact = null,
  onSelect,
  onOpenFullscreen,
  onRemove,
  content = '',
  contentLoading = false,
  contentError = null,
}) => {
  const [query, setQuery] = useState('')
  const [markdownMode, setMarkdownMode] = useState('rendered')
  const [wordWrap, setWordWrap] = useState(false)
  const [copiedKey, setCopiedKey] = useState(null)

  const filteredArtifacts = useMemo(
    () => filterArtifacts(artifacts, query),
    [artifacts, query]
  )
  const treeData = useMemo(
    () =>
      buildCompactTreeData(
        compactArtifactTree(buildArtifactTree(filteredArtifacts))
      ),
    [filteredArtifacts]
  )

  const isVault = Boolean(
    selectedArtifact &&
    (selectedArtifact.storageScope === 'vault' ||
      isVaultArtifactPath(selectedArtifact.path))
  )
  const displayPath = selectedArtifact
    ? displayArtifactPath(selectedArtifact.path)
    : ''
  const isMarkdown = Boolean(
    selectedArtifact &&
    (selectedArtifact.kind === 'report' || isMarkdownPath(displayPath))
  )
  const showSource = !isMarkdown || markdownMode === 'source'
  const selectedKey = selectedArtifact ? `file:${selectedArtifact.path}` : null
  const unavailable = Boolean(
    selectedArtifact &&
    ['missing', 'unavailable'].includes(selectedArtifact.availability)
  )
  const codeLanguage = selectedArtifact
    ? isMarkdownPath(displayPath)
      ? 'markdown'
      : languageForPath(displayPath) || 'plain'
    : 'plain'

  useEffect(() => {
    setMarkdownMode('rendered')
    setCopiedKey(null)
  }, [selectedArtifact?.id])

  const handleCopy = async (key, text) => {
    if (!text) return
    await copyText(text)
    setCopiedKey(key)
    setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current))
    }, 1500)
  }

  return (
    <Splitter className="artifact-explorer-splitter">
      <Splitter.Panel defaultSize="34%" min="22%" max="55%" collapsible>
        <div className="artifact-explorer-sidebar">
          <div className="artifact-explorer-search">
            <Input
              allowClear
              size="small"
              prefix={<Search size={13} />}
              placeholder="筛选产物路径或文件名"
              aria-label="筛选产物"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <span className="artifact-explorer-count">
              {filteredArtifacts.length}/{artifacts.length}
            </span>
          </div>
          <div className="artifact-explorer-tree-scroll">
            {filteredArtifacts.length === 0 ? (
              <p className="task-board-empty artifact-explorer-empty">
                没有匹配的产物文件。
              </p>
            ) : (
              <Tree
                className="task-artifact-tree is-compact"
                blockNode
                showLine={{ showLeafIcon: false }}
                defaultExpandAll
                selectedKeys={selectedKey ? [selectedKey] : []}
                treeData={treeData}
                onSelect={(_keys, info) => {
                  const node = info?.node
                  if (!node?.isLeaf || !node.artifact) return
                  onSelect?.(node.artifact)
                }}
              />
            )}
          </div>
        </div>
      </Splitter.Panel>
      <Splitter.Panel>
        <div className="artifact-preview-pane">
          {!selectedArtifact ? (
            <div className="artifact-preview-placeholder">
              从左侧选择一个产物文件即可预览
            </div>
          ) : (
            <>
              <div className="artifact-preview-header">
                <div className="artifact-preview-meta">
                  <code className="artifact-preview-path" title={displayPath}>
                    {displayPath}
                  </code>
                  <div className="artifact-preview-tags">
                    <Tag color={isVault ? 'purple' : 'default'}>
                      {isVault ? '本地产物空间' : '仓库文件'}
                    </Tag>
                    <Tag>{selectedArtifact.projectName || '未归属项目'}</Tag>
                    <Tag>{sourceLabel(selectedArtifact.source)}</Tag>
                    {!selectedArtifact.lastRunId && (
                      <Tag>
                        {selectedArtifact.source === 'manual'
                          ? '手动登记'
                          : '历史来源未记录'}
                      </Tag>
                    )}
                    {unavailable && <Tag color="warning">文件不可用</Tag>}
                  </div>
                </div>
                <div className="artifact-preview-actions">
                  {isMarkdown && (
                    <Segmented
                      size="small"
                      aria-label="Markdown 预览模式"
                      value={markdownMode}
                      onChange={setMarkdownMode}
                      options={[
                        { value: 'rendered', label: '渲染' },
                        { value: 'source', label: '源码' },
                      ]}
                    />
                  )}
                  {showSource && (
                    <Button
                      size="small"
                      type={wordWrap ? 'primary' : 'default'}
                      ghost={wordWrap}
                      icon={<WrapText size={13} />}
                      aria-pressed={wordWrap}
                      onClick={() => setWordWrap((value) => !value)}
                    >
                      换行
                    </Button>
                  )}
                  <Button
                    size="small"
                    icon={
                      copiedKey === 'path' ? (
                        <Check size={13} />
                      ) : (
                        <Copy size={13} />
                      )
                    }
                    onClick={() => void handleCopy('path', displayPath)}
                  >
                    {copiedKey === 'path' ? '已复制' : '复制路径'}
                  </Button>
                  <Button
                    size="small"
                    disabled={!content}
                    icon={
                      copiedKey === 'content' ? (
                        <Check size={13} />
                      ) : (
                        <Copy size={13} />
                      )
                    }
                    onClick={() => void handleCopy('content', content)}
                  >
                    {copiedKey === 'content' ? '已复制' : '复制内容'}
                  </Button>
                  <Button
                    size="small"
                    icon={<Maximize2 size={13} />}
                    onClick={() => onOpenFullscreen?.(selectedArtifact)}
                  >
                    全屏
                  </Button>
                  <Popconfirm
                    title="删除这条产物？"
                    okText="删除"
                    cancelText="取消"
                    onConfirm={() => onRemove?.(selectedArtifact)}
                  >
                    <Button size="small" danger type="text">
                      删除
                    </Button>
                  </Popconfirm>
                </div>
              </div>
              <div className="artifact-preview-body">
                {contentError ? (
                  <Alert
                    type="warning"
                    showIcon
                    title="读取产物失败"
                    description={contentError.message}
                  />
                ) : contentLoading && !content ? (
                  <p className="task-board-empty artifact-explorer-empty">
                    正在读取文件内容…
                  </p>
                ) : isMarkdown && markdownMode === 'rendered' ? (
                  <div className="artifact-preview-markdown">
                    <MarkdownDocument content={content} />
                  </div>
                ) : (
                  <CodePreview
                    content={content}
                    language={codeLanguage}
                    wordWrap={wordWrap}
                    maxHeight="520px"
                  />
                )}
              </div>
            </>
          )}
        </div>
      </Splitter.Panel>
    </Splitter>
  )
}

export default ArtifactExplorer
