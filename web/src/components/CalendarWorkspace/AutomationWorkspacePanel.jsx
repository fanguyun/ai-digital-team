import { useMemo, useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Checkbox,
  Dropdown,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Switch,
  Tag,
  TimePicker,
  Tooltip,
} from 'antd'
import dayjs from 'dayjs'
import {
  Clock3,
  History,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import {
  diagnoseFailure,
  fallbackToolsFor,
} from 'src/components/ActionCenter/failureDiagnosis'
import AgentToolIcon, {
  formatToolLabel,
} from 'src/components/AgentToolIcon/AgentToolIcon'
import {
  COMPOSER_SKILLS_QUERY,
  isSkillEnabledForTool,
} from 'src/components/ScenarioWorkspace/promptContext'

import AutomationHistoryDrawer, {
  AUTOMATION_OUTPUTS_QUERY,
} from './AutomationHistoryDrawer'

export { AUTOMATION_OUTPUTS_QUERY }

const SAVE_AUTOMATION = gql`
  mutation SaveAutomation($input: SaveAutomationInput!) {
    saveAutomation(input: $input) {
      id
      name
      enabled
      status
    }
  }
`

const TOGGLE_AUTOMATION = gql`
  mutation ToggleAutomation($id: ID!, $enabled: Boolean!) {
    toggleAutomation(id: $id, enabled: $enabled) {
      id
      enabled
      status
    }
  }
`

const DELETE_AUTOMATION = gql`
  mutation DeleteAutomation($id: ID!) {
    deleteAutomation(id: $id)
  }
`

const RUN_AUTOMATION_NOW = gql`
  mutation RunAutomationNow($id: ID!, $tool: String) {
    runAutomationNow(id: $id, tool: $tool) {
      taskId
      runId
      threadKey
      title
      tool
    }
  }
`

const SOURCE_LABELS = {
  flock: 'Flock 托管',
  codex: 'Codex 原生',
  antigravity: 'AGY 原生',
  'deepseek-harness': 'DSH 原生',
}

const STATUS_META = {
  ACTIVE: { label: '启用中', color: 'success' },
  PAUSED: { label: '已停用', color: 'default' },
  MANAGED_EXTERNALLY: { label: '原生托管', color: 'default' },
}

const RUN_STATUS_META = {
  COMPLETED: { label: '上次成功', color: 'success' },
  FAILED: { label: '上次失败', color: 'error' },
  RUNNING: { label: '运行中', color: 'processing' },
  QUEUED: { label: '排队中', color: 'default' },
  WAITING_CONFIRMATION: { label: '待确认', color: 'warning' },
}

const WEEKDAY_OPTIONS = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 0 },
]

const TOOL_OPTIONS = [
  { value: 'codex', label: 'Codex' },
  { value: 'deepseek-harness', label: 'DSH' },
  { value: 'antigravity', label: 'AGY' },
]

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

const toRunTime = (hour = 9, minute = 0) =>
  dayjs()
    .hour(typeof hour === 'number' ? hour : 9)
    .minute(typeof minute === 'number' ? minute : 0)
    .second(0)
    .millisecond(0)

const defaultFormValues = (agents = []) => ({
  id: null,
  name: '',
  description: '',
  tool: 'codex',
  agentSlug: agents[0]?.slug || 'main-agent',
  projectId: undefined,
  readOnly: true,
  enabled: true,
  frequency: 'DAILY',
  runTime: toRunTime(9, 0),
  weekdays: [1, 2, 3, 4, 5],
  intervalHours: 6,
  fallbackTool: null,
  skills: [],
  prompt: '',
})

