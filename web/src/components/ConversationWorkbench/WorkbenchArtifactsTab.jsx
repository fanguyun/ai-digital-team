import { useState } from 'react'

import {
  BookmarkPlus,
  BookOpen,
  Check,
  Copy,
  FileText,
  Globe,
  X,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import {
  isMarkdownPath,
  languageForPath,
} from 'src/components/CodePreview/artifactTree'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'

import {
  PROJECT_FILE_QUERY,
  WORKBENCH_ARTIFACT_CONTENT_QUERY,
  WORKBENCH_EVIDENCE_CONTENT_QUERY,
  WORKBENCH_KNOWLEDGE_CONTENT_QUERY,
  WORKBENCH_KNOWLEDGE_QUERY,
  WORKBENCH_PLAN_CONTENT_QUERY,
} from './workbenchQueries'

const wrapCode = (content, language) => {
  const fence = content.includes('```') ? '````' : '```'
  return `${fence}${language || 'text'}\n${content}\n${fence}`
}

const WorkbenchArtifactsTab = ({
  artifacts = [],
  selectedArtifact,
  onSelectArtifact,
  projectId,
  projectKey,
  runId,
  taskId,
  onSaveKnowledge,
  onPreviewHtml,
}) => {
  const [viewMode, setViewMode] = useState('preview')
  const [copied, setCopied] = useState(false)

  const { data: kbListData } = useQuery(WORKBENCH_KNOWLEDGE_QUERY, {
    variables: { projectKey: projectKey || undefined },
    fetchPolicy: 'cache-and-network',
  })

  const kbNotes = kbListData?.localKnowledgeNotes || []
  const active = selectedArtifact || null

  const { data: artifactData, loading: artifactLoading } = useQuery(
    WORKBENCH_ARTIFACT_CONTENT_QUERY,
    {
      variables: { id: active?.id },
      skip: active?.kind !== 'artifact' || !active?.id,
      fetchPolicy: 'cache-first',
    }
  )

  const { data: planData, loading: planLoading } = useQuery(
    WORKBENCH_PLAN_CONTENT_QUERY,
    {
      variables: { taskId: active?.taskId || taskId },
      skip: active?.kind !== 'plan' || !(active?.taskId || taskId),
      fetchPolicy: 'cache-first',
    }
  )

  const { data: evidenceData, loading: evidenceLoading } = useQuery(
    WORKBENCH_EVIDENCE_CONTENT_QUERY,
    {
      variables: { runId: active?.runId || runId, path: active?.path },
      skip:
        active?.kind !== 'evidence' ||
        !(active?.runId || runId) ||
        !active?.path,
      fetchPolicy: 'cache-first',
    }
  )

  const { data: fileData, loading: fileLoading } = useQuery(
    PROJECT_FILE_QUERY,
    {
      variables: {
        projectId: projectId || undefined,
        projectKey: projectKey || undefined,
        filePath: active?.path,
      },
      skip: active?.kind !== 'file' || !active?.path,
      fetchPolicy: 'cache-first',
    }
  )

  const { data: kbContentData, loading: kbLoading } = useQuery(
    WORKBENCH_KNOWLEDGE_CONTENT_QUERY,
    {
      variables: { path: active?.path },
      skip: active?.kind !== 'knowledge' || !active?.path,
      fetchPolicy: 'cache-first',
    }
  )

  const isLoading =
    active?.kind === 'artifact'
      ? artifactLoading
      : active?.kind === 'plan'
        ? planLoading
        : active?.kind === 'evidence'
          ? evidenceLoading
          : active?.kind === 'file'
            ? fileLoading
            : active?.kind === 'knowledge'
              ? kbLoading
              : false

  const content =
    active?.kind === 'artifact'
      ? artifactData?.taskArtifactContent || ''
      : active?.kind === 'plan'
        ? planData?.taskPlanContent || ''
        : active?.kind === 'evidence'
          ? evidenceData?.taskRunEvidenceContent || ''
          : active?.kind === 'file'
            ? fileData?.projectFileContent?.content || ''
            : active?.kind === 'knowledge'
              ? kbContentData?.localKnowledgeNoteContent || ''
              : ''

  const activeIsMarkdown =
    active?.kind === 'knowledge' || isMarkdownPath(active?.path || '')
  const activeIsHtml = /\.html?$/i.test(String(active?.path || ''))

  const handleCopy = () => {
    if (!content) return
    navigator.clipboard?.writeText(content).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="wb-tab-panel">
      <div className="wb-git-scroll">
        <div className="wb-section-head">
          <span>交付物与证据</span>
          <span>{artifacts.length} 项</span>
        </div>

        {artifacts.length === 0 ? (
          <div className="wb-empty">当前线程暂无交付物或证据文件。</div>
        ) : (
          <div className="wb-git-list">
            {artifacts.map((item) => {
              const isSelected =
                active?.kind === item.kind && active?.path === item.path
              return (
                <button
                  key={`${item.kind}-${item.id || item.path}`}
                  type="button"
                  className={`wb-git-item${isSelected ? ' is-selected' : ''}`}
                  title={item.path}
                  onClick={() => {
                    onSelectArtifact?.(item)
                    setViewMode('preview')
                  }}
                >
                  <FileText size={12} aria-hidden="true" />
                  <span className="wb-git-item-path">{item.label}</span>
                  <span className="wb-git-stage-tag">
                    {item.kind === 'plan'
                      ? '方案'
                      : item.kind === 'artifact'
                        ? '产物'
                        : item.kind === 'file'
                          ? '文件'
                          : '证据'}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {kbNotes.length > 0 && (
          <>
            <div className="wb-section-head" style={{ marginTop: 12 }}>
              <span>关联知识笔记</span>
              <span>{kbNotes.length} 篇</span>
            </div>
            <div className="wb-git-list">
              {kbNotes.slice(0, 8).map((note) => {
                const isSelected =
                  active?.kind === 'knowledge' && active?.path === note.path
                return (
                  <button
                    key={note.id}
                    type="button"
                    className={`wb-git-item${isSelected ? ' is-selected' : ''}`}
                    title={note.title}
                    onClick={() => {
                      onSelectArtifact?.({
                        kind: 'knowledge',
                        id: note.id,
                        path: note.path,
                        label: note.title,
                      })
                      setViewMode('preview')
                    }}
                  >
                    <BookOpen size={12} aria-hidden="true" />
                    <span className="wb-git-item-path">{note.title}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {active && (
          <div className="wb-diff-box">
            <div className="wb-preview-head">
              <div className="wb-preview-meta">
                <strong title={active.path}>{active.label}</strong>
              </div>
              <div className="wb-preview-actions">
                {activeIsHtml && content && onPreviewHtml && (
                  <button
                    type="button"
                    className="wb-chip-btn"
                    onClick={() =>
                      onPreviewHtml({ title: active.label, html: content })
                    }
                  >
                    <Globe size={11} aria-hidden="true" />
                    <span>在浏览器预览</span>
                  </button>
                )}
                {activeIsMarkdown && (
                  <button
                    type="button"
                    className="wb-chip-btn"
                    onClick={() =>
                      setViewMode((prev) =>
                        prev === 'preview' ? 'source' : 'preview'
                      )
                    }
                  >
                    {viewMode === 'preview' ? '原文' : '渲染'}
                  </button>
                )}
                {content && (
                  <button
                    type="button"
                    className="wb-icon-btn"
                    aria-label="复制交付物内容"
                    onClick={handleCopy}
                  >
                    {copied ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                  </button>
                )}
                {content && onSaveKnowledge && active.kind !== 'knowledge' && (
                  <button
                    type="button"
                    className="wb-icon-btn"
                    aria-label="沉淀为知识"
                    title="沉淀为知识"
                    onClick={() =>
                      onSaveKnowledge({
                        title: active.label,
                        content,
                        sourceType: active.kind || 'artifact',
                        sourceRef: active.path,
                      })
                    }
                  >
                    <BookmarkPlus size={12} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="wb-icon-btn"
                  aria-label="关闭交付物预览"
                  onClick={() => onSelectArtifact?.(null)}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="wb-preview-body">
              {isLoading && !content ? (
                <div className="wb-empty">正在读取内容…</div>
              ) : !content ? (
                <div className="wb-empty">暂无可预览内容。</div>
              ) : activeIsMarkdown && viewMode === 'preview' ? (
                <MarkdownDocument content={content} toggle={false} />
              ) : (
                <MarkdownDocument
                  content={wrapCode(
                    content,
                    activeIsMarkdown ? 'md' : languageForPath(active.path)
                  )}
                  toggle={false}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default WorkbenchArtifactsTab
