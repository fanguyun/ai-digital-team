import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Flex,
  Form,
  Input,
  Popconfirm,
  Select,
  Tag,
} from 'antd'
import { Plus, RefreshCw, Save, Trash2 } from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

const OPS_PRESETS_QUERY = gql`
  query OpsPresetsSettings {
    opsPresets {
      id
      key
      name
      kubeContext
      env
      namespaces {
        name
        apps {
          name
          workload
          container
        }
      }
    }
  }
`

const PROBE_CONTEXTS_QUERY = gql`
  query ProbeKubeContexts {
    probeKubeContexts {
      available
      contexts
      error
    }
  }
`

const SAVE_OPS_PRESET = gql`
  mutation SaveOpsPreset($input: SaveOpsPresetInput!) {
    saveOpsPreset(input: $input) {
      id
      key
      name
      kubeContext
      env
      namespaces {
        name
        apps {
          name
          workload
          container
        }
      }
    }
  }
`

const DELETE_OPS_PRESET = gql`
  mutation DeleteOpsPreset($key: String!) {
    deleteOpsPreset(key: $key)
  }
`

const ENV_COLORS = {
  dev: 'blue',
  staging: 'orange',
  prod: 'red',
}

const emptyPreset = () => ({
  key: '',
  name: '',
  kubeContext: '',
  env: 'staging',
  namespaces: [
    {
      name: '',
      apps: [{ name: '', workload: '', container: '' }],
    },
  ],
})

