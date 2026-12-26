import { useEffect, useMemo, useRef, useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Checkbox,
  Flex,
  Form,
  Input,
  Modal,
  Select,
  Tag,
} from 'antd'
import {
  Activity,
  FileSearch,
  Menu,
  RefreshCw,
  Rocket,
  RotateCcw,
  Settings,
  ShieldAlert,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'
import MarkdownDocument from 'src/components/MarkdownDocument/MarkdownDocument'

export const RUNBOOK_DATA_QUERY = gql`
  query RunbookCenterData {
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
    runbookRuns(limit: 20) {
      id
      scenarioKey
      title
      presetKey
      presetName
      kubeContext
      env
      namespace
      appName
      workload
      container
      status
      previousImage
      targetImage
      commandPreview
      rollbackCommand
      reportPath
      summary
      error
      createdAt
    }
  }
`

const RUNBOOK_REPORT_QUERY = gql`
  query RunbookReportContent($id: ID!) {
    runbookReportContent(id: $id)
  }
`

const PREPARE_DEPLOY = gql`
  mutation PrepareK8sImageDeploy($input: PrepareK8sDeployInput!) {
    prepareK8sImageDeploy(input: $input) {
      id
      scenarioKey
      title
      presetKey
      presetName
      kubeContext
      env
      namespace
      appName
      workload
      container
      status
      previousImage
      targetImage
      commandPreview
      rollbackCommand
      reportPath
      summary
      error
      createdAt
    }
  }
`

const CONFIRM_DEPLOY = gql`
  mutation ConfirmK8sImageDeploy($id: ID!, $expectedTargetImage: String!) {
    confirmK8sImageDeploy(id: $id, expectedTargetImage: $expectedTargetImage) {
      id
      scenarioKey
      title
      presetKey
      presetName
      kubeContext
      env
      namespace
      appName
      workload
      container
      status
      previousImage
      targetImage
      commandPreview
      rollbackCommand
      reportPath
      summary
      error
      createdAt
    }
  }
`

const CANCEL_DEPLOY = gql`
  mutation CancelK8sImageDeploy($id: ID!) {
    cancelK8sImageDeploy(id: $id) {
      id
      status
      summary
    }
  }
`

const VERIFY_DEPLOY = gql`
  mutation VerifyK8sDeployment($id: ID!) {
    verifyK8sDeployment(id: $id) {
      id
      status
      reportPath
      summary
      error
    }
  }
`

const RUN_LOG_ANALYSIS = gql`
  mutation RunK8sLogAnalysis($input: RunK8sReadonlyInput!) {
    runK8sLogAnalysis(input: $input) {
      id
      scenarioKey
      title
      status
      reportPath
      summary
      error
      createdAt
    }
  }
`

const RUN_HEALTH_REPORT = gql`
  mutation RunK8sHealthReport($input: RunK8sReadonlyInput!) {
    runK8sHealthReport(input: $input) {
      id
      scenarioKey
      title
      status
      reportPath
      summary
      error
      createdAt
    }
  }
`

const DISPATCH_AGENT_ANALYSIS = gql`
  mutation DispatchRunbookAgentAnalysis(
    $id: ID!
    $tool: String!
    $extraPrompt: String
  ) {
    dispatchRunbookAgentAnalysis(
      id: $id
      tool: $tool
      extraPrompt: $extraPrompt
    ) {
      taskId
      taskTitle
      tool
      agentSlug
    }
  }
`

const AGENT_TOOL_OPTIONS = [
  {
    value: 'codex',
    label: (
      <Flex align="center" gap={6}>
        <AgentToolIcon tool="codex" size={14} />
        <span>Codex</span>
      </Flex>
    ),
  },
  {
    value: 'deepseek-harness',
    label: (
      <Flex align="center" gap={6}>
        <AgentToolIcon tool="deepseek-harness" size={14} />
        <span>DeepSeek Harness (dsh)</span>
      </Flex>
    ),
  },
  {
    value: 'antigravity',
    label: (
      <Flex align="center" gap={6}>
        <AgentToolIcon tool="antigravity" size={14} />
        <span>Antigravity (agy)</span>
      </Flex>
    ),
  },
]

const SCENARIOS = [
  {
    key: 'k8s-deploy-image',
    label: '镜像部署与校验',
    badge: '受控变更',
    description:
      '仅更新指定容器镜像，预检后二次确认，自动校验状态并保留快速回退。',
    icon: Rocket,
  },
  {
    key: 'k8s-log-analysis',
    label: '只读日志分析',
    badge: '纯只读',
    description:
      '采集 Pod 状态、近期日志与 Warning 事件，聚类异常特征输出排查简报。',
    icon: FileSearch,
  },
  {
    key: 'k8s-health-report',
    label: '应用健康简报',
    badge: '纯只读',
    description: '巡检副本就绪、重启次数、CrashLoop/OOM、资源占用与异常事件。',
    icon: Activity,
  },
]

const STATUS_META = {
  AWAITING_CONFIRM: { label: '待确认', color: 'gold' },
  RUNNING: { label: '执行中', color: 'processing' },
  COMPLETED: { label: '已完成', color: 'success' },
  COMMAND_ONLY: { label: '待人工执行', color: 'purple' },
  FAILED: { label: '失败/取消', color: 'error' },
}

const ENV_COLOR = {
  dev: 'blue',
  staging: 'orange',
  prod: 'red',
}

export default function RunbookCenter({
  onOpenSidebar,
  onOpenOpsPresets,
  onOpenTask,
  openRunbookId = null,
  onOpenRunbookHandled,
}) {
  const { data, loading, error, refetch } = useQuery(RUNBOOK_DATA_QUERY, {
    fetchPolicy: 'cache-and-network',
  })
  const [prepareDeploy, { loading: preparing }] = useMutation(PREPARE_DEPLOY)
  const [confirmDeploy, { loading: confirming }] = useMutation(CONFIRM_DEPLOY)
  const [cancelDeploy] = useMutation(CANCEL_DEPLOY)
  const [verifyDeploy, { loading: verifying }] = useMutation(VERIFY_DEPLOY)
  const [runLogAnalysis, { loading: analyzing }] = useMutation(RUN_LOG_ANALYSIS)
  const [runHealthReport, { loading: checking }] =
    useMutation(RUN_HEALTH_REPORT)
  const [dispatchAgentAnalysis, { loading: dispatchingAgent }] = useMutation(
    DISPATCH_AGENT_ANALYSIS
  )

  const presets = useMemo(() => data?.opsPresets || [], [data])
  const runs = useMemo(() => data?.runbookRuns || [], [data])

  const [scenarioKey, setScenarioKey] = useState('k8s-deploy-image')
  const [presetKey, setPresetKey] = useState(null)
  const [namespace, setNamespace] = useState(null)
  const [appName, setAppName] = useState(null)
  const [targetImage, setTargetImage] = useState('')
  const [since, setSince] = useState('1h')
  const [tailLines, setTailLines] = useState(200)
  const [previous, setPrevious] = useState(false)
  const [confirmRun, setConfirmRun] = useState(null)
  const [selectedRunId, setSelectedRunId] = useState(null)
  const [notice, setNotice] = useState(null)
  const [agentTool, setAgentTool] = useState('codex')
  const [extraPrompt, setExtraPrompt] = useState('')
  const [dispatchedTask, setDispatchedTask] = useState(null)

  const activePreset = useMemo(
    () => presets.find((item) => item.key === presetKey) || presets[0] || null,
    [presetKey, presets]
  )
  const namespaces = useMemo(
    () => activePreset?.namespaces || [],
    [activePreset]
  )
  const activeNamespace = useMemo(
    () =>
      namespaces.find((item) => item.name === namespace) ||
      namespaces[0] ||
      null,
    [namespace, namespaces]
  )
  const apps = useMemo(() => activeNamespace?.apps || [], [activeNamespace])
  const activeApp = useMemo(
    () => apps.find((item) => item.name === appName) || apps[0] || null,
    [appName, apps]
  )

  useEffect(() => {
    if (!presetKey && presets[0]) setPresetKey(presets[0].key)
  }, [presetKey, presets])
  useEffect(() => {
    if (
      activePreset &&
      (!namespace || !namespaces.some((item) => item.name === namespace))
    ) {
      setNamespace(namespaces[0]?.name || null)
    }
  }, [activePreset, namespace, namespaces])
  useEffect(() => {
    if (
      activeNamespace &&
      (!appName || !apps.some((item) => item.name === appName))
    ) {
      setAppName(apps[0]?.name || null)
    }
  }, [activeNamespace, appName, apps])

  const handledOpenIdRef = useRef(null)
  useEffect(() => {
    if (!openRunbookId) {
      handledOpenIdRef.current = null
      return
    }
    if (!runs.length || handledOpenIdRef.current === openRunbookId) return
    const targetRun = runs.find((item) => item.id === openRunbookId)
    if (!targetRun) return
    handledOpenIdRef.current = openRunbookId
    setSelectedRunId(targetRun.id)
    if (targetRun.status === 'AWAITING_CONFIRM') {
      setConfirmRun(targetRun)
    }
    onOpenRunbookHandled?.()
  }, [onOpenRunbookHandled, openRunbookId, runs])

  const selectedRun = useMemo(() => {
    if (selectedRunId) {
      return runs.find((item) => item.id === selectedRunId) || null
    }
    return runs.find((item) => Boolean(item.reportPath)) || runs[0] || null
  }, [runs, selectedRunId])

  const { data: reportData, loading: reportLoading } = useQuery(
    RUNBOOK_REPORT_QUERY,
    {
      variables: { id: selectedRun?.id },
      skip: !selectedRun?.reportPath,
      fetchPolicy: 'network-only',
    }
  )

  const handleRun = async () => {
    if (!activePreset || !activeNamespace || !activeApp) return
    setNotice(null)
    try {
      if (scenarioKey === 'k8s-deploy-image') {
        const image = targetImage.trim()
        if (!image) {
          setNotice({ type: 'warning', text: '请先输入目标镜像 ID' })
          return
        }
        const res = await prepareDeploy({
          variables: {
            input: {
              presetKey: activePreset.key,
              namespace: activeNamespace.name,
              appName: activeApp.name,
              targetImage: image,
            },
          },
        })
        setConfirmRun(res.data.prepareK8sImageDeploy)
        return
      }

      if (scenarioKey === 'k8s-log-analysis') {
        const res = await runLogAnalysis({
          variables: {
            input: {
              presetKey: activePreset.key,
              namespace: activeNamespace.name,
              appName: activeApp.name,
              since,
              tailLines,
              previous,
            },
          },
        })
        const created = res.data.runK8sLogAnalysis
        setSelectedRunId(created.id)
        setNotice({
          type: created.status === 'COMPLETED' ? 'success' : 'error',
          text: created.summary || '日志分析已结束',
        })
        await refetch()
        return
      }

      const res = await runHealthReport({
        variables: {
          input: {
            presetKey: activePreset.key,
            namespace: activeNamespace.name,
            appName: activeApp.name,
          },
        },
      })
      const created = res.data.runK8sHealthReport
      setSelectedRunId(created.id)
      setNotice({
        type: created.status === 'COMPLETED' ? 'success' : 'error',
        text: created.summary || '健康简报已生成',
      })
      await refetch()
    } catch (runError) {
      setNotice({ type: 'error', text: runError.message || '执行失败' })
    }
  }

  const handleConfirmDeploy = async () => {
    if (!confirmRun) return
    setNotice(null)
    try {
      const res = await confirmDeploy({
        variables: {
          id: confirmRun.id,
          expectedTargetImage: confirmRun.targetImage,
        },
      })
      const finished = res.data.confirmK8sImageDeploy
      setConfirmRun(null)
      setSelectedRunId(finished.id)
      setNotice({
        type:
          finished.status === 'COMPLETED'
            ? 'success'
            : finished.status === 'COMMAND_ONLY'
              ? 'info'
              : 'error',
        text: finished.summary || '已完成',
      })
      await refetch()
    } catch (confirmError) {
      setNotice({ type: 'error', text: confirmError.message || '确认执行失败' })
    }
  }

  const handleCancelConfirm = async () => {
    if (!confirmRun) return
    const currentId = confirmRun.id
    setConfirmRun(null)
    await cancelDeploy({ variables: { id: currentId } }).catch(() => {})
    await refetch()
  }

  const handleQuickRollback = async (run) => {
    if (!run?.previousImage) return
    setNotice(null)
    try {
      const res = await prepareDeploy({
        variables: {
          input: {
            presetKey: run.presetKey,
            namespace: run.namespace,
            appName: run.appName,
            targetImage: run.previousImage,
          },
        },
      })
      setConfirmRun(res.data.prepareK8sImageDeploy)
    } catch (rbError) {
      setNotice({ type: 'error', text: rbError.message || '准备回退失败' })
    }
  }

  const handleVerify = async (run) => {
    if (!run) return
    setNotice(null)
    try {
      const res = await verifyDeploy({ variables: { id: run.id } })
      setSelectedRunId(res.data.verifyK8sDeployment.id)
      setNotice({
        type: 'success',
        text: res.data.verifyK8sDeployment.summary,
      })
      await refetch()
    } catch (verifyError) {
      setNotice({ type: 'error', text: verifyError.message || '重新校验失败' })
    }
  }

  const handleDispatchAgent = async (run) => {
    if (!run?.reportPath) return
    setNotice(null)
    setDispatchedTask(null)
    try {
      const trimmedExtra = extraPrompt.trim()
      const res = await dispatchAgentAnalysis({
        variables: {
          id: run.id,
          tool: agentTool,
          ...(trimmedExtra ? { extraPrompt: trimmedExtra } : {}),
        },
      })
      const created = res.data.dispatchRunbookAgentAnalysis
      setDispatchedTask(created)
      setNotice({
        type: 'success',
        text: `已派发只读深度分析任务：${created.taskTitle}`,
      })
    } catch (dispatchError) {
      setNotice({
        type: 'error',
        text: dispatchError.message || '派发深度分析任务失败',
      })
    }
  }

  const busy = preparing || analyzing || checking

  return (
    <section className="workspace-view runbook-center">
      <div className="page-intro">
        <button
          type="button"
          className="mobile-menu"
          onClick={onOpenSidebar}
          aria-label="打开导航"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="section-kicker">运维快启</div>
          <h1>场景快启</h1>
          <p>
            选择预设集群、命名空间与应用，执行受控镜像部署校验、只读日志分析或健康简报。所有简报均保存在本地产物空间，不污染项目
            Git。
          </p>
        </div>
        <Flex gap={8} style={{ marginLeft: 'auto' }} align="center">
          <Button
            icon={<Settings size={15} />}
            onClick={() => onOpenOpsPresets?.()}
          >
            管理运维预设
          </Button>
          <Button
            icon={<RefreshCw size={15} />}
            onClick={() => void refetch()}
            loading={loading}
          >
            刷新
          </Button>
        </Flex>
      </div>

      <div
        className="runbook-scenario-grid"
        role="tablist"
        aria-label="运维场景"
      >
        {SCENARIOS.map((item) => {
          const Icon = item.icon
          const active = scenarioKey === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`runbook-scenario-card ${active ? 'is-active' : ''}`}
              onClick={() => setScenarioKey(item.key)}
            >
              <Flex justify="space-between" align="center">
                <span className="runbook-scenario-icon">
                  <Icon size={17} aria-hidden="true" />
                </span>
                <Tag
                  color={item.key === 'k8s-deploy-image' ? 'orange' : 'green'}
                >
                  {item.badge}
                </Tag>
              </Flex>
              <strong>{item.label}</strong>
              <p>{item.description}</p>
            </button>
          )
        })}
      </div>

      {error && (
        <Alert
          type="error"
          showIcon
          title={error.message}
          style={{ marginBottom: 14 }}
        />
      )}
      {notice && (
        <Alert
          type={notice.type}
          showIcon
          title={notice.text}
          closable
          onClose={() => {
            setNotice(null)
            setDispatchedTask(null)
          }}
          action={
            dispatchedTask && onOpenTask ? (
              <Button
                size="small"
                type="link"
                onClick={() => onOpenTask(dispatchedTask.taskId)}
              >
                前往任务查看
              </Button>
            ) : undefined
          }
          style={{ marginBottom: 14 }}
        />
      )}

      <Card size="small" style={{ marginBottom: 16 }}>
        {presets.length === 0 ? (
          <Alert
            type="info"
            showIcon
            title="还没有配置 Kubernetes 集群预设"
            description="请先在「设置 → 运维预设」配置集群 context、命名空间与应用（支持一键探测本机 kubectl config）。"
            action={
              <Button
                type="primary"
                size="small"
                onClick={() => onOpenOpsPresets?.()}
              >
                去配置预设
              </Button>
            }
          />
        ) : (
          <Form layout="vertical">
            <Flex gap={12} wrap="wrap" align="end">
              <Form.Item
                label="集群预设"
                style={{ minWidth: 200, flex: '1 1 200px', marginBottom: 8 }}
              >
                <Select
                  aria-label="选择集群预设"
                  value={activePreset?.key}
                  onChange={(value) => setPresetKey(value)}
                  options={presets.map((preset) => ({
                    value: preset.key,
                    label: `${preset.name} (${preset.env})`,
                  }))}
                />
              </Form.Item>
              <Form.Item
                label="命名空间"
                style={{ minWidth: 160, flex: '1 1 160px', marginBottom: 8 }}
              >
                <Select
                  aria-label="选择命名空间"
                  value={activeNamespace?.name}
                  onChange={(value) => setNamespace(value)}
                  options={namespaces.map((ns) => ({
                    value: ns.name,
                    label: ns.name,
                  }))}
                />
              </Form.Item>
              <Form.Item
                label="应用"
                style={{ minWidth: 180, flex: '1 1 180px', marginBottom: 8 }}
              >
                <Select
                  aria-label="选择应用"
                  value={activeApp?.name}
                  onChange={(value) => setAppName(value)}
                  options={apps.map((app) => ({
                    value: app.name,
                    label: app.name,
                  }))}
                />
              </Form.Item>

              {scenarioKey === 'k8s-deploy-image' && (
                <Form.Item
                  label="目标镜像 ID"
                  style={{ minWidth: 280, flex: '2 1 280px', marginBottom: 8 }}
                >
                  <Input
                    aria-label="目标镜像 ID"
                    placeholder="例如：registry.example.com/trade/order:1.2.3"
                    value={targetImage}
                    onChange={(e) => setTargetImage(e.target.value)}
                  />
                </Form.Item>
              )}

              {scenarioKey === 'k8s-log-analysis' && (
                <>
                  <Form.Item
                    label="时间窗口"
                    style={{ minWidth: 160, marginBottom: 8 }}
                  >
                    <Select
                      aria-label="日志时间窗口"
                      value={since}
                      onChange={setSince}
                      options={[
                        { value: '15m', label: '近 15 分钟' },
                        { value: '1h', label: '近 1 小时' },
                        { value: '6h', label: '近 6 小时' },
                        { value: '24h', label: '近 24 小时' },
                        { value: '72h', label: '近 72 小时（低频）' },
                        { value: '168h', label: '近 7 天（低频）' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    label="尾部行数"
                    style={{ minWidth: 112, marginBottom: 8 }}
                  >
                    <Select
                      aria-label="日志尾部行数"
                      value={tailLines}
                      onChange={setTailLines}
                      options={[
                        { value: 200, label: '200 行' },
                        { value: 500, label: '500 行' },
                        { value: 1000, label: '1000 行' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item style={{ marginBottom: 12 }}>
                    <Checkbox
                      checked={previous}
                      onChange={(e) => setPrevious(e.target.checked)}
                    >
                      查看重启前日志 (--previous)
                    </Checkbox>
                  </Form.Item>
                </>
              )}

              <Form.Item style={{ marginBottom: 8 }}>
                <Button
                  type="primary"
                  loading={busy}
                  onClick={() => void handleRun()}
                >
                  {scenarioKey === 'k8s-deploy-image'
                    ? '预检并核对变更'
                    : scenarioKey === 'k8s-log-analysis'
                      ? '运行只读日志分析'
                      : '生成健康简报'}
                </Button>
              </Form.Item>
            </Flex>
            {activePreset && activeApp && (
              <div className="task-muted" style={{ fontSize: 12 }}>
                目标上下文：<code>{activePreset.kubeContext}</code> · 环境{' '}
                <Tag color={ENV_COLOR[activePreset.env] || 'default'}>
                  {activePreset.env}
                </Tag>{' '}
                · <code>{activeApp.workload}</code>（容器{' '}
                <code>{activeApp.container}</code>）
                {scenarioKey === 'k8s-deploy-image' &&
                  activePreset.env === 'prod' &&
                  ' · 生产环境仅生成核对单与手工命令，不会自动执行变更'}
              </div>
            )}
          </Form>
        )}
      </Card>

      <div className="runbook-workspace-grid">
        <Card
          size="small"
          title="最近执行记录"
          className="runbook-history-card"
        >
          {runs.length === 0 ? (
            <p className="task-board-empty">暂无执行记录。</p>
          ) : (
            <div className="runbook-history-list">
              {runs.map((run) => {
                const meta = STATUS_META[run.status] || {
                  label: run.status,
                  color: 'default',
                }
                const active = selectedRun?.id === run.id
                return (
                  <button
                    key={run.id}
                    type="button"
                    className={`runbook-history-item ${active ? 'is-active' : ''}`}
                    onClick={() => setSelectedRunId(run.id)}
                  >
                    <Flex justify="space-between" align="center" gap={6}>
                      <strong className="runbook-history-title">
                        {run.title}
                      </strong>
                      <Tag color={meta.color}>{meta.label}</Tag>
                    </Flex>
                    <span className="task-muted">
                      {run.presetName} · {run.namespace}/{run.appName}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </Card>

        <Card
          size="small"
          title={selectedRun ? selectedRun.title : '简报预览'}
          extra={
            selectedRun && (
              <Flex gap={6} wrap="wrap" align="center">
                {selectedRun.reportPath && (
                  <>
                    <Input
                      size="small"
                      allowClear
                      aria-label="补充深度分析要求"
                      placeholder="可选：补充排查重点（如邮箱、接口或错误码）"
                      style={{ width: 220 }}
                      value={extraPrompt}
                      onChange={(e) => setExtraPrompt(e.target.value)}
                    />
                    <Select
                      size="small"
                      aria-label="选择深度分析本地 Agent"
                      style={{ width: 170 }}
                      value={agentTool}
                      onChange={setAgentTool}
                      options={AGENT_TOOL_OPTIONS}
                    />
                    <Button
                      size="small"
                      type="primary"
                      ghost
                      loading={dispatchingAgent}
                      onClick={() => void handleDispatchAgent(selectedRun)}
                    >
                      交给 Agent 深度分析
                    </Button>
                  </>
                )}
                {selectedRun.scenarioKey === 'k8s-deploy-image' && (
                  <Button
                    size="small"
                    icon={<RefreshCw size={13} />}
                    loading={verifying}
                    onClick={() => void handleVerify(selectedRun)}
                  >
                    重新校验状态
                  </Button>
                )}
                {selectedRun.scenarioKey === 'k8s-deploy-image' &&
                  selectedRun.previousImage && (
                    <Button
                      size="small"
                      danger
                      icon={<RotateCcw size={13} />}
                      onClick={() => void handleQuickRollback(selectedRun)}
                    >
                      快速回退镜像
                    </Button>
                  )}
              </Flex>
            )
          }
        >
          {!selectedRun ? (
            <p className="task-board-empty">
              选择左侧记录或执行一次场景即可查看简报。
            </p>
          ) : selectedRun.status === 'AWAITING_CONFIRM' ? (
            <Alert
              type="warning"
              showIcon
              title="等待二次确认"
              description={selectedRun.summary}
              action={
                <Button
                  size="small"
                  type="primary"
                  onClick={() => setConfirmRun(selectedRun)}
                >
                  打开确认单
                </Button>
              }
            />
          ) : reportLoading ? (
            <p className="task-board-empty">正在读取简报…</p>
          ) : reportData?.runbookReportContent ? (
            <MarkdownDocument content={reportData.runbookReportContent} />
          ) : (
            <p className="task-board-empty">
              {selectedRun.summary || '该记录暂无简报正文。'}
            </p>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(confirmRun)}
        title={
          <Flex gap={8} align="center">
            <ShieldAlert size={18} aria-hidden="true" />
            <span>
              {confirmRun?.env === 'prod'
                ? '生产环境变更核对单（仅生成命令）'
                : '二次确认：仅更新容器镜像'}
            </span>
          </Flex>
        }
        okText={
          confirmRun?.env === 'prod' ? '生成核对单与手工命令' : '确认更新镜像'
        }
        cancelText="取消"
        confirmLoading={confirming}
        onOk={() => void handleConfirmDeploy()}
        onCancel={() => void handleCancelConfirm()}
        width={680}
        destroyOnHidden
      >
        {confirmRun && (
          <div className="runbook-confirm-box">
            <Alert
              type={confirmRun.env === 'prod' ? 'error' : 'warning'}
              showIcon
              title={
                confirmRun.env === 'prod'
                  ? '生产环境（prod）不会自动执行变更，确认后仅生成核对单、校验命令与回退命令供你人工执行。'
                  : '本次操作仅执行 kubectl set image，不修改副本数、环境变量或其他任何配置。'
              }
              style={{ marginBottom: 12 }}
            />
            <div className="runbook-confirm-grid">
              <span>集群预设</span>
              <strong>
                {confirmRun.presetName}（<code>{confirmRun.kubeContext}</code>）
              </strong>
              <span>环境级别</span>
              <Tag color={ENV_COLOR[confirmRun.env] || 'default'}>
                {confirmRun.env}
              </Tag>
              <span>目标应用</span>
              <code>
                {confirmRun.namespace} / {confirmRun.workload}（容器{' '}
                {confirmRun.container}）
              </code>
              <span>当前镜像</span>
              <code>
                {confirmRun.previousImage || '未获取到（请人工确认）'}
              </code>
              <span>目标镜像</span>
              <code>{confirmRun.targetImage}</code>
            </div>
            <div style={{ marginTop: 12 }}>
              <div className="task-muted" style={{ marginBottom: 4 }}>
                唯一变更命令
              </div>
              <pre className="md-source">{confirmRun.commandPreview}</pre>
            </div>
            {confirmRun.rollbackCommand && (
              <div style={{ marginTop: 10 }}>
                <div className="task-muted" style={{ marginBottom: 4 }}>
                  回退命令（保留备用）
                </div>
                <pre className="md-source">{confirmRun.rollbackCommand}</pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </section>
  )
}