export default function AutomationWorkspacePanel({
  automations = [],
  projects = [],
  agents = [],
  loading = false,
  onRefresh,
  onOpenThread,
  onOpenRun,
  onOpenTask,
}) {
  const [sourceFilter, setSourceFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [expandedPrompts, setExpandedPrompts] = useState(() => new Set())
  const [runningId, setRunningId] = useState(null)
  const [notice, setNotice] = useState(null)
  const [lastRunResult, setLastRunResult] = useState(null)
  const [historyItem, setHistoryItem] = useState(null)
  const [form] = Form.useForm()

  const selectedTool = Form.useWatch('tool', form) || 'codex'
  const selectedFrequency = Form.useWatch('frequency', form) || 'DAILY'

  const { data: skillsData } = useQuery(COMPOSER_SKILLS_QUERY, {
    fetchPolicy: 'cache-first',
  })

  const openHistoryDrawer = (item) => {
    setHistoryItem(item)
  }

  const [saveAutomation, { loading: saving }] = useMutation(SAVE_AUTOMATION)
  const [toggleAutomation] = useMutation(TOGGLE_AUTOMATION)
  const [deleteAutomation] = useMutation(DELETE_AUTOMATION)
  const [runAutomationNow] = useMutation(RUN_AUTOMATION_NOW)

  const agentNameBySlug = useMemo(() => {
    const map = new Map()
    for (const agent of agents) {
      map.set(agent.slug, agent.name || agent.slug)
    }
    return map
  }, [agents])

  const agentOptions = useMemo(() => {
    if (!agents.length) {
      return [{ value: 'main-agent', label: '数字总经理 (main-agent)' }]
    }
    return agents.map((agent) => ({
      value: agent.slug,
      label: `${agent.name} (${agent.slug})`,
    }))
  }, [agents])

  const skillOptions = useMemo(() => {
    const list = skillsData?.installedSkills || []
    const sorted = [...list].sort((a, b) => {
      const aMatch = isSkillEnabledForTool(a, selectedTool) ? 0 : 1
      const bMatch = isSkillEnabledForTool(b, selectedTool) ? 0 : 1
      if (aMatch !== bMatch) return aMatch - bMatch
      return String(a.name || '').localeCompare(String(b.name || ''))
    })
    return sorted.map((skill) => {
      const enabledForEngine = isSkillEnabledForTool(skill, selectedTool)
      return {
        value: skill.name,
        label: enabledForEngine
          ? skill.name
          : `${skill.name}（当前引擎未挂载）`,
      }
    })
  }, [skillsData, selectedTool])

  const counts = useMemo(() => {
    const result = {
      ALL: automations.length,
      flock: 0,
      codex: 0,
      antigravity: 0,
      'deepseek-harness': 0,
    }
    for (const item of automations) {
      if (result[item.source] !== undefined) {
        result[item.source] += 1
      }
    }
    return result
  }, [automations])

  const filteredAutomations = useMemo(() => {
    return automations.filter((item) => {
      if (sourceFilter !== 'ALL' && item.source !== sourceFilter) return false
      if (statusFilter === 'ENABLED' && !item.enabled) return false
      if (statusFilter === 'PAUSED' && item.enabled) return false
      return true
    })
  }, [automations, sourceFilter, statusFilter])

  const openCreateModal = () => {
    setEditingItem(null)
    setNotice(null)
    form.setFieldsValue(defaultFormValues(agents))
    setModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditingItem(item)
    setNotice(null)
    const sched = item.schedule || {}
    const freq =
      sched.kind === 'WEEKLY' || sched.kind === 'INTERVAL_HOURS'
        ? sched.kind
        : 'DAILY'
    form.setFieldsValue({
      id: item.id,
      name: item.name || '',
      description: item.description || '',
      tool: item.tool || 'codex',
      agentSlug: item.agentSlug || 'main-agent',
      projectId: item.projectId || undefined,
      readOnly: Boolean(item.readOnly),
      fallbackTool: item.fallbackTool || undefined,
      enabled: Boolean(item.enabled),
      frequency: freq,
      runTime: toRunTime(
        typeof sched.hour === 'number' ? sched.hour : 9,
        typeof sched.minute === 'number' ? sched.minute : 0
      ),
      weekdays:
        Array.isArray(sched.weekdays) && sched.weekdays.length > 0
          ? sched.weekdays
          : typeof sched.weekday === 'number'
            ? [sched.weekday]
            : [1, 2, 3, 4, 5],
      intervalHours:
        typeof sched.intervalHours === 'number' ? sched.intervalHours : 6,
      skills: Array.isArray(item.skills) ? item.skills : [],
      prompt: item.prompt || '',
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    setNotice(null)
    try {
      await saveAutomation({
        variables: {
          input: {
            id: editingItem?.id || undefined,
            name: values.name.trim(),
            description: (values.description || '').trim(),
            tool: values.tool,
            agentSlug: values.agentSlug || 'main-agent',
            projectId: values.projectId || null,
            readOnly: Boolean(values.readOnly),
            fallbackTool: values.fallbackTool || null,
            enabled: Boolean(values.enabled),
            frequency: values.frequency,
            hour: values.runTime ? values.runTime.hour() : 9,
            minute: values.runTime ? values.runTime.minute() : 0,
            weekday: values.weekdays?.[0] ?? 1,
            weekdays:
              values.frequency === 'WEEKLY' ? values.weekdays || [1] : [],
            intervalHours: values.intervalHours ?? 6,
            skills: Array.isArray(values.skills) ? values.skills : [],
            prompt: values.prompt.trim(),
          },
        },
      })
      setModalOpen(false)
      setEditingItem(null)
      setNotice({
        type: 'success',
        text: editingItem ? '已更新自动化任务' : '已创建自动化任务',
      })
      await onRefresh?.()
    } catch (error) {
      setNotice({ type: 'error', text: error.message || '保存自动化任务失败' })
    }
  }

  const handleToggle = async (item, nextEnabled) => {
    setNotice(null)
    try {
      await toggleAutomation({
        variables: { id: item.id, enabled: nextEnabled },
      })
      setNotice({
        type: 'success',
        text: nextEnabled ? `已启用「${item.name}」` : `已停用「${item.name}」`,
      })
      await onRefresh?.()
    } catch (error) {
      setNotice({ type: 'error', text: error.message || '更新状态失败' })
    }
  }

  const handleDelete = async (item) => {
    setNotice(null)
    try {
      await deleteAutomation({ variables: { id: item.id } })
      setNotice({ type: 'success', text: `已删除「${item.name}」` })
      await onRefresh?.()
    } catch (error) {
      setNotice({ type: 'error', text: error.message || '删除自动化任务失败' })
    }
  }

  const handleRunNow = async (item, overrideTool = null) => {
    setNotice(null)
    setLastRunResult(null)
    setRunningId(item.id)
    const runTool = overrideTool || item.tool
    try {
      const res = await runAutomationNow({
        variables: { id: item.id, tool: runTool },
      })
      const payload = res?.data?.runAutomationNow
      setLastRunResult(payload || null)
      setNotice({
        type: 'success',
        text: overrideTool
          ? `已改用 ${formatToolLabel(overrideTool, true)} 试跑「${item.name}」`
          : item.editable
            ? `已立即触发「${item.name}」`
            : `已在 Flock 中只读试跑「${item.name}」`,
      })
      await onRefresh?.()
    } catch (error) {
      setNotice({ type: 'error', text: error.message || '立即运行失败' })
    } finally {
      setRunningId(null)
    }
  }

  const openLinkedThread = (item) => {
    if (!item.threadKey) return
    if (item.threadKey.startsWith('run:') && onOpenRun) {
      onOpenRun(item.threadKey.slice('run:'.length))
      return
    }
    if (onOpenThread) {
      onOpenThread(item.threadKey)
      return
    }
    if (item.lastTaskId && onOpenTask) {
      onOpenTask(item.lastTaskId)
    }
  }

  const togglePromptExpand = (id) => {
    setExpandedPrompts((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="automation-panel">
      {notice && (
        <Alert
          type={notice.type}
          showIcon
          closable
          title={notice.text}
          onClose={() => {
            setNotice(null)
            setLastRunResult(null)
          }}
          action={
            lastRunResult ? (
              <Flex gap={6}>
                {lastRunResult.threadKey && onOpenThread && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => onOpenThread(lastRunResult.threadKey)}
                  >
                    查看线程
                  </Button>
                )}
                {lastRunResult.runId && onOpenRun && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => onOpenRun(lastRunResult.runId)}
                  >
                    查看运行
                  </Button>
                )}
              </Flex>
            ) : undefined
          }
          style={{ marginBottom: 12 }}
        />
      )}

      <Card size="small" style={{ marginBottom: 14 }}>
        <Flex justify="space-between" align="center" wrap="wrap" gap={10}>
          <Flex align="center" gap={8} wrap="wrap">
            <Segmented
              size="small"
              value={sourceFilter}
              onChange={setSourceFilter}
              options={[
                { value: 'ALL', label: `全部 (${counts.ALL})` },
                { value: 'flock', label: `Flock 调度 (${counts.flock})` },
                { value: 'codex', label: `Codex (${counts.codex})` },
                { value: 'antigravity', label: `AGY (${counts.antigravity})` },
                {
                  value: 'deepseek-harness',
                  label: `DSH (${counts['deepseek-harness']})`,
                },
              ]}
            />
            <Segmented
              size="small"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: '全部状态' },
                { value: 'ENABLED', label: '启用中' },
                { value: 'PAUSED', label: '已停用' },
              ]}
            />
          </Flex>
          <Flex gap={8} align="center">
            <Button
              size="small"
              icon={<RefreshCw size={13} />}
              loading={loading}
              onClick={() => void onRefresh?.()}
            >
              刷新
            </Button>
            <Button
              type="primary"
              size="small"
              icon={<Plus size={14} />}
              onClick={openCreateModal}
            >
              新建自动化任务
            </Button>
          </Flex>
        </Flex>
      </Card>

      {filteredAutomations.length === 0 ? (
        <Card size="small">
          <p className="task-board-empty" style={{ margin: '18px 0' }}>
            {automations.length === 0
              ? '暂未发现自动化任务。点击「新建自动化任务」即可创建跨 Codex / DSH / AGY 定时任务。'
              : '当前筛选条件下没有匹配的自动化任务。'}
          </p>
        </Card>
      ) : (
        <div className="automation-panel-list">
          {filteredAutomations.map((item) => {
            const statusMeta = STATUS_META[item.status] || {
              label: item.enabled ? '启用中' : '已停用',
              color: item.enabled ? 'success' : 'default',
            }
            const runMeta = item.lastRunStatus
              ? RUN_STATUS_META[item.lastRunStatus] || {
                  label: item.lastRunStatus,
                  color: 'default',
                }
              : null
            const failureDiagnosis =
              item.alertKind === 'FAILED'
                ? diagnoseFailure(item.alertMessage || '')
                : null
            const fallbackEngines = fallbackToolsFor(item.tool)
            const isExpanded = expandedPrompts.has(item.id)
            const promptText = String(item.prompt || '').trim()
            const hasLongPrompt =
              promptText.length > 140 || promptText.includes('\n')

            return (
              <article
                key={item.id}
                className={`automation-card is-clickable ${item.enabled ? '' : 'is-paused'}`}
              >
                <div className="automation-card-head">
                  <button
                    type="button"
                    className="automation-card-open-btn"
                    onClick={() => openHistoryDrawer(item)}
                    aria-label={`查看历史输出 ${item.name}`}
                  >
                    <div className="automation-card-main">
                      <div className="automation-card-title-row">
                        <AgentToolIcon tool={item.tool} size={18} />
                        <strong className="automation-card-name">
                          {item.name}
                        </strong>
                        <Tag color={statusMeta.color}>{statusMeta.label}</Tag>
                        {runMeta && (
                          <Tag color={runMeta.color}>{runMeta.label}</Tag>
                        )}
                        {failureDiagnosis && (
                          <Tooltip title={failureDiagnosis.hint}>
                            <Tag color={failureDiagnosis.tone}>
                              {failureDiagnosis.label}
                            </Tag>
                          </Tooltip>
                        )}
                      </div>

                      <div className="automation-card-meta">
                        <span>{SOURCE_LABELS[item.source] || item.source}</span>
                        <span>{item.readOnly ? '只读' : '可写'}</span>
                        <span>
                          <Clock3 size={12} aria-hidden="true" />{' '}
                          {item.schedule?.summary || '未配置周期'}
                        </span>
                        <span>{formatToolLabel(item.tool, true)}</span>
                        {item.fallbackTool && (
                          <span>
                            备用：{formatToolLabel(item.fallbackTool, true)}
                          </span>
                        )}
                        {item.editable && (
                          <span>
                            {agentNameBySlug.get(item.agentSlug) ||
                              item.agentSlug}
                          </span>
                        )}
                        {item.projectName && (
                          <span>项目：{item.projectName}</span>
                        )}
                        {item.lastRunAt && (
                          <span>
                            上次运行：{formatDateTime(item.lastRunAt)}
                          </span>
                        )}
                      </div>

                      {item.description && (
                        <p className="automation-card-desc">
                          {item.description}
                        </p>
                      )}

                      {Array.isArray(item.skills) && item.skills.length > 0 && (
                        <div className="automation-card-skills">
                          {item.skills.map((skillName) => (
                            <Tag key={skillName}>/{skillName}</Tag>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="automation-card-actions">
                    <Button
                      size="small"
                      icon={<History size={13} />}
                      onClick={() => openHistoryDrawer(item)}
                    >
                      历史输出
                    </Button>
                    <Button
                      size="small"
                      icon={<Play size={13} />}
                      loading={runningId === item.id}
                      onClick={() => void handleRunNow(item)}
                    >
                      {item.editable ? '立即运行' : '试跑'}
                    </Button>
                    {item.alertKind === 'FAILED' &&
                      fallbackEngines.length > 0 && (
                        <Dropdown
                          trigger={['click']}
                          disabled={runningId === item.id}
                          menu={{
                            items: fallbackEngines.map((opt) => ({
                              key: opt.value,
                              label: `改用 ${opt.label} 试跑`,
                            })),
                            onClick: ({ key }) => void handleRunNow(item, key),
                          }}
                        >
                          <Button size="small" disabled={runningId === item.id}>
                            换引擎试跑
                          </Button>
                        </Dropdown>
                      )}
                    {item.threadKey && (
                      <Button
                        size="small"
                        icon={<MessageSquare size={13} />}
                        onClick={() => openLinkedThread(item)}
                      >
                        查看线程
                      </Button>
                    )}
                    {item.editable ? (
                      <>
                        <Tooltip title={item.enabled ? '暂停调度' : '恢复调度'}>
                          <Switch
                            size="small"
                            aria-label={`启停自动化 ${item.name}`}
                            checked={Boolean(item.enabled)}
                            onChange={(checked) =>
                              void handleToggle(item, checked)
                            }
                          />
                        </Tooltip>
                        <Button
                          size="small"
                          aria-label={`编辑自动化 ${item.name}`}
                          icon={<Pencil size={13} />}
                          onClick={() => openEditModal(item)}
                        />
                        <Popconfirm
                          title="确认删除这条自动化任务？"
                          description="若为关联普通场景的定时配置，仅清除定时计划不会删除原场景。"
                          okText="删除"
                          cancelText="取消"
                          onConfirm={() => void handleDelete(item)}
                        >
                          <Button
                            size="small"
                            danger
                            aria-label={`删除自动化 ${item.name}`}
                            icon={<Trash2 size={13} />}
                          />
                        </Popconfirm>
                      </>
                    ) : null}
                  </div>
                </div>

                {promptText && (
                  <div className="automation-card-prompt">
                    <p className={isExpanded ? 'is-expanded' : ''}>
                      {promptText}
                    </p>
                    {hasLongPrompt && (
                      <button
                        type="button"
                        className="automation-prompt-toggle"
                        onClick={() => togglePromptExpand(item.id)}
                      >
                        {isExpanded ? '收起提示词' : '展开完整提示词'}
                      </button>
                    )}
                  </div>
                )}

                {!item.editable && (
                  <div className="automation-card-footnote">
                    <span>仅只读发现，可一键在 Flock 中试跑</span>
                    {item.configPath && <code>{item.configPath}</code>}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingItem ? '编辑自动化任务' : '新建自动化任务'}
        okText={editingItem ? '保存修改' : '创建'}
        cancelText="取消"
        width={640}
        confirmLoading={saving}
        onOk={() => void handleSave()}
        onCancel={() => {
          setModalOpen(false)
          setEditingItem(null)
        }}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          size="small"
          initialValues={defaultFormValues(agents)}
          className="automation-form"
        >
          <Form.Item
            name="name"
            label="任务名称"
            rules={[{ required: true, message: '请输入任务名称' }]}
          >
            <Input placeholder="例如：工作日仓库健康巡检" maxLength={60} />
          </Form.Item>

          <Form.Item name="description" label="简介（可选）">
            <Input placeholder="说明该自动化任务的目标" maxLength={200} />
          </Form.Item>

          <div className="automation-form-grid">
            <Form.Item
              name="tool"
              label="执行引擎"
              rules={[{ required: true }]}
            >
              <Select
                options={TOOL_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: (
                    <Flex align="center" gap={6}>
                      <AgentToolIcon tool={opt.value} size={14} />
                      <span>{opt.label}</span>
                    </Flex>
                  ),
                }))}
              />
            </Form.Item>

            <Form.Item name="agentSlug" label="责任岗位">
              <Select
                showSearch
                optionFilterProp="label"
                options={agentOptions}
              />
            </Form.Item>

            <Form.Item name="projectId" label="关联项目（可选）">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="默认不绑定项目"
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
              />
            </Form.Item>
          </div>

          <Form.Item
            name="fallbackTool"
            label="备用引擎（可选，主引擎因额度/401/429/超时失败时自动切换重试一次）"
          >
            <Select
              allowClear
              placeholder="不自动切换"
              options={TOOL_OPTIONS.filter(
                (opt) => opt.value !== selectedTool
              ).map((opt) => ({
                value: opt.value,
                label: (
                  <Flex align="center" gap={6}>
                    <AgentToolIcon tool={opt.value} size={14} />
                    <span>{opt.label}</span>
                  </Flex>
                ),
              }))}
            />
          </Form.Item>

          <div className="automation-form-schedule">
            <Form.Item
              name="frequency"
              label="触发周期"
              rules={[{ required: true }]}
            >
              <Segmented
                options={[
                  { value: 'DAILY', label: '每天' },
                  { value: 'WEEKLY', label: '按周' },
                  { value: 'INTERVAL_HOURS', label: '间隔小时' },
                ]}
              />
            </Form.Item>

            {selectedFrequency === 'INTERVAL_HOURS' ? (
              <Form.Item
                name="intervalHours"
                label="间隔（小时）"
                rules={[{ required: true, message: '请输入小时间隔' }]}
              >
                <InputNumber min={1} max={24} style={{ width: 120 }} />
              </Form.Item>
            ) : (
              <Form.Item
                name="runTime"
                label="执行时间"
                rules={[{ required: true, message: '请选择执行时间' }]}
              >
                <TimePicker
                  format="HH:mm"
                  allowClear={false}
                  needConfirm={false}
                  style={{ width: 120 }}
                />
              </Form.Item>
            )}
          </div>

          {selectedFrequency === 'WEEKLY' && (
            <Form.Item
              name="weekdays"
              label={
                <Flex align="center" gap={8}>
                  <span>运行日期</span>
                  <Button
                    size="small"
                    type="link"
                    style={{ padding: 0, height: 'auto' }}
                    onClick={() =>
                      form.setFieldValue('weekdays', [1, 2, 3, 4, 5])
                    }
                  >
                    设为工作日
                  </Button>
                </Flex>
              }
              rules={[
                {
                  type: 'array',
                  min: 1,
                  message: '请至少选择一天',
                },
              ]}
            >
              <Checkbox.Group options={WEEKDAY_OPTIONS} />
            </Form.Item>
          )}

          <Form.Item name="skills" label="挂载 Skill（可选）">
            <Select
              mode="multiple"
              allowClear
              showSearch
              placeholder="选择要优先引用的本地 Skill"
              options={skillOptions}
            />
          </Form.Item>

          <Form.Item
            name="prompt"
            label="执行提示词"
            rules={[{ required: true, message: '请输入自动化执行提示词' }]}
          >
            <Input.TextArea
              rows={5}
              maxLength={1500}
              showCount
              placeholder="描述每次触发时希望 Agent 执行的具体步骤、检查范围与交付格式..."
            />
          </Form.Item>

          <Flex gap={24} align="center" wrap="wrap">
            <Form.Item
              name="readOnly"
              valuePropName="checked"
              label="只读安全模式"
              style={{ marginBottom: 0 }}
            >
              <Switch />
            </Form.Item>
            <Form.Item
              name="enabled"
              valuePropName="checked"
              label="保存后立即启用"
              style={{ marginBottom: 0 }}
            >
              <Switch />
            </Form.Item>
          </Flex>
        </Form>
      </Modal>

      {historyItem && (
        <AutomationHistoryDrawer
          item={historyItem}
          onClose={() => setHistoryItem(null)}
          onOpenThread={onOpenThread}
          onOpenRun={onOpenRun}
          onOpenTask={onOpenTask}
          onRunNow={handleRunNow}
          running={runningId === historyItem.id}
        />
      )}
    </div>
  )
}
