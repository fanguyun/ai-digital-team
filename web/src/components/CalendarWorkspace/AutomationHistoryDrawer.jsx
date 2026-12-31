import { useEffect, useMemo, useState } from 'react'

import { Alert, Button, Drawer, Empty, Flex, Input, Skeleton, Tag } from 'antd'
import {
  BookmarkPlus,
  Check,
  Copy,
  MessageSquare,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react'

import { useQuery } from '@cedarjs/web'

import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'
import SaveKnowledgeModal from 'src/components/SaveKnowledgeModal/SaveKnowledgeModal'
import { copyText } from 'src/lib/clipboard'

export const AUTOMATION_OUTPUTS_QUERY = gql`
  query AutomationOutputs($id: ID!, $limit: Int) {
    automationOutputs(id: $id, limit: $limit) {
      id
      title
      preview
      content
      status
      origin
      tool
      createdAt
      threadKey
      runId
      taskId
    }
  }
`

const SOURCE_LABELS = {
  flock: 'Flock 托管',
  codex: 'Codex 原生',
  antigravity: 'AGY 原生',
  'deepseek-harness': 'DSH 原生',
}

const ORIGIN_LABELS = {
  native: '原生执行',
  flock: 'Flock 定时',
  trial: 'Flock 试跑',
}

const RUN_STATUS_META = {
  COMPLETED: { label: '上次成功', color: 'success' },
  FAILED: { label: '上次失败', color: 'error' },
  RUNNING: { label: '运行中', color: 'processing' },
  QUEUED: { label: '排队中', color: 'default' },
  WAITING_CONFIRMATION: { label: '待确认', color: 'warning' },
}

const formatDateTime = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${min}`
}

export default function AutomationHistoryDrawer({
  item,
  onClose,
  onOpenThread,
  onOpenRun,
  onOpenTask,
  onRunNow,
  running = false,
}) {
  const [selectedOutputId, setSelectedOutputId] = useState(null)
  const [copiedOutputId, setCopiedOutputId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [kbDraft, setKbDraft] = useState(null)

  useEffect(() => {
    setSearchQuery('')
    setKbDraft(null)
  }, [item?.id])

  const {
    data: outputsData,
    loading: outputsLoading,
    error: outputsError,
    refetch: refetchOutputs,
  } = useQuery(AUTOMATION_OUTPUTS_QUERY, {
    variables: { id: item?.id, limit: 30 },
    skip: !item,
    fetchPolicy: 'network-only',
  })

  const outputs = useMemo(
    () => outputsData?.automationOutputs || [],
    [outputsData]
  )

  const normalizedSearch = searchQuery.trim().toLowerCase()
  const filteredOutputs = useMemo(() => {
    if (!normalizedSearch) return outputs
    return outputs.filter((entry) => {
      const haystack = [entry.title, entry.preview, entry.content]
        .filter(Boolean)
        .join('\n')
        .toLowerCase()
      return haystack.includes(normalizedSearch)
    })
  }, [outputs, normalizedSearch])

  useEffect(() => {
    if (!item || !filteredOutputs.length) {
      setSelectedOutputId(null)
      return
    }
    setSelectedOutputId((prev) =>
      prev && filteredOutputs.some((entry) => entry.id === prev)
        ? prev
        : filteredOutputs[0].id
    )
  }, [item, filteredOutputs])

  const selectedOutput = useMemo(
    () =>
      filteredOutputs.find((entry) => entry.id === selectedOutputId) ||
      filteredOutputs[0] ||
      null,
    [filteredOutputs, selectedOutputId]
  )

  const handleCopyOutput = async (output) => {
    if (!output?.content) return
    try {
      await copyText(output.content)
      setCopiedOutputId(output.id)
      window.setTimeout(() => {
        setCopiedOutputId((curr) => (curr === output.id ? null : curr))
      }, 1500)
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  }

  const openOutputThread = (output) => {
    if (output?.threadKey) {
      if (output.threadKey.startsWith('run:') && onOpenRun) {
        onOpenRun(output.threadKey.slice('run:'.length))
        return
      }
      if (onOpenThread) {
        onOpenThread(output.threadKey)
        return
      }
    }
    if (output?.runId && onOpenRun) {
      onOpenRun(output.runId)
      return
    }
    if (output?.taskId && onOpenTask) {
      onOpenTask(output.taskId)
    }
  }

  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      size="70%"
      rootClassName="automation-history-drawer"
      destroyOnHidden
      title={
        item ? (
          <Flex align="center" gap={8} wrap="wrap">
            <AgentToolIcon tool={item.tool} size={18} />
            <span>{item.name}</span>
            <Tag>{SOURCE_LABELS[item.source] || item.source}</Tag>
            <span className="automation-history-subtitle">
              {item.schedule?.summary || '未配置周期'}
            </span>
          </Flex>
        ) : null
      }
      extra={
        item ? (
          <Flex gap={8} align="center">
            <Button
              size="small"
              icon={<RefreshCw size={13} />}
              loading={outputsLoading}
              onClick={() => void refetchOutputs?.()}
            >
              刷新
            </Button>
            {onRunNow && (
              <Button
                size="small"
                type="primary"
                icon={<Play size={13} />}
                loading={running}
                onClick={() => void onRunNow(item)}
              >
                {item.editable ? '立即运行' : '试跑'}
              </Button>
            )}
          </Flex>
        ) : null
      }
    >
      {outputsError && (
        <Alert
          type="error"
          showIcon
          title={outputsError.message || '读取历史输出失败'}
          style={{ marginBottom: 12 }}
        />
      )}

      {outputsLoading && outputs.length === 0 ? (
        <div
          className="automation-history-loading"
          aria-label="正在加载历史输出"
        >
          <Skeleton active paragraph={{ rows: 4 }} style={{ width: '100%' }} />
        </div>
      ) : outputs.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="暂无可读取的历史输出记录"
        >
          {item && onRunNow && (
            <Button
              size="small"
              type="primary"
              icon={<Play size={13} />}
              loading={running}
              onClick={() => void onRunNow(item)}
            >
              {item.editable ? '立即运行一次' : '在 Flock 中试跑一次'}
            </Button>
          )}
        </Empty>
      ) : (
        <div className="automation-history-layout">
          <div className="automation-history-list-col">
            <div className="automation-history-search-wrap">
              <Input
                size="small"
                allowClear
                prefix={<Search size={13} aria-hidden="true" />}
                placeholder="搜索历史期数…"
                aria-label="搜索历史输出"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {normalizedSearch && (
                <span className="automation-history-search-count">
                  匹配 {filteredOutputs.length} / {outputs.length} 期
                </span>
              )}
            </div>
            <div
              className="automation-history-list"
              role="listbox"
              aria-label="历史输出列表"
            >
              {filteredOutputs.length === 0 ? (
                <p className="automation-history-empty-filter">
                  没有匹配的历史输出
                </p>
              ) : (
                filteredOutputs.map((entry) => {
                  const isSelected = selectedOutput?.id === entry.id
                  const runMeta = RUN_STATUS_META[entry.status] || {
                    label: entry.status || '已完成',
                    color: 'default',
                  }
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`automation-history-item ${isSelected ? 'is-active' : ''}`}
                      onClick={() => setSelectedOutputId(entry.id)}
                    >
                      <div className="automation-history-item-title">
                        {entry.title}
                      </div>
                      <div className="automation-history-item-meta">
                        <span>{formatDateTime(entry.createdAt)}</span>
                        <Tag>{ORIGIN_LABELS[entry.origin] || entry.origin}</Tag>
                        {entry.status && entry.status !== 'COMPLETED' && (
                          <Tag color={runMeta.color}>{runMeta.label}</Tag>
                        )}
                      </div>
                      {entry.preview && (
                        <p className="automation-history-item-preview">
                          {entry.preview}
                        </p>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="automation-history-detail">
            {selectedOutput ? (
              <>
                <div className="automation-history-detail-head">
                  <div>
                    <h3>{selectedOutput.title}</h3>
                    <div className="automation-history-item-meta">
                      <span>{formatDateTime(selectedOutput.createdAt)}</span>
                      <Tag>
                        {ORIGIN_LABELS[selectedOutput.origin] ||
                          selectedOutput.origin}
                      </Tag>
                      <Tag>{formatToolLabel(selectedOutput.tool, true)}</Tag>
                    </div>
                  </div>
                  <Flex gap={6} wrap="wrap">
                    <Button
                      size="small"
                      icon={<BookmarkPlus size={13} />}
                      onClick={() =>
                        setKbDraft({
                          title: `${item?.name || '自动化'} · ${selectedOutput.title}`,
                          content: selectedOutput.content,
                          sourceRef: `${item?.id || ''}:${selectedOutput.id}`,
                        })
                      }
                    >
                      沉淀到知识库
                    </Button>
                    <Button
                      size="small"
                      icon={
                        copiedOutputId === selectedOutput.id ? (
                          <Check size={13} />
                        ) : (
                          <Copy size={13} />
                        )
                      }
                      onClick={() => void handleCopyOutput(selectedOutput)}
                    >
                      {copiedOutputId === selectedOutput.id
                        ? '已复制'
                        : '复制全文'}
                    </Button>
                    {(selectedOutput.threadKey ||
                      selectedOutput.runId ||
                      selectedOutput.taskId) && (
                      <Button
                        size="small"
                        icon={<MessageSquare size={13} />}
                        onClick={() => openOutputThread(selectedOutput)}
                      >
                        查看原始线程
                      </Button>
                    )}
                  </Flex>
                </div>
                <div className="automation-history-detail-body">
                  <MarkdownDocument content={selectedOutput.content} />
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      <SaveKnowledgeModal
        open={Boolean(kbDraft)}
        initialTitle={kbDraft?.title || ''}
        initialContent={kbDraft?.content || ''}
        sourceType="automation-output"
        sourceRef={kbDraft?.sourceRef || item?.id || ''}
        onClose={() => setKbDraft(null)}
      />
    </Drawer>
  )
}