export default function OpsPresetsSettings() {
  const { data, loading, error, refetch } = useQuery(OPS_PRESETS_QUERY, {
    fetchPolicy: 'cache-and-network',
  })
  const {
    data: probeData,
    loading: probing,
    refetch: runProbe,
  } = useQuery(PROBE_CONTEXTS_QUERY, {
    skip: true,
    fetchPolicy: 'no-cache',
  })
  const [savePreset, { loading: saving }] = useMutation(SAVE_OPS_PRESET)
  const [deletePreset] = useMutation(DELETE_OPS_PRESET)

  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState(null)
  const [contexts, setContexts] = useState([])
  const [probeMessage, setProbeMessage] = useState(null)

  const presets = data?.opsPresets || []

  const handleProbe = async () => {
    setProbeMessage(null)
    try {
      const result = await runProbe()
      const payload = result?.data?.probeKubeContexts
      if (payload?.available) {
        setContexts(payload.contexts || [])
        setProbeMessage(
          payload.contexts?.length
            ? `已探测到 ${payload.contexts.length} 个本机 kubectl context`
            : 'kubectl 可用，但未发现已配置的 context'
        )
      } else {
        setProbeMessage(payload?.error || '未能探测本机 kubectl context')
      }
    } catch (probeError) {
      setProbeMessage(probeError.message || '探测失败')
    }
  }

  const updateNamespace = (nsIndex, patch) => {
    setEditing((current) => {
      const next = current.namespaces.map((ns, index) =>
        index === nsIndex ? { ...ns, ...patch } : ns
      )
      return { ...current, namespaces: next }
    })
  }

  const updateApp = (nsIndex, appIndex, patch) => {
    setEditing((current) => {
      const next = current.namespaces.map((ns, index) => {
        if (index !== nsIndex) return ns
        return {
          ...ns,
          apps: ns.apps.map((app, aIdx) =>
            aIdx === appIndex ? { ...app, ...patch } : app
          ),
        }
      })
      return { ...current, namespaces: next }
    })
  }

  const handleSave = async () => {
    if (!editing) return
    setNotice(null)
    try {
      await savePreset({
        variables: {
          input: {
            key: editing.key.trim(),
            name: editing.name.trim(),
            kubeContext: editing.kubeContext.trim(),
            env: editing.env,
            namespaces: editing.namespaces.map((ns) => ({
              name: ns.name.trim(),
              apps: ns.apps.map((app) => ({
                name: app.name.trim(),
                workload: app.workload?.trim() || undefined,
                container: app.container?.trim() || undefined,
              })),
            })),
          },
        },
      })
      setNotice({ type: 'success', text: `已保存预设「${editing.name}」` })
      setEditing(null)
      await refetch()
    } catch (saveError) {
      setNotice({ type: 'error', text: saveError.message || '保存失败' })
    }
  }

  const handleDelete = async (key) => {
    setNotice(null)
    try {
      await deletePreset({ variables: { key } })
      setNotice({ type: 'success', text: `已删除预设 ${key}` })
      if (editing?.key === key) setEditing(null)
      await refetch()
    } catch (delError) {
      setNotice({ type: 'error', text: delError.message || '删除失败' })
    }
  }

  const contextList =
    contexts.length > 0
      ? contexts
      : probeData?.probeKubeContexts?.contexts || []

  return (
    <div className="ops-presets-settings">
      <Flex
        justify="space-between"
        align="center"
        wrap="wrap"
        gap={10}
        style={{ marginBottom: 14 }}
      >
        <div>
          <h3 style={{ margin: 0 }}>Kubernetes 运维预设</h3>
          <p className="task-board-hint" style={{ margin: '4px 0 0' }}>
            仅保存本机 kubectl context 名称、命名空间与应用标识，不保存任何
            kubeconfig 凭证或密钥。
          </p>
        </div>
        <Flex gap={8} wrap="wrap">
          <Button
            icon={<RefreshCw size={14} />}
            loading={probing}
            onClick={() => void handleProbe()}
          >
            探测本机 Context
          </Button>
          <Button
            type="primary"
            icon={<Plus size={14} />}
            onClick={() => {
              setNotice(null)
              setEditing(emptyPreset())
            }}
          >
            新增集群预设
          </Button>
        </Flex>
      </Flex>

      {probeMessage && (
        <Alert
          type="info"
          showIcon
          title={probeMessage}
          style={{ marginBottom: 12 }}
        />
      )}
      {notice && (
        <Alert
          type={notice.type}
          showIcon
          title={notice.text}
          closable
          onClose={() => setNotice(null)}
          style={{ marginBottom: 12 }}
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title={error.message}
          style={{ marginBottom: 12 }}
        />
      )}

      {editing && (
        <Card
          size="small"
          title={
            presets.some((item) => item.key === editing.key)
              ? `编辑预设：${editing.name || editing.key}`
              : '新增集群预设'
          }
          style={{ marginBottom: 16 }}
        >
          <Form layout="vertical">
            <Flex gap={12} wrap="wrap">
              <Form.Item
                label="预设 key"
                style={{ minWidth: 180, flex: '1 1 180px' }}
              >
                <Input
                  aria-label="预设 key"
                  placeholder="例如：staging-cluster"
                  value={editing.key}
                  onChange={(e) =>
                    setEditing((curr) => ({ ...curr, key: e.target.value }))
                  }
                />
              </Form.Item>
              <Form.Item
                label="集群显示名称"
                style={{ minWidth: 200, flex: '1 1 200px' }}
              >
                <Input
                  aria-label="集群显示名称"
                  placeholder="例如：测试集群"
                  value={editing.name}
                  onChange={(e) =>
                    setEditing((curr) => ({ ...curr, name: e.target.value }))
                  }
                />
              </Form.Item>
              <Form.Item label="环境级别" style={{ minWidth: 140 }}>
                <Select
                  aria-label="环境级别"
                  value={editing.env}
                  onChange={(value) =>
                    setEditing((curr) => ({ ...curr, env: value }))
                  }
                  options={[
                    { value: 'dev', label: 'dev（开发）' },
                    { value: 'staging', label: 'staging（测试/预发）' },
                    { value: 'prod', label: 'prod（生产 · 仅输出命令）' },
                  ]}
                />
              </Form.Item>
            </Flex>

            <Form.Item
              label="kubectl Context"
              extra="可先点右上角「探测本机 Context」自动填充，也可直接输入。"
            >
              {contextList.length > 0 ? (
                <Select
                  showSearch
                  aria-label="kubectl Context"
                  placeholder="选择本机 context"
                  value={editing.kubeContext || undefined}
                  onChange={(value) =>
                    setEditing((curr) => ({ ...curr, kubeContext: value }))
                  }
                  options={contextList.map((ctx) => ({
                    value: ctx,
                    label: ctx,
                  }))}
                />
              ) : (
                <Input
                  aria-label="kubectl Context"
                  placeholder="例如：k8s-staging"
                  value={editing.kubeContext}
                  onChange={(e) =>
                    setEditing((curr) => ({
                      ...curr,
                      kubeContext: e.target.value,
                    }))
                  }
                />
              )}
            </Form.Item>

            <div className="ops-preset-namespaces">
              <Flex
                justify="space-between"
                align="center"
                style={{ marginBottom: 8 }}
              >
                <strong>命名空间与应用</strong>
                <Button
                  size="small"
                  icon={<Plus size={13} />}
                  onClick={() =>
                    setEditing((curr) => ({
                      ...curr,
                      namespaces: [
                        ...curr.namespaces,
                        {
                          name: '',
                          apps: [{ name: '', workload: '', container: '' }],
                        },
                      ],
                    }))
                  }
                >
                  添加命名空间
                </Button>
              </Flex>

              {editing.namespaces.map((ns, nsIndex) => (
                <Card
                  key={`ns-${nsIndex}`}
                  size="small"
                  style={{ marginBottom: 10 }}
                  title={
                    <Flex gap={8} align="center">
                      <Input
                        size="small"
                        aria-label={`命名空间 ${nsIndex + 1}`}
                        placeholder="命名空间名，如 trade"
                        value={ns.name}
                        style={{ maxWidth: 220 }}
                        onChange={(e) =>
                          updateNamespace(nsIndex, { name: e.target.value })
                        }
                      />
                      <Button
                        size="small"
                        icon={<Plus size={12} />}
                        onClick={() =>
                          updateNamespace(nsIndex, {
                            apps: [
                              ...ns.apps,
                              { name: '', workload: '', container: '' },
                            ],
                          })
                        }
                      >
                        添加应用
                      </Button>
                    </Flex>
                  }
                  extra={
                    editing.namespaces.length > 1 && (
                      <Button
                        size="small"
                        danger
                        type="text"
                        icon={<Trash2 size={13} />}
                        onClick={() =>
                          setEditing((curr) => ({
                            ...curr,
                            namespaces: curr.namespaces.filter(
                              (_, idx) => idx !== nsIndex
                            ),
                          }))
                        }
                      />
                    )
                  }
                >
                  {ns.apps.map((app, appIndex) => (
                    <Flex
                      key={`app-${nsIndex}-${appIndex}`}
                      gap={8}
                      wrap="wrap"
                      align="center"
                      style={{ marginBottom: 8 }}
                    >
                      <Input
                        size="small"
                        placeholder="应用名，如 order-service"
                        aria-label={`应用名 ${nsIndex + 1}-${appIndex + 1}`}
                        value={app.name}
                        style={{ width: 180 }}
                        onChange={(e) =>
                          updateApp(nsIndex, appIndex, { name: e.target.value })
                        }
                      />
                      <Input
                        size="small"
                        placeholder="workload（默认 deployment/应用名）"
                        value={app.workload}
                        style={{ width: 220 }}
                        onChange={(e) =>
                          updateApp(nsIndex, appIndex, {
                            workload: e.target.value,
                          })
                        }
                      />
                      <Input
                        size="small"
                        placeholder="container（默认同应用名）"
                        value={app.container}
                        style={{ width: 180 }}
                        onChange={(e) =>
                          updateApp(nsIndex, appIndex, {
                            container: e.target.value,
                          })
                        }
                      />
                      {ns.apps.length > 1 && (
                        <Button
                          size="small"
                          danger
                          type="text"
                          icon={<Trash2 size={13} />}
                          onClick={() =>
                            updateNamespace(nsIndex, {
                              apps: ns.apps.filter(
                                (_, idx) => idx !== appIndex
                              ),
                            })
                          }
                        />
                      )}
                    </Flex>
                  ))}
                </Card>
              ))}
            </div>

            <Flex gap={8} justify="end">
              <Button onClick={() => setEditing(null)}>取消</Button>
              <Button
                type="primary"
                icon={<Save size={14} />}
                loading={saving}
                onClick={() => void handleSave()}
              >
                保存预设
              </Button>
            </Flex>
          </Form>
        </Card>
      )}

      {loading && presets.length === 0 ? (
        <p className="task-board-empty">正在读取运维预设…</p>
      ) : presets.length === 0 ? (
        <Alert
          type="info"
          showIcon
          title="尚未配置集群预设"
          description="点击「新增集群预设」，先配置你的 kubectl context、命名空间与应用；之后即可在「场景快启」和快捷命令条（部署 / 日志 / 健康）中一键选择。"
        />
      ) : (
        <div className="ops-preset-list">
          {presets.map((preset) => {
            const appCount = preset.namespaces.reduce(
              (sum, ns) => sum + (ns.apps?.length || 0),
              0
            )
            return (
              <Card
                key={preset.key}
                size="small"
                style={{ marginBottom: 10 }}
                title={
                  <Flex gap={8} align="center">
                    <span>{preset.name}</span>
                    <Tag color={ENV_COLORS[preset.env] || 'default'}>
                      {preset.env}
                    </Tag>
                    <code>{preset.kubeContext}</code>
                  </Flex>
                }
                extra={
                  <Flex gap={6}>
                    <Button
                      size="small"
                      onClick={() =>
                        setEditing({
                          key: preset.key,
                          name: preset.name,
                          kubeContext: preset.kubeContext,
                          env: preset.env,
                          namespaces: preset.namespaces.map((ns) => ({
                            name: ns.name,
                            apps: ns.apps.map((app) => ({ ...app })),
                          })),
                        })
                      }
                    >
                      编辑
                    </Button>
                    <Popconfirm
                      title={`删除预设「${preset.name}」？`}
                      okText="删除"
                      cancelText="取消"
                      onConfirm={() => void handleDelete(preset.key)}
                    >
                      <Button size="small" danger type="text">
                        删除
                      </Button>
                    </Popconfirm>
                  </Flex>
                }
              >
                <span className="task-muted">
                  key: {preset.key} · {preset.namespaces.length} 个命名空间 ·{' '}
                  {appCount} 个应用
                </span>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
