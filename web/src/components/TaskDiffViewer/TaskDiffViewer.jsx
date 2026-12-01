import { useEffect, useState } from 'react'

import { Alert, Button, Flex, Tag } from 'antd'
import { Check, Copy, FileDiff, GitBranch, RefreshCw } from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import { copyText } from 'src/lib/clipboard'

const TASK_WORKTREE_DIFF = gql`
  query TaskWorktreeDiff($taskId: ID!) {
    taskWorktreeDiff(taskId: $taskId) {
      taskId
      projectName
      repoPath
      baseBranch
      baseCommit
      branchName
      worktreePath
      worktreeStatus
      totalFiles
      totalAdded
      totalRemoved
      files {
        path
        status
        added
        removed
        isBinary
        truncated
        patch
      }
    }
  }
`

const WORKTREE_STATUS_META = {
  ACTIVE: { label: '隔离运行中/待收口', color: 'processing' },
  MERGE_CONFLICT: { label: '合并冲突（已安全回滚）', color: 'error' },
  MERGED_CLEANED: { label: '已合并并清理', color: 'success' },
  KEPT_BRANCH: { label: '已通过（保留分支）', color: 'blue' },
  CLEANED: { label: 'Worktree 已清理', color: 'default' },
  ORPHANED: { label: '已取消（待清理）', color: 'warning' },
}

const FILE_STATUS_LABEL = {
  A: { text: '新增', cls: 'added' },
  M: { text: '修改', cls: 'modified' },
  D: { text: '删除', cls: 'deleted' },
  R: { text: '重命名', cls: 'renamed' },
}

const classifyDiffLine = (line) => {
  if (
    line.startsWith('+++') ||
    line.startsWith('---') ||
    line.startsWith('diff --git')
  ) {
    return 'meta'
  }
  if (line.startsWith('@@')) return 'hunk'
  if (line.startsWith('+')) return 'add'
  if (line.startsWith('-')) return 'del'
  return 'ctx'
}

const TaskDiffViewer = ({ taskId, fallbackStatus, mergedCommit }) => {
  const { data, loading, error, refetch } = useQuery(TASK_WORKTREE_DIFF, {
    variables: { taskId },
    fetchPolicy: 'network-only',
  })
  const diff = data?.taskWorktreeDiff
  const [selectedPath, setSelectedPath] = useState(null)
  const [copiedBranch, setCopiedBranch] = useState(false)

  useEffect(() => {
    if (!diff?.files?.length) {
      setSelectedPath(null)
      return
    }
    if (
      !selectedPath ||
      !diff.files.some((item) => item.path === selectedPath)
    ) {
      setSelectedPath(diff.files[0].path)
    }
  }, [diff, selectedPath])

  const copyBranch = async () => {
    if (!diff?.branchName) return
    const ok = await copyText(diff.branchName)
    if (ok) {
      setCopiedBranch(true)
      window.setTimeout(() => setCopiedBranch(false), 2200)
    }
  }

  if (loading && !diff) {
    return (
      <div className="worktree-diff-state" role="status">
        正在采集独立 Worktree 代码变更…
      </div>
    )
  }

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        title="无法读取代码变更"
        description={error.message}
      />
    )
  }

  if (!diff) {
    return (
      <div className="worktree-diff-state">
        该任务未使用 Git Worktree 隔离执行，暂无独立分支 Diff。
      </div>
    )
  }

  const statusKey = diff.worktreeStatus || fallbackStatus || 'ACTIVE'
  const statusMeta = WORKTREE_STATUS_META[statusKey] || {
    label: statusKey,
    color: 'default',
  }
  const activeFile =
    diff.files.find((item) => item.path === selectedPath) || diff.files[0]

  return (
    <div className="worktree-diff">
      <div className="worktree-diff-header">
        <Flex gap={8} wrap align="center">
          <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
          <span className="worktree-diff-branch">
            <GitBranch size={13} aria-hidden="true" />
            <code>{diff.branchName}</code>
            <button
              type="button"
              className="worktree-copy-btn"
              aria-label="复制任务分支名"
              onClick={() => void copyBranch()}
            >
              {copiedBranch ? (
                <Check size={12} aria-hidden="true" />
              ) : (
                <Copy size={12} aria-hidden="true" />
              )}
            </button>
          </span>
          <span className="worktree-diff-base">
            基线：{diff.baseBranch} ({diff.baseCommit.slice(0, 7)})
          </span>
          {mergedCommit && (
            <span className="worktree-diff-base">
              合并提交：<code>{mergedCommit.slice(0, 7)}</code>
            </span>
          )}
        </Flex>
        <Flex gap={8} align="center">
          <span className="worktree-diff-stats">
            <FileDiff size={13} aria-hidden="true" /> {diff.totalFiles} 文件
            <b className="add">+{diff.totalAdded}</b>
            <b className="del">-{diff.totalRemoved}</b>
          </span>
          <Button
            size="small"
            icon={<RefreshCw size={13} aria-hidden="true" />}
            loading={loading}
            onClick={() => void refetch()}
          >
            刷新
          </Button>
        </Flex>
      </div>

      {diff.files.length === 0 ? (
        <div className="worktree-diff-empty" role="status">
          {statusKey === 'MERGED_CLEANED' || statusKey === 'CLEANED'
            ? 'Worktree 目录已清理，代码变更已收口。'
            : '当前 Worktree 相对基线提交暂无文件改动。'}
        </div>
      ) : (
        <div className="worktree-diff-body">
          <div
            className="worktree-diff-files"
            role="listbox"
            aria-label="变更文件列表"
          >
            {diff.files.map((file) => {
              const meta = FILE_STATUS_LABEL[file.status] || {
                text: file.status,
                cls: 'modified',
              }
              const isSelected = activeFile?.path === file.path
              return (
                <button
                  key={file.path}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`worktree-diff-file ${isSelected ? 'active' : ''}`}
                  onClick={() => setSelectedPath(file.path)}
                >
                  <span className={`diff-badge ${meta.cls}`}>{meta.text}</span>
                  <span className="diff-filepath" title={file.path}>
                    {file.path}
                  </span>
                  <span className="diff-filestat">
                    {file.added > 0 && <b className="add">+{file.added}</b>}
                    {file.removed > 0 && <b className="del">-{file.removed}</b>}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="worktree-diff-patch">
            {activeFile && (
              <>
                <div className="worktree-patch-head">
                  <code>{activeFile.path}</code>
                  {activeFile.truncated && (
                    <Tag color="warning">已截断（超过 200KB）</Tag>
                  )}
                  {activeFile.isBinary && <Tag>二进制文件</Tag>}
                </div>
                <pre className="worktree-patch-code">
                  {(activeFile.patch || '（无文本差异）')
                    .split('\n')
                    .map((line, idx) => (
                      <span
                        key={idx}
                        className={`diff-line ${classifyDiffLine(line)}`}
                      >
                        {line || ' '}
                      </span>
                    ))}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default TaskDiffViewer
