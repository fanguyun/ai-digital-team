import { useEffect, useMemo, useRef, useState } from 'react'

import { useLazyQuery } from '@apollo/client'
import {
  Check,
  ChevronRight,
  Copy,
  FileText,
  Folder,
  FolderOpen,
  Lock,
  MessageSquarePlus,
  Quote,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import { tokenizeCodeByLine } from 'src/components/MarkdownDocument/codeHighlight'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'

import {
  PROJECT_CONTENT_SEARCH_QUERY,
  PROJECT_DIR_QUERY,
  PROJECT_FILE_QUERY,
} from './workbenchQueries'

const MAX_OPEN_TABS = 6

const formatSize = (bytes) => {
  if (bytes == null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const WorkbenchFilesTab = ({
  projectId,
  projectKey,
  onInsertFile,
  onSendPromptToChat,
  focusContentSearchNonce = 0,
  refreshNonce = 0,
}) => {
  const [searchMode, setSearchMode] = useState('filename')
  const [searchText, setSearchText] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [expandedDirs, setExpandedDirs] = useState({})
  const [childrenCache, setChildrenCache] = useState({})
  const [openFiles, setOpenFiles] = useState([])
  const [selectedPath, setSelectedPath] = useState('')
  const [mdMode, setMdMode] = useState('preview')
  const [copiedPath, setCopiedPath] = useState(false)
  const [selectedRange, setSelectedRange] = useState(null)
  const searchInputRef = useRef(null)
  const lineRefs = useRef({})

  useEffect(() => {
    if (focusContentSearchNonce <= 0) return
    setSearchMode('content')
    setTimeout(() => searchInputRef.current?.focus?.(), 0)
  }, [focusContentSearchNonce])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchText.trim())
    }, 220)
    return () => clearTimeout(timer)
  }, [searchText])

  // Reset local state when project changes
  useEffect(() => {
    setExpandedDirs({})
    setChildrenCache({})
    setOpenFiles([])
    setSelectedPath('')
    setSelectedRange(null)
  }, [projectId, projectKey])

  const { data, loading, error, refetch } = useQuery(PROJECT_DIR_QUERY, {
    variables: {
      projectId: projectId || undefined,
      projectKey: projectKey || undefined,
      dirPath: '',
      query:
        searchMode === 'filename' && debouncedQuery
          ? debouncedQuery
          : undefined,
    },
    skip: searchMode === 'content' && Boolean(debouncedQuery),
    fetchPolicy: 'cache-and-network',
  })

  const {
    data: grepData,
    loading: grepLoading,
    error: grepError,
  } = useQuery(PROJECT_CONTENT_SEARCH_QUERY, {
    variables: {
      projectId: projectId || undefined,
      projectKey: projectKey || undefined,
      query: debouncedQuery,
      limit: 60,
    },
    skip: searchMode !== 'content' || !debouncedQuery,
    fetchPolicy: 'cache-and-network',
  })

  const [loadSubdir] = useLazyQuery(PROJECT_DIR_QUERY, {
    fetchPolicy: 'network-only',
  })

  const {
    data: fileData,
    loading: fileLoading,
    error: fileError,
  } = useQuery(PROJECT_FILE_QUERY, {
    variables: {
      projectId: projectId || undefined,
      projectKey: projectKey || undefined,
      filePath: selectedPath,
    },
    skip: !selectedPath,
    fetchPolicy: 'cache-and-network',
  })

  const entries = data?.projectDirectoryEntries || []
  const grepHits = grepData?.projectContentSearch || []
  const activeFile = fileData?.projectFileContent || null

  // Silently refresh directory tree when parent run completes
  useEffect(() => {
    if (refreshNonce <= 0) return
    setChildrenCache({})
    void refetch()
  }, [refreshNonce, refetch])

  const codeTokenLines = useMemo(() => {
    if (!activeFile || activeFile.binary) return []
    if (activeFile.language === 'markdown' && mdMode === 'preview') return []
    return tokenizeCodeByLine(activeFile.content, activeFile.language)
  }, [activeFile, mdMode])

  const openFile = (filePath, focusLine = null) => {
    if (!filePath) return
    setOpenFiles((prev) => {
      const next = prev.includes(filePath) ? prev : [...prev, filePath]
      return next.slice(-MAX_OPEN_TABS)
    })
    setSelectedPath(filePath)
    setMdMode(focusLine ? 'source' : 'preview')
    if (focusLine && focusLine > 0) {
      setSelectedRange({ start: focusLine, end: focusLine })
      setTimeout(() => {
        lineRefs.current[focusLine]?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'center',
        })
      }, 60)
    } else {
      setSelectedRange(null)
    }
  }

  const closeFileTab = (filePath) => {
    setOpenFiles((prev) => {
      const next = prev.filter((item) => item !== filePath)
      if (selectedPath === filePath) {
        setSelectedPath(next[next.length - 1] || '')
        setSelectedRange(null)
      }
      return next
    })
  }

  const toggleDir = async (dirPath) => {
    const willOpen = !expandedDirs[dirPath]
    setExpandedDirs((prev) => ({ ...prev, [dirPath]: willOpen }))
    if (willOpen && !childrenCache[dirPath]) {
      const result = await loadSubdir({
        variables: {
          projectId: projectId || undefined,
          projectKey: projectKey || undefined,
          dirPath,
        },
      })
      if (result.data?.projectDirectoryEntries) {
        setChildrenCache((prev) => ({
          ...prev,
          [dirPath]: result.data.projectDirectoryEntries,
        }))
      }
    }
  }

  const handleRefresh = () => {
    setChildrenCache({})
    setExpandedDirs({})
    void refetch()
  }

  const handleCopyPath = () => {
    const target = activeFile?.absolutePath || activeFile?.path
    if (!target) return
    navigator.clipboard?.writeText(target).catch(() => {})
    setCopiedPath(true)
    setTimeout(() => setCopiedPath(false), 1500)
  }

  const handleLineClick = (lineNo, shiftKey) => {
    if (shiftKey && selectedRange) {
      const start = Math.min(selectedRange.start, lineNo)
      const end = Math.max(selectedRange.end, lineNo)
      setSelectedRange({ start, end })
      return
    }
    if (
      selectedRange &&
      selectedRange.start === lineNo &&
      selectedRange.end === lineNo
    ) {
      setSelectedRange(null)
      return
    }
    setSelectedRange({ start: lineNo, end: lineNo })
  }

  const handleCiteLines = () => {
    if (!activeFile || !selectedRange || !onSendPromptToChat) return
    const allLines = String(activeFile.content || '').split('\n')
    const start = Math.max(1, selectedRange.start)
    const end = Math.min(allLines.length, selectedRange.end)
    const snippet = allLines.slice(start - 1, end).join('\n')
    const rangeLabel = start === end ? `L${start}` : `L${start}-L${end}`
    const lang = activeFile.language === 'markdown' ? 'md' : activeFile.language
    const fence = snippet.includes('```') ? '````' : '```'
    onSendPromptToChat(
      `请结合 \`${activeFile.path}:${rangeLabel}\`：\n${fence}${lang || 'text'}\n${snippet}\n${fence}\n\n`
    )
  }

  const renderEntries = (list, depth = 0) =>
    list.map((entry) => {
      const isDir = entry.kind === 'dir'
      const isExpanded = Boolean(expandedDirs[entry.path])
      const isSelected = !isDir && selectedPath === entry.path
      const children = childrenCache[entry.path] || []

      return (
        <div key={entry.path}>
          <button
            type="button"
            className={`wb-tree-row${isSelected ? ' is-selected' : ''}${entry.sensitive ? ' is-sensitive' : ''}`}
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            title={entry.path}
            onClick={() => {
              if (isDir) {
                void toggleDir(entry.path)
              } else if (!entry.sensitive) {
                openFile(entry.path)
              }
            }}
          >
            {isDir ? (
              <>
                <ChevronRight
                  size={12}
                  aria-hidden="true"
                  className={`wb-tree-chevron${isExpanded ? ' is-open' : ''}`}
                />
                {isExpanded ? (
                  <FolderOpen size={13} aria-hidden="true" />
                ) : (
                  <Folder size={13} aria-hidden="true" />
                )}
              </>
            ) : (
              <>
                <span className="wb-tree-spacer" aria-hidden="true" />
                {entry.sensitive ? (
                  <Lock size={12} aria-hidden="true" />
                ) : (
                  <FileText size={12} aria-hidden="true" />
                )}
              </>
            )}
            <span className="wb-tree-name">
              {searchMode === 'filename' && debouncedQuery
                ? entry.path
                : entry.name}
            </span>
            {entry.gitStatus && (
              <span
                className={`wb-git-badge is-${entry.gitStatus === '?' ? 'u' : entry.gitStatus.toLowerCase()}`}
              >
                {entry.gitStatus}
              </span>
            )}
          </button>
          {isDir &&
            isExpanded &&
            !(searchMode === 'filename' && debouncedQuery) &&
            children.length > 0 && (
              <div>{renderEntries(children, depth + 1)}</div>
            )}
        </div>
      )
    })

  const rangeLabel = selectedRange
    ? selectedRange.start === selectedRange.end
      ? `L${selectedRange.start}`
      : `L${selectedRange.start}-L${selectedRange.end}`
    : ''

  return (
    <div className="wb-tab-panel">
      <div className="wb-toolbar">
        <div className="wb-search-mode" role="group" aria-label="搜索模式">
          <button
            type="button"
            className={searchMode === 'filename' ? 'is-active' : ''}
            aria-pressed={searchMode === 'filename'}
            onClick={() => setSearchMode('filename')}
          >
            文件名
          </button>
          <button
            type="button"
            className={searchMode === 'content' ? 'is-active' : ''}
            aria-pressed={searchMode === 'content'}
            onClick={() => setSearchMode('content')}
          >
            搜代码
          </button>
        </div>
        <div className="wb-search-box">
          <Search size={12} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            aria-label={
              searchMode === 'content' ? '搜索代码内容' : '搜索项目文件'
            }
            placeholder={
              searchMode === 'content' ? '全文搜代码…' : '搜索文件名…'
            }
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          {searchText && (
            <button
              type="button"
              className="wb-icon-btn"
              aria-label="清空搜索"
              onClick={() => setSearchText('')}
            >
              <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="button"
          className="wb-icon-btn"
          aria-label="刷新目录"
          title="刷新目录"
          onClick={handleRefresh}
        >
          <RefreshCw size={13} aria-hidden="true" />
        </button>
      </div>

      <div className={`wb-files-split${selectedPath ? ' has-preview' : ''}`}>
        <div className="wb-file-tree" role="tree" aria-label="项目目录树">
          {searchMode === 'content' && debouncedQuery ? (
            grepLoading && grepHits.length === 0 ? (
              <div className="wb-empty">正在搜索代码内容…</div>
            ) : grepError ? (
              <div className="wb-empty is-error">{grepError.message}</div>
            ) : grepHits.length === 0 ? (
              <div className="wb-empty">未找到匹配的代码行</div>
            ) : (
              <div className="wb-grep-list">
                {grepHits.map((hit, idx) => (
                  <button
                    key={`${hit.path}:${hit.line}:${idx}`}
                    type="button"
                    className={`wb-grep-hit${selectedPath === hit.path && selectedRange?.start === hit.line ? ' is-selected' : ''}`}
                    onClick={() => openFile(hit.path, hit.line)}
                  >
                    <div className="wb-grep-hit-head">
                      <span>{hit.path}</span>
                      <code>:{hit.line}</code>
                    </div>
                    <div className="wb-grep-hit-text">{hit.text}</div>
                  </button>
                ))}
              </div>
            )
          ) : loading && entries.length === 0 ? (
            <div className="wb-empty">正在读取项目目录…</div>
          ) : error ? (
            <div className="wb-empty is-error">{error.message}</div>
          ) : entries.length === 0 ? (
            <div className="wb-empty">
              {debouncedQuery ? '没有匹配的文件' : '目录为空'}
            </div>
          ) : (
            renderEntries(entries)
          )}
        </div>

        {selectedPath && (
          <div className="wb-preview-pane">
            {openFiles.length > 1 && (
              <div
                className="wb-open-tabs"
                role="tablist"
                aria-label="已打开文件"
              >
                {openFiles.map((filePath) => {
                  const name = filePath.split('/').pop()
                  const isActive = filePath === selectedPath
                  return (
                    <div
                      key={filePath}
                      className={`wb-open-tab${isActive ? ' is-active' : ''}`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className="wb-open-tab-btn"
                        title={filePath}
                        onClick={() => openFile(filePath)}
                      >
                        {name}
                      </button>
                      <button
                        type="button"
                        className="wb-open-tab-close"
                        aria-label={`关闭标签 ${name}`}
                        onClick={() => closeFileTab(filePath)}
                      >
                        <X size={10} aria-hidden="true" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="wb-preview-head">
              <div className="wb-preview-meta">
                <strong title={selectedPath}>
                  {activeFile?.name || selectedPath.split('/').pop()}
                </strong>
                {activeFile && (
                  <span>
                    {activeFile.lineCount} 行 · {formatSize(activeFile.size)}
                  </span>
                )}
              </div>
              <div className="wb-preview-actions">
                {activeFile?.language === 'markdown' && (
                  <button
                    type="button"
                    className="wb-chip-btn"
                    onClick={() => {
                      setMdMode((prev) =>
                        prev === 'preview' ? 'source' : 'preview'
                      )
                      setSelectedRange(null)
                    }}
                  >
                    {mdMode === 'preview' ? '源码' : '渲染'}
                  </button>
                )}
                {selectedRange && onSendPromptToChat && activeFile && (
                  <button
                    type="button"
                    className="wb-chip-btn is-primary"
                    onClick={handleCiteLines}
                  >
                    <Quote size={11} aria-hidden="true" />
                    <span>引用 {rangeLabel}</span>
                  </button>
                )}
                {activeFile && onInsertFile && (
                  <button
                    type="button"
                    className="wb-chip-btn"
                    onClick={() =>
                      onInsertFile({
                        name: activeFile.name,
                        path: activeFile.absolutePath,
                      })
                    }
                  >
                    <MessageSquarePlus size={12} aria-hidden="true" />
                    <span>引用文件</span>
                  </button>
                )}
                <button
                  type="button"
                  className="wb-icon-btn"
                  aria-label="复制文件路径"
                  title="复制文件路径"
                  onClick={handleCopyPath}
                >
                  {copiedPath ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="wb-icon-btn"
                  aria-label="关闭文件预览"
                  onClick={() => closeFileTab(selectedPath)}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="wb-preview-body">
              {fileLoading && !activeFile ? (
                <div className="wb-empty">正在读取文件内容…</div>
              ) : fileError ? (
                <div className="wb-empty is-error">{fileError.message}</div>
              ) : activeFile?.binary ? (
                <div className="wb-empty">
                  二进制文件（{formatSize(activeFile.size)}），不支持文本预览。
                </div>
              ) : activeFile ? (
                <>
                  {activeFile.truncated && (
                    <div className="wb-notice">
                      文件超过 512KB，仅展示前部内容。
                    </div>
                  )}
                  {activeFile.language === 'markdown' &&
                  mdMode === 'preview' ? (
                    <MarkdownDocument
                      toggle={false}
                      content={activeFile.content}
                    />
                  ) : (
                    <div className="wb-code-lines" role="list">
                      {codeTokenLines.map((tokens, idx) => {
                        const lineNo = idx + 1
                        const isSelected = Boolean(
                          selectedRange &&
                          lineNo >= selectedRange.start &&
                          lineNo <= selectedRange.end
                        )
                        return (
                          <div
                            key={lineNo}
                            ref={(el) => {
                              lineRefs.current[lineNo] = el
                            }}
                            className={`wb-code-row${isSelected ? ' is-selected' : ''}`}
                          >
                            <button
                              type="button"
                              className="wb-code-gutter"
                              aria-label={`选择第 ${lineNo} 行`}
                              aria-pressed={isSelected}
                              title="点击选行，Shift+点击选区间"
                              onClick={(event) =>
                                handleLineClick(lineNo, event.shiftKey)
                              }
                            >
                              {lineNo}
                            </button>
                            <code className="wb-code-text">
                              {tokens.length === 0
                                ? ' '
                                : tokens.map((tok, tokIdx) =>
                                    tok.type === 'plain' ? (
                                      tok.text
                                    ) : (
                                      <span
                                        key={tokIdx}
                                        className={`md-tok-${tok.type}`}
                                      >
                                        {tok.text}
                                      </span>
                                    )
                                  )}
                            </code>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default WorkbenchFilesTab
