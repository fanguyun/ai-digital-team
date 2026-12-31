import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Descriptions,
  Flex,
  Popconfirm,
  Tag,
  Typography,
} from 'antd'
import { Database, RefreshCw, Trash2 } from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

const LOCAL_DATA_MAINTENANCE_QUERY = gql`
  query LocalDataMaintenance {
    localDataMaintenance {
      dbPath
      dbSizeBytes
      backupCount
      totalScenarioMessages
      legacySyncedJunkCount
      ticker {
        status
        startedAt
        lastRunAt
        lastSuccessAt
        lastError
        runCount
        errorCount
      }
    }
  }
`

const CLEANUP_LEGACY_SYNCED = gql`
  mutation CleanupLegacySyncedMessages {
    cleanupLegacySyncedMessages {
      deletedCount
      backupPath
      message
    }
  }
`

const formatBytes = (bytes) => {
  const num = Number(bytes || 0)
  if (!Number.isFinite(num) || num <= 0) return '0 B'
  if (num < 1024) return `${num} B`
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
  return `${(num / (1024 * 1024)).toFixed(2)} MB`
}

const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

const TICKER_STATUS_META = {
  UP: { label: '运行正常', color: 'success' },
  DEGRADED: { label: '存在异常', color: 'warning' },
  IDLE: { label: '待启动 / 空闲', color: 'default' },
}

const LocalDataMaintenance = () => {
  const { data, loading, error, refetch } = useQuery(
    LOCAL_DATA_MAINTENANCE_QUERY,
    { fetchPolicy: 'network-only' }
  )
  const [cleanupJunk, { loading: cleaning }] = useMutation(
    CLEANUP_LEGACY_SYNCED
  )
  const [notice, setNotice] = useState(null)

  const info = data?.localDataMaintenance
  const ticker = info?.ticker
  const tickerMeta =
    TICKER_STATUS_META[ticker?.status] || TICKER_STATUS_META.IDLE

  const handleCleanup = async () => {
    setNotice(null)
    try {
      const res = await cleanupJunk()
      const payload = res?.data?.cleanupLegacySyncedMessages
      setNotice({
        type: 'success',
        title: payload?.message || '清理完成',
      })
      await refetch()
    } catch (err) {
      setNotice({
        type: 'error',
        title: err.message || '清理失败',
      })
    }
  }

  return (
    <Flex vertical gap={16}>
      {error && (
        <Alert
          type="error"
          showIcon
          title="暂时无法读取本地数据维护信息"
          description={error.message}
        />
      )}
      {notice && (
        <Alert
          type={notice.type}
          showIcon
          closable
          title={notice.title}
          onClose={() => setNotice(null)}
        />
      )}

      <Card
        size="small"
        title="后台巡检调度器（taskTicker）"
        extra={
          <Flex gap={8} align="center">
            <Tag color={tickerMeta.color}>{tickerMeta.label}</Tag>
            <Button
              size="small"
              icon={<RefreshCw size={13} />}
              loading={loading}
              onClick={() => void refetch()}
            >
              刷新
            </Button>
          </Flex>
        }
      >
        <Descriptions size="small" column={2}>
          <Descriptions.Item label="累计巡检次数">
            {ticker?.runCount ?? 0}
          </Descriptions.Item>
          <Descriptions.Item label="异常次数">
            {ticker?.errorCount ?? 0}
          </Descriptions.Item>
          <Descriptions.Item label="最近巡检">
            {formatDateTime(ticker?.lastRunAt)}
          </Descriptions.Item>
          <Descriptions.Item label="最近成功">
            {formatDateTime(ticker?.lastSuccessAt)}
          </Descriptions.Item>
          {ticker?.lastError && (
            <Descriptions.Item label="最近错误" span={2}>
              <Typography.Text type="danger">
                {ticker.lastError}
              </Typography.Text>
            </Descriptions.Item>
          )}
        </Descriptions>
      </Card>

      <Card
        size="small"
        title={
          <Flex align="center" gap={6}>
            <Database size={15} aria-hidden="true" />
            <span>本地 SQLite 与历史脏消息维护</span>
          </Flex>
        }
      >
        <Descriptions size="small" column={2} style={{ marginBottom: 16 }}>
          <Descriptions.Item label="数据库体积">
            {formatBytes(info?.dbSizeBytes)}
          </Descriptions.Item>
          <Descriptions.Item label="历史备份文件">
            {info?.backupCount ?? 0} 份
          </Descriptions.Item>
          <Descriptions.Item label="会话消息总数">
            {info?.totalScenarioMessages ?? 0} 条
          </Descriptions.Item>
          <Descriptions.Item label="待清理脏消息">
            <Tag
              color={
                (info?.legacySyncedJunkCount ?? 0) > 0 ? 'warning' : 'success'
              }
            >
              {info?.legacySyncedJunkCount ?? 0} 条
            </Tag>
          </Descriptions.Item>
          {info?.dbPath && (
            <Descriptions.Item label="数据库路径" span={2}>
              <Typography.Text copyable type="secondary">
                {info.dbPath}
              </Typography.Text>
            </Descriptions.Item>
          )}
        </Descriptions>

        <Popconfirm
          title={`确认清理 ${info?.legacySyncedJunkCount ?? 0} 条历史同步脏消息？`}
          description="仅删除之前同步入库的 <system-reminder> 与运行器元信息，删除前会自动生成 .maintenance-*.bak 数据库备份。"
          okText="确认备份并清理"
          cancelText="取消"
          okButtonProps={{ danger: true }}
          disabled={(info?.legacySyncedJunkCount ?? 0) === 0}
          onConfirm={() => void handleCleanup()}
        >
          <Button
            danger
            icon={<Trash2 size={14} />}
            loading={cleaning}
            disabled={(info?.legacySyncedJunkCount ?? 0) === 0}
          >
            清理历史脏消息
          </Button>
        </Popconfirm>
      </Card>
    </Flex>
  )
}

export default LocalDataMaintenance
