import { useEffect, useState } from 'react'

import {
  ChevronDown,
  GitBranch,
  GitCommitHorizontal,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'

import {
  COMMIT_WORKBENCH_CHANGES_MUTATION,
  PROJECT_GIT_DIFF_QUERY,
  PROJECT_GIT_STATUS_QUERY,
  STAGE_WORKBENCH_FILES_MUTATION,
} from './workbenchQueries'

const wrapDiffMarkdown = (diffText) => {
  const fence = diffText.includes('```') ? '````' : '```'
  return `${fence}diff\n${diffText}\n${fence}`
}

const WorkbenchGitTab = ({
  projectId,
  projectKey,
  onSendPromptToChat,
  refreshNonce = 0,
}) => {
  const [selectedTarget, setSelectedTarget] = useState(null)
  const [commitsExpanded, setCommitsExpanded] = useState(false)
  const [commitMessage, setCommitMessage] = useState('')
  const [confirmingCommit, setConfirmingCommit] = useState(false)
  const [gitFeedback, setGitFeedback] = useState(null)

  useEffect(() => {
    setSelectedTarget(null)
    setConfirmingCommit(false)
    setGitFeedback(null)
  }, [projectId, projectKey])

  const { data, loading, error, refetch } = useQuery(PROJECT_GIT_STATUS_QUERY, {
    variables: {
      projectId: projectId || undefined,
      projectKey: projectKey || undefined,
    },
    fetchPolicy: 'cache-and-network',
  })

  const [stageFilesMutation, { loading: staging }] = useMutation(
    STAGE_WORKBENCH_FILES_MUTATION
  )
  const [commitChangesMutation, { loading: committing }] = useMutation(
    COMMIT_WORKBENCH_CHANGES_MUTATION
  )

  const status = data?.projectGitStatus || null
  const files = status?.files || []
  const commits = status?.commits || []
  const stagedCount = files.filter((f) => f.staged).length

  // Silently refresh git status when parent run completes
  useEffect(() => {
    if (refreshNonce <= 0) return
    void refetch()
  }, [refreshNonce, refetch])

  const {
    data: diffData,
    loading: diffLoading,
    error: diffError,
  } = useQuery(PROJECT_GIT_DIFF_QUERY, {
    variables: {
      projectId: projectId || undefined,
      projectKey: projectKey || undefined,
      filePath: selectedTarget?.kind === 'file' ? selectedTarget.path : null,
      staged:
        selectedTarget?.kind === 'file'
          ? Boolean(selectedTarget.staged)
          : false,
      commitHash:
        selectedTarget?.kind === 'commit' ? selectedTarget.hash : null,
    },
    skip: !selectedTarget,
    fetchPolicy: 'cache-and-network',
  })

  const activeDiff = diffData?.projectGitDiff || null

  const handleStageToggle = async (filePaths, unstage) => {
    setGitFeedback(null)
    try {
      await stageFilesMutation({
        variables: {
          projectId: projectId || undefined,
          projectKey: projectKey || undefined,
          filePaths,
          unstage,
        },
      })
      await refetch()
    } catch (err) {
      setGitFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : '暂存操作失败',
      })
    }
  }

  const handleConfirmCommit = async () => {
    const message = commitMessage.trim()
    if (!message || committing) return
    setGitFeedback(null)
    try {
      const res = await commitChangesMutation({
        variables: {
          projectId: projectId || undefined,
          projectKey: projectKey || undefined,
          message,
        },
      })
      const result = res.data?.commitWorkbenchChanges
      setCommitMessage('')
      setConfirmingCommit(false)
      setSelectedTarget(null)
      setGitFeedback({
        tone: 'ok',
        text: result?.summary || '已完成本地提交（未自动推送）。',
      })
      await refetch()
    } catch (err) {
      setConfirmingCommit(false)
      setGitFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : '本地提交失败',
      })
    }
  }

  const buildReviewPrompt = () => {
    const fileList = files
      .slice(0, 12)
      .map(
        (f) =>
          `- ${f.untracked ? '??' : f.indexStatus + f.worktreeStatus} ${f.path}`
      )
      .join('\n')
    return `请帮我审查当前分支「${status?.branch || 'HEAD'}」的未提交变更，重点检查潜在 Bug、安全隐患与可简化之处：\n${fileList || '（请直接运行 git diff 查看）'}`
  }

  const buildCommitMsgPrompt = (stagedFiles) => {
    const list = stagedFiles
      .slice(0, 15)
      .map((f) => `- ${f.indexStatus || 'M'} ${f.path}`)
      .join('\n')
    const more =
      stagedFiles.length > 15
        ? `\n- ...共 ${stagedFiles.length} 个已暂存文件`
        : ''
    return [
      `请使用本地 git-commit-message skill（~/.gemini/config/skills/git-commit-message/SKILL.md），查看当前仓库（分支 ${status?.branch || 'HEAD'}）暂存区 diff（git diff --cached），生成可直接使用的 Conventional Commits 中文提交说明。`,
      '要求：仅基于已暂存改动生成，不要执行 git add 或 git commit，将最终 commit message 放在单个代码块中便于复制。',
      list ? `当前已暂存文件：\n${list}${more}` : '',
    ]
      .filter(Boolean)
      .join('\n\n')
  }

  const handleGenerateCommitMessage = () => {
    if (!onSendPromptToChat) return
    const stagedFiles = files.filter((f) => f.staged)
    if (stagedFiles.length > 0) {
      setGitFeedback(null)
      onSendPromptToChat(buildCommitMsgPrompt(stagedFiles))
      return
    }
    if (files.length === 0) {
      setGitFeedback({
        tone: 'info',
        text: '当前工作区没有未提交改动，无需生成提交说明。',
      })
      return
    }
    setGitFeedback({
      tone: 'info',
      action: 'stage-and-generate',
      text: '暂存区为空：git-commit-message 仅基于已暂存改动（git diff --cached）生成说明，请先暂存文件。',
    })
  }

  const handleStageAllAndGenerate = async () => {
    if (!onSendPromptToChat || staging) return
    try {
      await stageFilesMutation({
        variables: {
          projectId: projectId || undefined,
          projectKey: projectKey || undefined,
          filePaths: [],
          unstage: false,
        },
      })
      const refreshed = await refetch()
      const refreshedFiles = refreshed?.data?.projectGitStatus?.files || []
      const nextStaged =
        refreshedFiles.length > 0
          ? refreshedFiles.filter((f) => f.staged)
          : files.map((f) => ({ ...f, staged: true }))
      setGitFeedback(null)
      onSendPromptToChat(buildCommitMsgPrompt(nextStaged))
    } catch (err) {
      setGitFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : '暂存操作失败',
      })
    }
  }

  return (
    <div className="wb-tab-panel">
      <div className="wb-toolbar">
        <div className="wb-git-branch">
          <GitBranch size={13} aria-hidden="true" />
          <strong>{status?.branch || '未检测到仓库'}</strong>
          {status && (status.ahead > 0 || status.behind > 0) && (
            <span className="wb-git-sync">
              ↑{status.ahead} ↓{status.behind}
            </span>
          )}
        </div>
        <button
          type="button"
          className="wb-icon-btn"
          aria-label="刷新 Git 状态"
          title="刷新 Git 状态"
          onClick={() => void refetch()}
        >
          <RefreshCw size={13} aria-hidden="true" />
        </button>
      </div>

      {onSendPromptToChat && status?.valid && (
        <div className="wb-quick-row">
          <button
            type="button"
            className="wb-chip-btn"
            onClick={() => onSendPromptToChat(buildReviewPrompt())}
          >
            <MessageSquare size={12} aria-hidden="true" />
            <span>让 Agent 审查变更</span>
          </button>
          <button
            type="button"
            className="wb-chip-btn"
            onClick={handleGenerateCommitMessage}
          >
            <span>生成提交说明</span>
          </button>
        </div>
      )}

      {gitFeedback && (
        <div
          className={`wb-notice${gitFeedback.tone === 'error' ? ' is-error' : ''}`}
          role="status"
        >
          <span>{gitFeedback.text}</span>
          {gitFeedback.action === 'stage-and-generate' && (
            <button
              type="button"
              className="wb-chip-btn wb-notice-action"
              disabled={staging}
              onClick={() => void handleStageAllAndGenerate()}
            >
              全部暂存并生成
            </button>
          )}
        </div>
      )}

      <div className="wb-git-scroll">
        {loading && !status ? (
          <div className="wb-empty">正在读取 Git 状态…</div>
        ) : error ? (
          <div className="wb-empty is-error">{error.message}</div>
        ) : !status?.valid ? (
          <div className="wb-empty">
            {status?.error || '当前目录不是有效的 Git 仓库'}
          </div>
        ) : (
          <>
            <div className="wb-section-head">
              <span>工作区变更（{files.length}）</span>
              {files.length > 0 && (
                <div className="wb-preview-actions">
                  {stagedCount < files.length && (
                    <button
                      type="button"
                      className="wb-chip-btn"
                      disabled={staging}
                      onClick={() => void handleStageToggle([], false)}
                    >
                      全部暂存
                    </button>
                  )}
                  {stagedCount > 0 && (
                    <button
                      type="button"
                      className="wb-chip-btn"
                      disabled={staging}
                      onClick={() => void handleStageToggle([], true)}
                    >
                      取消暂存
                    </button>
                  )}
                </div>
              )}
            </div>
            {files.length === 0 ? (
              <div className="wb-empty">工作区干净，没有未提交改动。</div>
            ) : (
              <div className="wb-git-list">
                {files.map((file) => {
                  const key = `${file.staged ? 's' : 'w'}:${file.path}`
                  const isSelected =
                    selectedTarget?.kind === 'file' &&
                    selectedTarget.path === file.path &&
                    Boolean(selectedTarget.staged) === Boolean(file.staged)
                  const badge = file.untracked
                    ? '?'
                    : file.staged
                      ? file.indexStatus
                      : file.worktreeStatus || 'M'

                  return (
                    <div
                      key={key}
                      className={`wb-git-item-row${isSelected ? ' is-selected' : ''}`}
                    >
                      <button
                        type="button"
                        className="wb-git-item"
                        title={file.path}
                        onClick={() =>
                          setSelectedTarget({
                            kind: 'file',
                            path: file.path,
                            staged: file.staged,
                          })
                        }
                      >
                        <span className="wb-git-item-path">{file.path}</span>
                        {file.staged && (
                          <span className="wb-git-stage-tag">已暂存</span>
                        )}
                        <span
                          className={`wb-git-badge is-${badge === '?' ? 'u' : badge.toLowerCase()}`}
                        >
                          {badge}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="wb-icon-btn"
                        disabled={staging}
                        aria-label={
                          file.staged
                            ? `取消暂存 ${file.path}`
                            : `暂存 ${file.path}`
                        }
                        title={file.staged ? '取消暂存' : '暂存'}
                        onClick={() =>
                          void handleStageToggle([file.path], file.staged)
                        }
                      >
                        {file.staged ? (
                          <Minus size={12} aria-hidden="true" />
                        ) : (
                          <Plus size={12} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {stagedCount > 0 && (
              <div className="wb-git-commit-box">
                <input
                  type="text"
                  aria-label="本地提交说明"
                  placeholder="输入本次本地提交说明…"
                  value={commitMessage}
                  disabled={committing}
                  onChange={(event) => {
                    setCommitMessage(event.target.value)
                    if (confirmingCommit) setConfirmingCommit(false)
                  }}
                />
                {!confirmingCommit ? (
                  <button
                    type="button"
                    className="wb-chip-btn is-primary"
                    disabled={!commitMessage.trim() || committing}
                    onClick={() => setConfirmingCommit(true)}
                  >
                    本地提交（{stagedCount} 个文件）
                  </button>
                ) : (
                  <div className="wb-confirm-actions">
                    <span className="wb-git-commit-hint">
                      仅执行本地 commit，不会自动 push
                    </span>
                    <button
                      type="button"
                      className="wb-chip-btn is-primary"
                      disabled={committing}
                      onClick={() => void handleConfirmCommit()}
                    >
                      确认仅本地提交
                    </button>
                    <button
                      type="button"
                      className="wb-chip-btn"
                      onClick={() => setConfirmingCommit(false)}
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            )}

            {commits.length > 0 && (
              <div className="wb-commits-section">
                <button
                  type="button"
                  className="wb-section-toggle"
                  aria-expanded={commitsExpanded}
                  onClick={() => setCommitsExpanded((prev) => !prev)}
                >
                  <GitCommitHorizontal size={13} aria-hidden="true" />
                  <span>最近提交（{commits.length}）</span>
                  <ChevronDown
                    size={13}
                    aria-hidden="true"
                    style={{
                      marginLeft: 'auto',
                      transform: commitsExpanded ? 'rotate(180deg)' : 'none',
                    }}
                  />
                </button>
                {commitsExpanded && (
                  <div className="wb-git-list">
                    {commits.map((commit) => {
                      const isSelected =
                        selectedTarget?.kind === 'commit' &&
                        selectedTarget.hash === commit.hash
                      return (
                        <button
                          key={commit.hash}
                          type="button"
                          className={`wb-git-item is-commit${isSelected ? ' is-selected' : ''}`}
                          onClick={() =>
                            setSelectedTarget({
                              kind: 'commit',
                              hash: commit.hash,
                            })
                          }
                        >
                          <code className="wb-commit-hash">
                            {commit.shortHash}
                          </code>
                          <span className="wb-git-item-path">
                            {commit.subject}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {selectedTarget && (
              <div className="wb-diff-box">
                <div className="wb-preview-head">
                  <div className="wb-preview-meta">
                    <strong>{activeDiff?.title || 'Diff 预览'}</strong>
                    {activeDiff && (
                      <span>
                        +{activeDiff.added} / -{activeDiff.removed}
                      </span>
                    )}
                  </div>
                </div>
                <div className="wb-diff-body">
                  {diffLoading && !activeDiff ? (
                    <div className="wb-empty">正在加载 Diff…</div>
                  ) : diffError ? (
                    <div className="wb-empty is-error">{diffError.message}</div>
                  ) : activeDiff?.diff ? (
                    <>
                      {activeDiff.truncated && (
                        <div className="wb-notice">
                          Diff 内容较大，仅展示前 160KB。
                        </div>
                      )}
                      <MarkdownDocument
                        toggle={false}
                        content={wrapDiffMarkdown(activeDiff.diff)}
                      />
                    </>
                  ) : (
                    <div className="wb-empty">没有可展示的文本差异。</div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default WorkbenchGitTab
