import { useMemo, useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Drawer,
  Dropdown,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Skeleton,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd'
import {
  ArrowRightLeft,
  Pencil,
  PlugZap,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'

import { useMutation } from '@cedarjs/web'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

const SAVE_LOCAL_MCP = gql`
  mutation SaveLocalMcpServer($input: SaveLocalMcpServerInput!) {
    saveLocalMcpServer(input: $input) {
      message
      server {
        id
        name
        entryId
        agent
        source
        editable
        enabled
        transport
        command
        args
        cwd
        url
        timeoutMs
        env {
          key
          value
          secret
          maskedPreview
        }
        headers {
          key
          value
          secret
          maskedPreview
        }
        configPath
        updatedAt
      }
    }
  }
`

const TOGGLE_LOCAL_MCP = gql`
  mutation ToggleLocalMcpServer($id: ID!, $enabled: Boolean!) {
    toggleLocalMcpServer(id: $id, enabled: $enabled) {
      message
      server {
        id
        enabled
      }
    }
  }
`

const DELETE_LOCAL_MCP = gql`
  mutation DeleteLocalMcpServer($id: ID!) {
    deleteLocalMcpServer(id: $id) {
      id
      message
    }
  }
`

const SYNC_LOCAL_MCP = gql`
  mutation SyncLocalMcpServer(
    $id: ID!
    $targetAgent: String!
    $targetName: String
  ) {
    syncLocalMcpServer(
      id: $id
      targetAgent: $targetAgent
      targetName: $targetName
    ) {
      message
      server {
        id
        name
        agent
      }
    }
  }
`

const TEST_LOCAL_MCP = gql`
  mutation TestLocalMcpServer($id: ID!) {
    testLocalMcpServer(id: $id) {
      ok
      latencyMs
      summary
      detail
    }
  }
`

const AGENT_META = {
  codex: { label: 'Codex', tool: 'codex' },
  dsh: { label: 'DSH', tool: 'deepseek-harness' },
  agy: { label: 'AGY', tool: 'antigravity' },
}

const TRANSPORT_LABELS = {
  stdio: 'stdio',
  http: 'HTTP',
  'streamable-http': 'Streamable HTTP',
  sse: 'SSE',
}

const redactUrlCredentials = (rawUrl) => {
  const value = String(rawUrl || '').trim()
  if (!value) return ''
  return value.replace(/:\/\/([^/\s:@]+):([^/\s@]+)@/, '://$1:••••••@')
}

const McpStatusTag = ({ enabled }) => (
  <Tag
    style={{
      margin: 0,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      borderStyle: enabled ? 'solid' : 'dashed',
      borderColor: enabled ? 'var(--border-strong)' : 'var(--border)',
      background: enabled ? 'var(--secondary)' : 'transparent',
      color: enabled ? 'var(--text)' : 'var(--muted-light)',
    }}
  >
    <span
      aria-hidden="true"
      style={{ color: enabled ? 'var(--text)' : 'var(--muted-light)' }}
    >
      {enabled ? '●' : '○'}
    </span>
    {enabled ? '已启用' : '已停用'}
  </Tag>
)

const McpAgentTag = ({ agent }) => {
  const meta = AGENT_META[agent] || { label: agent, tool: agent }
  return (
    <Tag
      style={{
        margin: 0,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        borderColor: 'var(--border)',
        background: 'transparent',
        color: 'var(--text)',
      }}
    >
      <AgentToolIcon tool={meta.tool} size={12} />
      <span>{meta.label}</span>
    </Tag>
  )
}

const KeyValueSummaryList = ({ title, items }) => {
  if (!items || items.length === 0) return null
  return (
    <div style={{ marginBottom: 16 }}>
      <Typography.Text
        type="secondary"
        style={{ display: 'block', marginBottom: 8 }}
      >
        {title} ({items.length})
      </Typography.Text>
      <Flex vertical gap={6}>
        {items.map((entry) => (
          <Flex
            key={entry.key}
            align="center"
            justify="space-between"
            gap={8}
            style={{
              padding: '6px 10px',
              borderRadius: 6,
              border: '1px solid var(--border)',
              background: 'var(--secondary)',
            }}
          >
            <Typography.Text code style={{ margin: 0 }}>
              {entry.key}
            </Typography.Text>
            {entry.secret ? (
              <Tag
                style={{
                  margin: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ShieldCheck size={12} aria-hidden="true" />
                <span>{entry.maskedPreview || '••••••'}</span>
              </Tag>
            ) : (
              <Typography.Text
                type="secondary"
                ellipsis={{ tooltip: entry.value }}
                style={{ maxWidth: 260, fontSize: 12 }}
              >
                {entry.value || '(空)'}
              </Typography.Text>
            )}
          </Flex>
        ))}
      </Flex>
    </div>
  )
}

const KeyValueFormList = ({ name, label, addLabel, keyPlaceholder }) => (
  <Form.Item label={label} style={{ marginBottom: 12 }}>
    <Form.List name={name}>
      {(fields, { add, remove }) => (
        <Flex vertical gap={8}>
          {fields.map(({ key, name: fieldName, ...restField }) => (
            <Form.Item key={key} noStyle shouldUpdate>
              {({ getFieldValue }) => {
                const row = getFieldValue([name, fieldName]) || {}
                const keepingSecret = Boolean(row.keepExistingSecret)
                return (
                  <Flex gap={8} align="center">
                    <Form.Item
                      {...restField}
                      name={[fieldName, 'key']}
                      style={{ flex: '0 0 180px', marginBottom: 0 }}
                    >
                      <Input placeholder={keyPlaceholder} />
                    </Form.Item>
                    <Form.Item
                      {...restField}
                      name={[fieldName, 'value']}
                      style={{ flex: 1, marginBottom: 0 }}
                    >
                      <Input.Password
                        visibilityToggle={!keepingSecret}
                        placeholder={
                          keepingSecret
                            ? `保留已存密文 (${row.maskedPreview || '••••••'})，留空不改`
                            : '填写值'
                        }
                      />
                    </Form.Item>
                    <Form.Item
                      {...restField}
                      name={[fieldName, 'keepExistingSecret']}
                      valuePropName="checked"
                      hidden
                    >
                      <Switch />
                    </Form.Item>
                    <Form.Item
                      {...restField}
                      name={[fieldName, 'maskedPreview']}
                      hidden
                    >
                      <Input />
                    </Form.Item>
                    <Button
                      type="text"
                      danger
                      aria-label={`移除 ${row.key || '该项'}`}
                      icon={<Trash2 size={14} />}
                      onClick={() => remove(fieldName)}
                    />
                  </Flex>
                )
              }}
            </Form.Item>
          ))}
          <Button
            type="dashed"
            size="small"
            icon={<Plus size={14} />}
            onClick={() =>
              add({
                key: '',
                value: '',
                keepExistingSecret: false,
                maskedPreview: '',
              })
            }
          >
            {addLabel}
          </Button>
        </Flex>
      )}
    </Form.List>
  </Form.Item>
)

const McpManagerTab = ({
  servers = [],
  loading,
  error,
  refreshing,
  onRefresh,
  onNotice,
}) => {
  const [form] = Form.useForm()
  const [saveMcp] = useMutation(SAVE_LOCAL_MCP)
  const [toggleMcp] = useMutation(TOGGLE_LOCAL_MCP)
  const [deleteMcp] = useMutation(DELETE_LOCAL_MCP)
  const [syncMcp] = useMutation(SYNC_LOCAL_MCP)
  const [testMcp] = useMutation(TEST_LOCAL_MCP)

  const [agentFilter, setAgentFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingServer, setEditingServer] = useState(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [syncingId, setSyncingId] = useState(null)
  const [testingId, setTestingId] = useState(null)
  const [probeResultById, setProbeResultById] = useState({})

  const modalInitialValues = useMemo(() => {
    if (editingServer) {
      return {
        agent: editingServer.agent,
        name: editingServer.name,
        enabled: Boolean(editingServer.enabled),
        transport: editingServer.transport,
        command: editingServer.command || '',
        argsText: (editingServer.args || []).join('\n'),
        cwd: editingServer.cwd || '',
        url: editingServer.url || '',
        timeoutMs: editingServer.timeoutMs || null,
        env: (editingServer.env || []).map((item) => ({
          key: item.key,
          value: item.secret ? '' : item.value,
          keepExistingSecret: Boolean(item.secret),
          maskedPreview: item.maskedPreview || '',
        })),
        headers: (editingServer.headers || []).map((item) => ({
          key: item.key,
          value: item.secret ? '' : item.value,
          keepExistingSecret: Boolean(item.secret),
          maskedPreview: item.maskedPreview || '',
        })),
      }
    }
    return {
      agent: agentFilter === 'all' ? 'codex' : agentFilter,
      name: '',
      enabled: true,
      transport: 'stdio',
      command: '',
      argsText: '',
      cwd: '',
      url: '',
      timeoutMs: null,
      env: [],
      headers: [],
    }
  }, [agentFilter, editingServer])

  const watchedAgent = Form.useWatch('agent', form) ?? modalInitialValues.agent
  const watchedTransport =
    Form.useWatch('transport', form) ?? modalInitialValues.transport

  const counts = useMemo(() => {
    const result = { all: servers.length, codex: 0, dsh: 0, agy: 0 }
    for (const server of servers) {
      if (server.agent === 'codex') result.codex += 1
      else if (server.agent === 'dsh') result.dsh += 1
      else if (server.agent === 'agy') result.agy += 1
    }
    return result
  }, [servers])

  const visibleServers = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return servers.filter((server) => {
      if (agentFilter !== 'all' && server.agent !== agentFilter) return false
      if (!keyword) return true
      const searchable = [
        server.name,
        server.source,
        server.transport,
        server.command,
        server.url,
        ...(server.args || []),
        AGENT_META[server.agent]?.label || server.agent,
        ...(server.env || []).map((item) => item.key),
        ...(server.headers || []).map((item) => item.key),
      ]
        .join(' ')
        .toLowerCase()
      return searchable.includes(keyword)
    })
  }, [agentFilter, query, servers])

  const selectedServer = servers.find((item) => item.id === selectedId) || null

  const agentOptions = [
    { label: `全部 (${counts.all})`, value: 'all' },
    {
      label: (
        <span className="market-agent-opt">
          <AgentToolIcon tool="codex" size={13} />
          <span>Codex ({counts.codex})</span>
        </span>
      ),
      value: 'codex',
    },
    {
      label: (
        <span className="market-agent-opt">
          <AgentToolIcon tool="deepseek-harness" size={13} />
          <span>DSH ({counts.dsh})</span>
        </span>
      ),
      value: 'dsh',
    },
    {
      label: (
        <span className="market-agent-opt">
          <AgentToolIcon tool="antigravity" size={13} />
          <span>AGY ({counts.agy})</span>
        </span>
      ),
      value: 'agy',
    },
  ]

  const transportOptions =
    watchedAgent === 'codex'
      ? [
          { label: 'stdio', value: 'stdio' },
          { label: 'HTTP', value: 'http' },
        ]
      : [
          { label: 'stdio', value: 'stdio' },
          { label: 'Streamable HTTP', value: 'streamable-http' },
          { label: 'SSE', value: 'sse' },
        ]

  const openCreateModal = () => {
    setEditingServer(null)
    setModalOpen(true)
  }

  const openEditModal = (server) => {
    setEditingServer(server)
    setModalOpen(true)
  }

  const normalizeKeyValueInputs = (list) =>
    (Array.isArray(list) ? list : [])
      .map((item) => ({
        key: String(item?.key ?? '').trim(),
        value: String(item?.value ?? ''),
        keepExistingSecret: Boolean(item?.keepExistingSecret),
      }))
      .filter((item) => item.key.length > 0)

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      setSaving(true)
      const args = String(values.argsText || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)

      const result = await saveMcp({
        variables: {
          input: {
            id: editingServer?.id || null,
            agent: values.agent,
            name: values.name.trim(),
            enabled: values.enabled !== false,
            transport: values.transport,
            command: values.transport === 'stdio' ? values.command || '' : '',
            args: values.transport === 'stdio' ? args : [],
            cwd: values.transport === 'stdio' ? values.cwd || '' : '',
            url: values.transport !== 'stdio' ? values.url || '' : '',
            timeoutMs:
              typeof values.timeoutMs === 'number' && values.timeoutMs > 0
                ? Math.round(values.timeoutMs)
                : null,
            env: normalizeKeyValueInputs(values.env),
            headers: normalizeKeyValueInputs(values.headers),
          },
        },
      })
      const payload = result?.data?.saveLocalMcpServer
      onNotice?.({
        type: 'success',
        message: payload?.message || '已保存 MCP 配置',
      })
      setModalOpen(false)
      if (payload?.server?.id) {
        setSelectedId(payload.server.id)
      }
      await onRefresh?.()
    } catch (err) {
      if (err?.errorFields) return
      onNotice?.({ type: 'error', message: err.message || '保存 MCP 配置失败' })
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (server, nextEnabled) => {
    setBusyId(server.id)
    try {
      const result = await toggleMcp({
        variables: { id: server.id, enabled: nextEnabled },
      })
      onNotice?.({
        type: 'success',
        message:
          result?.data?.toggleLocalMcpServer?.message ||
          (nextEnabled ? '已启用 MCP' : '已停用 MCP'),
      })
      await onRefresh?.()
    } catch (err) {
      onNotice?.({ type: 'error', message: err.message || '切换 MCP 状态失败' })
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (server) => {
    setBusyId(server.id)
    try {
      const result = await deleteMcp({ variables: { id: server.id } })
      onNotice?.({
        type: 'success',
        message:
          result?.data?.deleteLocalMcpServer?.message ||
          `已删除 MCP「${server.name}」`,
      })
      if (selectedId === server.id) setSelectedId(null)
      await onRefresh?.()
    } catch (err) {
      onNotice?.({ type: 'error', message: err.message || '删除 MCP 失败' })
    } finally {
      setBusyId(null)
    }
  }

  const handleSync = async (server, targetAgent) => {
    setSyncingId(server.id)
    try {
      const result = await syncMcp({
        variables: { id: server.id, targetAgent },
      })
      const payload = result?.data?.syncLocalMcpServer
      onNotice?.({
        type: 'success',
        message: payload?.message || `已同步 MCP「${server.name}」`,
      })
      await onRefresh?.()
    } catch (err) {
      onNotice?.({ type: 'error', message: err.message || '跨 Agent 同步失败' })
    } finally {
      setSyncingId(null)
    }
  }

  const handleTest = async (server) => {
    setTestingId(server.id)
    try {
      const result = await testMcp({ variables: { id: server.id } })
      const probe = result?.data?.testLocalMcpServer
      if (probe) {
        setProbeResultById((prev) => ({ ...prev, [server.id]: probe }))
      }
    } catch (err) {
      setProbeResultById((prev) => ({
        ...prev,
        [server.id]: {
          ok: false,
          latencyMs: 0,
          summary: '测试调用失败',
          detail: err.message || '未能完成连接探测',
        },
      }))
    } finally {
      setTestingId(null)
    }
  }

  const handleAgentSwitchInModal = (nextAgent) => {
    const currentTransport = form.getFieldValue('transport')
    if (
      nextAgent === 'codex' &&
      currentTransport &&
      currentTransport !== 'stdio'
    ) {
      form.setFieldValue('transport', 'http')
    } else if (nextAgent !== 'codex' && currentTransport === 'http') {
      form.setFieldValue('transport', 'streamable-http')
    }
  }

  return (
    <>
      <Flex
        gap={12}
        wrap
        align="center"
        className="market-filter-bar"
        style={{ margin: '18px 0' }}
      >
        <Segmented
          aria-label="按本地 Agent 筛选 MCP"
          value={agentFilter}
          options={agentOptions}
          onChange={(val) => setAgentFilter(String(val))}
        />
        <Input.Search
          aria-label="搜索 MCP"
          allowClear
          placeholder="搜索 MCP 名称、命令、URL 或环境变量"
          value={query}
          style={{ width: 280 }}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Flex gap={8} style={{ marginLeft: 'auto' }}>
          <Button
            icon={<RefreshCw size={16} />}
            loading={refreshing}
            onClick={() => void onRefresh?.()}
          >
            刷新
          </Button>
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={openCreateModal}
          >
            新增 MCP
          </Button>
        </Flex>
      </Flex>

      {loading && !servers.length && (
        <div className="skill-market-grid" aria-label="正在读取本地 MCP 配置">
          {[0, 1, 2].map((idx) => (
            <Card key={idx}>
              <Skeleton active paragraph={{ rows: 2 }} />
            </Card>
          ))}
        </div>
      )}
      {error && !servers.length && (
        <Alert type="error" showIcon title="暂时无法读取本地 MCP 配置。" />
      )}

      <div className="skill-market-grid">
        {visibleServers.map((server) => {
          const endpointText =
            server.transport === 'stdio'
              ? [server.command, ...(server.args || [])]
                  .filter(Boolean)
                  .join(' ')
              : redactUrlCredentials(server.url)
          const envCount = server.env?.length || 0
          const headerCount = server.headers?.length || 0

          return (
            <Card
              key={server.id}
              hoverable
              title={server.name}
              extra={<McpStatusTag enabled={Boolean(server.enabled)} />}
              onClick={() => setSelectedId(server.id)}
            >
              <div className="meta-inline-strip">
                <span className="meta-inline-item">
                  <AgentToolIcon
                    tool={AGENT_META[server.agent]?.tool || server.agent}
                    size={12}
                  />
                  <span>{AGENT_META[server.agent]?.label || server.agent}</span>
                </span>
                <span className="meta-inline-item">
                  {TRANSPORT_LABELS[server.transport] || server.transport}
                </span>
                {!server.editable && (
                  <span className="meta-inline-item">只读</span>
                )}
                {envCount > 0 && (
                  <span className="meta-inline-item">Env {envCount}</span>
                )}
                {headerCount > 0 && (
                  <span className="meta-inline-item">
                    Headers {headerCount}
                  </span>
                )}
              </div>
              <Typography.Paragraph
                type="secondary"
                ellipsis={{ rows: 2 }}
                style={{ marginBottom: 0, fontFamily: 'monospace' }}
              >
                {endpointText || '未配置启动命令或地址'}
              </Typography.Paragraph>
            </Card>
          )
        })}
      </div>

      {!loading && !visibleServers.length && (
        <Typography.Text type="secondary">
          当前筛选条件下没有找到 MCP 服务，可点击「新增 MCP」添加。
        </Typography.Text>
      )}

      <Drawer
        title={selectedServer?.name || 'MCP 详情'}
        open={Boolean(selectedServer)}
        size="var(--drawer-width)"
        onClose={() => setSelectedId(null)}
        extra={
          selectedServer?.editable ? (
            <Space>
              <Switch
                aria-label={`启停 MCP ${selectedServer.name}`}
                checked={Boolean(selectedServer.enabled)}
                loading={busyId === selectedServer.id}
                onChange={(checked) =>
                  void handleToggle(selectedServer, checked)
                }
              />
              <Button
                icon={<Pencil size={14} />}
                onClick={() => openEditModal(selectedServer)}
              >
                编辑
              </Button>
              <Popconfirm
                title={`确认删除 MCP「${selectedServer.name}」？`}
                description="将从对应本地配置文件中移除该条目，并自动生成 .pdt.bak 备份。"
                okText="确认删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
                onConfirm={() => void handleDelete(selectedServer)}
              >
                <Button
                  danger
                  icon={<Trash2 size={14} />}
                  loading={busyId === selectedServer.id}
                >
                  删除
                </Button>
              </Popconfirm>
            </Space>
          ) : null
        }
      >
        {selectedServer && (
          <>
            <Flex gap={6} wrap align="center" style={{ marginBottom: 16 }}>
              <McpAgentTag agent={selectedServer.agent} />
              <McpStatusTag enabled={Boolean(selectedServer.enabled)} />
              <Tag style={{ margin: 0 }}>
                {TRANSPORT_LABELS[selectedServer.transport] ||
                  selectedServer.transport}
              </Tag>
              <Tag style={{ margin: 0 }}>{selectedServer.source}</Tag>
            </Flex>

            {!selectedServer.editable && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
                title="该 MCP 由插件内置提供（只读），请在对应插件中管理。"
              />
            )}

            <Flex gap={8} wrap align="center" style={{ marginBottom: 16 }}>
              <Button
                icon={<PlugZap size={14} />}
                loading={testingId === selectedServer.id}
                onClick={() => void handleTest(selectedServer)}
              >
                测试连接
              </Button>
              <Dropdown
                trigger={['click']}
                disabled={syncingId === selectedServer.id}
                menu={{
                  items: Object.entries(AGENT_META)
                    .filter(([key]) => key !== selectedServer.agent)
                    .map(([key, meta]) => ({
                      key,
                      label: `同步到 ${meta.label}`,
                    })),
                  onClick: ({ key }) => void handleSync(selectedServer, key),
                }}
              >
                <Button
                  icon={<ArrowRightLeft size={14} />}
                  loading={syncingId === selectedServer.id}
                >
                  同步到其他 Agent
                </Button>
              </Dropdown>
            </Flex>

            {probeResultById[selectedServer.id] && (
              <Alert
                type={
                  probeResultById[selectedServer.id].ok ? 'success' : 'error'
                }
                showIcon
                style={{ marginBottom: 16 }}
                title={`${probeResultById[selectedServer.id].summary} · ${probeResultById[selectedServer.id].latencyMs} ms`}
                description={probeResultById[selectedServer.id].detail}
              />
            )}

            {selectedServer.transport === 'stdio' ? (
              <Flex vertical gap={8} style={{ marginBottom: 16 }}>
                <div>
                  <Typography.Text type="secondary">启动命令</Typography.Text>
                  <Typography.Paragraph code style={{ margin: '4px 0 0' }}>
                    {selectedServer.command || '(未填写)'}
                  </Typography.Paragraph>
                </div>
                {(selectedServer.args || []).length > 0 && (
                  <div>
                    <Typography.Text type="secondary">参数</Typography.Text>
                    <Typography.Paragraph code style={{ margin: '4px 0 0' }}>
                      {selectedServer.args.join(' ')}
                    </Typography.Paragraph>
                  </div>
                )}
                {selectedServer.cwd && (
                  <div>
                    <Typography.Text type="secondary">工作目录</Typography.Text>
                    <Typography.Paragraph
                      copyable
                      style={{ margin: '4px 0 0' }}
                    >
                      {selectedServer.cwd}
                    </Typography.Paragraph>
                  </div>
                )}
              </Flex>
            ) : (
              <div style={{ marginBottom: 16 }}>
                <Typography.Text type="secondary">服务地址</Typography.Text>
                <Typography.Paragraph copyable style={{ margin: '4px 0 0' }}>
                  {redactUrlCredentials(selectedServer.url)}
                </Typography.Paragraph>
              </div>
            )}

            {selectedServer.timeoutMs && (
              <div style={{ marginBottom: 16 }}>
                <Typography.Text type="secondary">超时时间</Typography.Text>
                <Typography.Paragraph style={{ margin: '4px 0 0' }}>
                  {selectedServer.timeoutMs} ms
                </Typography.Paragraph>
              </div>
            )}

            <KeyValueSummaryList
              title="环境变量 (env)"
              items={selectedServer.env}
            />
            <KeyValueSummaryList
              title="请求头 (headers)"
              items={selectedServer.headers}
            />

            <div>
              <Typography.Text type="secondary">配置文件</Typography.Text>
              <Typography.Paragraph
                type="secondary"
                copyable
                style={{ margin: '4px 0 0' }}
              >
                {selectedServer.configPath}
              </Typography.Paragraph>
            </div>
          </>
        )}
      </Drawer>

      <Modal
        title={editingServer ? `编辑 MCP · ${editingServer.name}` : '新增 MCP'}
        open={modalOpen}
        width={640}
        okText={editingServer ? '保存修改' : '确认新增'}
        cancelText="取消"
        confirmLoading={saving}
        onOk={() => void handleSave()}
        onCancel={() => setModalOpen(false)}
        destroyOnHidden
      >
        <Form
          key={editingServer ? editingServer.id : 'create'}
          form={form}
          layout="vertical"
          style={{ marginTop: 12 }}
          initialValues={modalInitialValues}
        >
          <Flex gap={12}>
            <Form.Item
              name="agent"
              label="目标本地 Agent"
              style={{ flex: '0 0 180px' }}
              rules={[{ required: true }]}
            >
              <Select
                disabled={Boolean(editingServer)}
                onChange={handleAgentSwitchInModal}
                options={[
                  { value: 'codex', label: 'Codex' },
                  { value: 'dsh', label: 'DSH (desktop)' },
                  { value: 'agy', label: 'AGY' },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="name"
              label="服务名称"
              style={{ flex: 1 }}
              rules={[
                { required: true, message: '请输入服务名称' },
                {
                  pattern: /^[A-Za-z0-9._-]+$/,
                  message: '仅允许字母、数字、.、_ 和 -',
                },
              ]}
            >
              <Input placeholder="例如 context7 或 my-mcp" />
            </Form.Item>
            <Form.Item
              name="enabled"
              label="启用"
              valuePropName="checked"
              style={{ flex: '0 0 72px' }}
            >
              <Switch />
            </Form.Item>
          </Flex>

          <Flex gap={12} align="end">
            <Form.Item
              name="transport"
              label="传输方式"
              style={{ flex: 1 }}
              rules={[{ required: true }]}
            >
              <Segmented options={transportOptions} />
            </Form.Item>
            <Form.Item
              name="timeoutMs"
              label="超时 (ms，可选)"
              style={{ flex: '0 0 180px' }}
            >
              <InputNumber
                min={1000}
                step={1000}
                style={{ width: '100%' }}
                placeholder="例如 60000"
              />
            </Form.Item>
          </Flex>

          {watchedTransport === 'stdio' ? (
            <>
              <Form.Item
                name="command"
                label="启动命令 (command)"
                rules={[{ required: true, message: '请填写启动命令' }]}
              >
                <Input placeholder="例如 npx、uvx 或 /path/to/bin" />
              </Form.Item>
              <Form.Item name="argsText" label="参数列表 (args，每行一个参数)">
                <Input.TextArea
                  rows={3}
                  placeholder={'-y\n@modelcontextprotocol/server-redis'}
                />
              </Form.Item>
              <Form.Item name="cwd" label="工作目录 (cwd，可选)">
                <Input placeholder="默认使用客户端当前目录" />
              </Form.Item>
            </>
          ) : (
            <Form.Item
              name="url"
              label="服务地址 (url)"
              rules={[
                { required: true, message: '请填写 http:// 或 https:// URL' },
                {
                  pattern: /^https?:\/\//i,
                  message: '仅支持 http:// 或 https:// 协议',
                },
              ]}
            >
              <Input placeholder="https://mcp.example.com/mcp" />
            </Form.Item>
          )}

          <KeyValueFormList
            name="env"
            label="环境变量 (env)"
            addLabel="添加环境变量"
            keyPlaceholder="变量名，如 API_TOKEN"
          />

          <KeyValueFormList
            name="headers"
            label="请求头 (headers)"
            addLabel="添加请求头"
            keyPlaceholder="Header 名，如 Authorization"
          />
        </Form>
      </Modal>
    </>
  )
}

export default McpManagerTab
