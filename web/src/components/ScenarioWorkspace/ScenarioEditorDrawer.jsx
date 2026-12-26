import { useEffect, useState } from 'react'

import {
  Alert,
  Button,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Switch,
  Tag,
} from 'antd'
import {
  Bot,
  Briefcase,
  CalendarDays,
  Code2,
  FileText,
  Plus,
  Rocket,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react'

import AgentToolIcon from 'src/components/AgentToolIcon/AgentToolIcon'

const ICON_OPTIONS = [
  {
    value: 'sparkles',
    label: (
      <Flex align="center" gap={8}>
        <Sparkles size={14} aria-hidden="true" />
        <span>星芒（通用）</span>
      </Flex>
    ),
  },
  {
    value: 'rocket',
    label: (
      <Flex align="center" gap={8}>
        <Rocket size={14} aria-hidden="true" />
        <span>火箭（运维/发布）</span>
      </Flex>
    ),
  },
  {
    value: 'briefcase',
    label: (
      <Flex align="center" gap={8}>
        <Briefcase size={14} aria-hidden="true" />
        <span>公文包（项目/简报）</span>
      </Flex>
    ),
  },
  {
    value: 'code',
    label: (
      <Flex align="center" gap={8}>
        <Code2 size={14} aria-hidden="true" />
        <span>代码（研发/审查）</span>
      </Flex>
    ),
  },
  {
    value: 'bot',
    label: (
      <Flex align="center" gap={8}>
        <Bot size={14} aria-hidden="true" />
        <span>机器人（助手）</span>
      </Flex>
    ),
  },
  {
    value: 'terminal',
    label: (
      <Flex align="center" gap={8}>
        <Terminal size={14} aria-hidden="true" />
        <span>终端（脚本/排障）</span>
      </Flex>
    ),
  },
  {
    value: 'file',
    label: (
      <Flex align="center" gap={8}>
        <FileText size={14} aria-hidden="true" />
        <span>文档（研究/写作）</span>
      </Flex>
    ),
  },
  {
    value: 'calendar',
    label: (
      <Flex align="center" gap={8}>
        <CalendarDays size={14} aria-hidden="true" />
        <span>日历（日程/汇总）</span>
      </Flex>
    ),
  },
]

const KIND_OPTIONS = [
  { value: 'CHAT_AGENT', label: '对话持续执行（Agent）' },
  { value: 'WORKFLOW', label: 'AI 工作流执行（多步骤）' },
  { value: 'OPS_K8S', label: '运维 K8s 助手（含受控快启）' },
]

const TOOL_OPTIONS = [
  {
    value: 'codex',
    label: (
      <Flex align="center" gap={8}>
        <AgentToolIcon tool="codex" size={14} />
        <span>Codex</span>
      </Flex>
    ),
  },
  {
    value: 'deepseek-harness',
    label: (
      <Flex align="center" gap={8}>
        <AgentToolIcon tool="deepseek-harness" size={14} />
        <span>DeepSeek Harness</span>
      </Flex>
    ),
  },
  {
    value: 'antigravity',
    label: (
      <Flex align="center" gap={8}>
        <AgentToolIcon tool="antigravity" size={14} />
        <span>Antigravity</span>
      </Flex>
    ),
  },
]

const QUICK_ACTION_KIND_OPTIONS = [
  { value: 'prompt', label: '发送指令' },
  { value: 'k8s-deploy', label: '打开 K8s 部署' },
  { value: 'k8s-logs', label: '打开 K8s 日志' },
  { value: 'k8s-health', label: '打开 K8s 健康' },
]

const GUARDRAIL_OPTIONS = [
  { value: 'NONE', label: '无特殊护栏' },
  { value: 'READ_ONLY', label: '强制只读（不可切为可写）' },
  { value: 'REQUIRE_CONFIRM', label: '执行前二次确认' },
]

const PARAM_TYPE_OPTIONS = [
  { value: 'text', label: '单行文本' },
  { value: 'textarea', label: '多行文本' },
  { value: 'select', label: '下拉选择' },
]

const TEMPLATE_PRESETS = [
  {
    id: 'pr-review',
    label: 'PR 深度审查',
    name: 'PR 深度审查',
    icon: 'code',
    description: '只读梳理变更范围并按严重级别输出安全与回归风险',
    kind: 'CHAT_AGENT',
    agentSlug: 'qa-security-engineer-agent',
    readOnly: true,
    greeting: '点击「填参运行」填入 PR 编号或分支范围，也可直接描述审查重点。',
    placeholder: '例如：审查当前未提交改动的安全与边界风险',
    systemPrompt:
      '请执行只读代码审查，先梳理改动影响面，再按 P0/P1/P2 输出问题位置、依据与修复建议。',
    quickActions: [
      {
        id: 'pr-full-review',
        label: '审查指定 PR / 分支',
        prompt:
          '请只读审查目标 {{target}} 的改动，重点关注：{{focus}}，按严重级别输出问题与修复建议。',
        kind: 'prompt',
      },
    ],
    templateConfig: {
      guardrailMode: 'READ_ONLY',
      confirmNotice: '',
      parameters: [
        {
          key: 'target',
          label: '目标分支 / PR',
          type: 'text',
          placeholder: '例如：PR #128 或 origin/main...HEAD',
          defaultValue: '',
          options: [],
          required: true,
        },
        {
          key: 'focus',
          label: '审查重点',
          type: 'select',
          placeholder: '',
          defaultValue: '正确性与回归风险',
          options: ['正确性与回归风险', '权限与安全漏洞', '性能与并发'],
          required: false,
        },
      ],
      agentChain: [
        {
          agentSlug: 'research-knowledge-agent',
          name: '变更调研',
          goal: '只读梳理改动文件、调用链与受影响模块。',
        },
        {
          agentSlug: 'qa-security-engineer-agent',
          name: '风险审查',
          goal: '基于上一步调研按严重级别输出问题清单与修复建议。',
        },
      ],
    },
  },
  {
    id: 'release-check',
    label: '发版前核查',
    name: '发版前核查',
    icon: 'rocket',
    description: '发布前检查迁移、配置、回滚方案并支持二次确认护栏',
    kind: 'CHAT_AGENT',
    agentSlug: 'platform-operations-agent',
    readOnly: true,
    greeting: '请填写目标版本与环境，核查完成后确认发布清单。',
    placeholder: '生成 v1.2.0 生产发布前自检清单',
    systemPrompt:
      '请围绕目标版本输出可执行的发版自检清单，必须覆盖数据迁移、环境变量、权限变化、灰度验证与回滚步骤。',
    quickActions: [
      {
        id: 'release-checklist',
        label: '生成发版检查单',
        prompt:
          '请为版本 {{version}}（环境：{{env}}）生成发版前自检清单，补充说明：{{notes}}',
        kind: 'prompt',
      },
    ],
    templateConfig: {
      guardrailMode: 'REQUIRE_CONFIRM',
      confirmNotice: '涉及生产发版核查，请确认目标版本号与发布环境无误。',
      parameters: [
        {
          key: 'version',
          label: '目标版本号',
          type: 'text',
          placeholder: '例如：v1.2.0',
          defaultValue: '',
          options: [],
          required: true,
        },
        {
          key: 'env',
          label: '目标环境',
          type: 'select',
          placeholder: '',
          defaultValue: 'staging',
          options: ['staging', 'production'],
          required: true,
        },
        {
          key: 'notes',
          label: '补充变更说明',
          type: 'textarea',
          placeholder: '可选：本版涉及的迁移或依赖变更',
          defaultValue: '',
          options: [],
          required: false,
        },
      ],
      agentChain: [],
    },
  },
  {
    id: 'weekly-summary',
    label: '周报与交付汇总',
    name: '周报与交付汇总',
    icon: 'briefcase',
    description: '汇总本周交付、验证状态、风险阻塞与下周计划',
    kind: 'CHAT_AGENT',
    agentSlug: 'project-manager-agent',
    readOnly: true,
    greeting: '点击「填参运行」指定周期与受众，生成可直接发送的周报。',
    placeholder: '汇总本周 ai-digital-team 的关键进展与风险',
    systemPrompt:
      '请基于真实记录生成结构简洁的周报，包含本周已完成、进行中、风险与阻塞、下周计划四部分。',
    quickActions: [
      {
        id: 'weekly-gen',
        label: '生成周期汇总',
        prompt:
          '请汇总 {{period}} 周期内的项目进展与交付成果，面向受众：{{audience}}。',
        kind: 'prompt',
      },
    ],
    templateConfig: {
      guardrailMode: 'READ_ONLY',
      confirmNotice: '',
      parameters: [
        {
          key: 'period',
          label: '统计周期',
          type: 'text',
          placeholder: '例如：本周 / 12-18 至 12-25',
          defaultValue: '本周',
          options: [],
          required: true,
        },
        {
          key: 'audience',
          label: '汇报对象',
          type: 'select',
          placeholder: '',
          defaultValue: '团队内部',
          options: ['团队内部', '管理层摘要', '个人复盘'],
          required: false,
        },
      ],
      agentChain: [],
    },
  },
]

const createEmptyAction = () => ({
  id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
  label: '',
  prompt: '',
  kind: 'prompt',
})

const createEmptyParam = (index) => ({
  key: `param_${index + 1}`,
  label: '',
  type: 'text',
  placeholder: '',
  defaultValue: '',
  optionsText: '',
  required: false,
})

const createEmptyChainStep = (index) => ({
  agentSlug:
    index === 0 ? 'research-knowledge-agent' : 'software-engineer-agent',
  name: `步骤 ${index + 1}`,
  goal: '',
})

const ScenarioEditorDrawer = ({
  open,
  scenario = null,
  agents = [],
  projects = [],
  workflowTemplates = [],
  saving = false,
  deleting = false,
  onClose,
  onSave,
  onDelete,
}) => {
  const [form] = Form.useForm()
  const [quickActions, setQuickActions] = useState([])
  const [guardrailMode, setGuardrailMode] = useState('NONE')
  const [confirmNotice, setConfirmNotice] = useState('')
  const [parameters, setParameters] = useState([])
  const [agentChain, setAgentChain] = useState([])
  const [schedule, setSchedule] = useState({
    enabled: false,
    frequency: 'DAILY',
    hour: 9,
    minute: 0,
    weekday: 1,
    intervalHours: 6,
    prompt: '',
    lastRunAt: null,
  })
  const [formError, setFormError] = useState('')
  const isEditing = Boolean(scenario?.id)
  const watchedKind = Form.useWatch('kind', form)
  const watchedReadOnly = Form.useWatch('readOnly', form)
  const isScheduleAllowed =
    guardrailMode === 'READ_ONLY' || Boolean(watchedReadOnly)

  useEffect(() => {
    if (!open) return
    setFormError('')
    if (scenario) {
      const tpl = scenario.templateConfig || {}
      form.setFieldsValue({
        name: scenario.name || '',
        icon: scenario.icon || 'sparkles',
        description: scenario.description || '',
        kind: scenario.kind || 'CHAT_AGENT',
        agentSlug: scenario.agentSlug || 'main-agent',
        defaultTool: scenario.defaultTool || 'codex',
        defaultProjectId: scenario.defaultProjectId || undefined,
        workflowTemplateKey: scenario.workflowTemplateKey || undefined,
        readOnly: Boolean(scenario.readOnly),
        greeting: scenario.greeting || '',
        placeholder: scenario.placeholder || '',
        systemPrompt: scenario.systemPrompt || '',
      })
      setQuickActions(
        Array.isArray(scenario.quickActions)
          ? scenario.quickActions.map((item) => ({ ...item }))
          : []
      )
      setGuardrailMode(tpl.guardrailMode || 'NONE')
      setConfirmNotice(tpl.confirmNotice || '')
      setParameters(
        Array.isArray(tpl.parameters)
          ? tpl.parameters.map((p) => ({
              key: p.key || '',
              label: p.label || '',
              type: p.type || 'text',
              placeholder: p.placeholder || '',
              defaultValue: p.defaultValue || '',
              optionsText: Array.isArray(p.options) ? p.options.join(', ') : '',
              required: Boolean(p.required),
            }))
          : []
      )
      setAgentChain(
        Array.isArray(tpl.agentChain)
          ? tpl.agentChain.map((s) => ({
              agentSlug: s.agentSlug || 'main-agent',
              name: s.name || '',
              goal: s.goal || '',
            }))
          : []
      )
      setSchedule(
        tpl.schedule
          ? {
              enabled: Boolean(tpl.schedule.enabled),
              frequency: tpl.schedule.frequency || 'DAILY',
              hour: Number.isFinite(tpl.schedule.hour) ? tpl.schedule.hour : 9,
              minute: Number.isFinite(tpl.schedule.minute)
                ? tpl.schedule.minute
                : 0,
              weekday: Number.isFinite(tpl.schedule.weekday)
                ? tpl.schedule.weekday
                : 1,
              intervalHours: Number.isFinite(tpl.schedule.intervalHours)
                ? tpl.schedule.intervalHours
                : 6,
              prompt: tpl.schedule.prompt || '',
              lastRunAt: tpl.schedule.lastRunAt || null,
            }
          : {
              enabled: false,
              frequency: 'DAILY',
              hour: 9,
              minute: 0,
              weekday: 1,
              intervalHours: 6,
              prompt: '',
              lastRunAt: null,
            }
      )
    } else {
      form.setFieldsValue({
        name: '',
        icon: 'sparkles',
        description: '',
        kind: 'CHAT_AGENT',
        agentSlug: 'main-agent',
        defaultTool: 'codex',
        defaultProjectId: undefined,
        workflowTemplateKey: workflowTemplates[0]?.key || undefined,
        readOnly: true,
        greeting: '',
        placeholder: '',
        systemPrompt: '',
      })
      setQuickActions([])
      setGuardrailMode('NONE')
      setConfirmNotice('')
      setParameters([])
      setAgentChain([])
      setSchedule({
        enabled: false,
        frequency: 'DAILY',
        hour: 9,
        minute: 0,
        weekday: 1,
        intervalHours: 6,
        prompt: '',
        lastRunAt: null,
      })
    }
  }, [open, scenario, form, workflowTemplates])

  const applyPresetTemplate = (preset) => {
    form.setFieldsValue({
      name: preset.name,
      icon: preset.icon,
      description: preset.description,
      kind: preset.kind,
      agentSlug: preset.agentSlug,
      readOnly: preset.readOnly,
      greeting: preset.greeting,
      placeholder: preset.placeholder,
      systemPrompt: preset.systemPrompt,
    })
    setQuickActions(preset.quickActions.map((item) => ({ ...item })))
    setGuardrailMode(preset.templateConfig.guardrailMode || 'NONE')
    setConfirmNotice(preset.templateConfig.confirmNotice || '')
    setParameters(
      preset.templateConfig.parameters.map((p) => ({
        key: p.key,
        label: p.label,
        type: p.type,
        placeholder: p.placeholder || '',
        defaultValue: p.defaultValue || '',
        optionsText: (p.options || []).join(', '),
        required: Boolean(p.required),
      }))
    )
    setAgentChain(preset.templateConfig.agentChain.map((s) => ({ ...s })))
  }

  const agentOptions = agents.map((agent) => ({
    value: agent.slug,
    label: agent.name,
  }))

  const projectOptions = projects.map((project) => ({
    value: project.id,
    label: project.name,
  }))

  const workflowOptions = workflowTemplates
    .filter((tpl) => tpl.enabled !== false)
    .map((tpl) => ({
      value: tpl.key,
      label: `${tpl.name}（${tpl.key}）`,
    }))

  const handleSubmit = async () => {
    setFormError('')
    try {
      const values = await form.validateFields()
      const cleanedActions = quickActions
        .map((item, idx) => ({
          id: item.id || `action-${idx + 1}`,
          label: (item.label || '').trim(),
          prompt: (item.prompt || '').trim(),
          kind: item.kind || 'prompt',
        }))
        .filter((item) => item.label.length > 0)

      const cleanedParams = parameters
        .map((item) => ({
          key: (item.key || '').trim(),
          label: (item.label || '').trim() || (item.key || '').trim(),
          type: item.type || 'text',
          placeholder: (item.placeholder || '').trim(),
          defaultValue: (item.defaultValue || '').trim(),
          options: (item.optionsText || '')
            .split(/[,，]/)
            .map((opt) => opt.trim())
            .filter(Boolean),
          required: Boolean(item.required),
        }))
        .filter((item) => item.key.length > 0)

      const cleanedChain = agentChain
        .filter((item) => item.agentSlug)
        .map((item, idx) => ({
          agentSlug: item.agentSlug,
          name: (item.name || '').trim() || `步骤 ${idx + 1}`,
          goal: (item.goal || '').trim(),
        }))

      await onSave({
        id: scenario?.id || undefined,
        name: values.name.trim(),
        icon: values.icon,
        description: (values.description || '').trim(),
        kind: values.kind,
        agentSlug: values.agentSlug,
        defaultTool: values.defaultTool,
        defaultProjectId: values.defaultProjectId || null,
        workflowTemplateKey:
          values.kind === 'WORKFLOW'
            ? values.workflowTemplateKey || null
            : null,
        readOnly:
          guardrailMode === 'READ_ONLY' ? true : Boolean(values.readOnly),
        greeting: (values.greeting || '').trim(),
        placeholder: (values.placeholder || '').trim(),
        systemPrompt: (values.systemPrompt || '').trim(),
        quickActions: cleanedActions,
        templateConfig: {
          guardrailMode,
          confirmNotice: confirmNotice.trim(),
          parameters: cleanedParams,
          agentChain: cleanedChain,
          schedule: {
            enabled: isScheduleAllowed ? Boolean(schedule.enabled) : false,
            frequency: schedule.frequency || 'DAILY',
            hour: Number.isFinite(schedule.hour) ? schedule.hour : 9,
            minute: Number.isFinite(schedule.minute) ? schedule.minute : 0,
            weekday: Number.isFinite(schedule.weekday) ? schedule.weekday : 1,
            intervalHours: Number.isFinite(schedule.intervalHours)
              ? schedule.intervalHours
              : 6,
            prompt: (schedule.prompt || '').trim(),
          },
        },
      })
    } catch (error) {
      if (error?.errorFields) return
      setFormError(error instanceof Error ? error.message : '保存场景失败')
    }
  }

  const updateAction = (index, patch) => {
    setQuickActions((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    )
  }

  const removeAction = (index) => {
    setQuickActions((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <Drawer
      open={open}
      title={
        <Flex align="center" gap={8}>
          <span>{isEditing ? `编辑场景：${scenario.name}` : '新建场景'}</span>
          {scenario?.builtin && <Tag color="blue">内置</Tag>}
        </Flex>
      }
      size="large"
      styles={{ wrapper: { width: 540, maxWidth: '94vw' } }}
      onClose={onClose}
      destroyOnHidden
      footer={
        <Flex justify="space-between" align="center" gap={8}>
          <div>
            {isEditing && !scenario?.builtin && onDelete && (
              <Popconfirm
                title="删除这个自定义场景？"
                description="删除后其对话记录也会一并移除，已创建的任务不受影响。"
                okText="确认删除"
                cancelText="取消"
                okButtonProps={{ danger: true, loading: deleting }}
                onConfirm={() => void onDelete(scenario.id)}
              >
                <Button danger icon={<Trash2 size={14} />}>
                  删除场景
                </Button>
              </Popconfirm>
            )}
            {scenario?.builtin && (
              <span className="task-muted" style={{ fontSize: 12 }}>
                内置场景不可删除，可自由修改配置
              </span>
            )}
          </div>
          <Flex gap={8}>
            <Button onClick={onClose}>取消</Button>
            <Button
              type="primary"
              loading={saving}
              onClick={() => void handleSubmit()}
            >
              {isEditing ? '保存配置' : '创建场景'}
            </Button>
          </Flex>
        </Flex>
      }
    >
      {formError && (
        <Alert
          type="error"
          showIcon
          title={formError}
          style={{ marginBottom: 14 }}
        />
      )}

      {!isEditing && (
        <div className="scenario-preset-strip">
          <span className="scenario-preset-label">一键套用模板：</span>
          {TEMPLATE_PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.id}
              className="scenario-preset-btn"
              onClick={() => applyPresetTemplate(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <Form form={form} layout="vertical" size="middle">
        <Flex gap={12}>
          <Form.Item
            name="name"
            label="场景名称"
            rules={[{ required: true, message: '请输入场景名称' }]}
            style={{ flex: 1 }}
          >
            <Input
              maxLength={60}
              placeholder="例如：发版前检查 / 报错排障助手"
            />
          </Form.Item>
          <Form.Item name="icon" label="图标" style={{ width: 170 }}>
            <Select aria-label="选择场景图标" options={ICON_OPTIONS} />
          </Form.Item>
        </Flex>

        <Form.Item name="description" label="一句话简介">
          <Input maxLength={200} placeholder="说明这个场景解决什么高频问题" />
        </Form.Item>

        <Flex gap={12}>
          <Form.Item name="kind" label="场景模式" style={{ flex: 1 }}>
            <Select aria-label="选择场景模式" options={KIND_OPTIONS} />
          </Form.Item>
          <Form.Item
            name="readOnly"
            label="默认只读执行"
            valuePropName="checked"
            style={{ width: 120 }}
          >
            <Switch aria-label="默认只读执行" />
          </Form.Item>
        </Flex>

        <Flex gap={12}>
          <Form.Item name="agentSlug" label="绑定岗位" style={{ flex: 1 }}>
            <Select
              aria-label="选择绑定岗位"
              showSearch
              optionFilterProp="label"
              options={agentOptions}
            />
          </Form.Item>
          <Form.Item
            name="defaultTool"
            label="默认执行引擎"
            style={{ width: 170 }}
          >
            <Select aria-label="选择默认执行引擎" options={TOOL_OPTIONS} />
          </Form.Item>
        </Flex>

        <Flex gap={12}>
          <Form.Item
            name="defaultProjectId"
            label="默认关联项目（可选）"
            style={{ flex: 1 }}
          >
            <Select
              aria-label="选择默认关联项目"
              allowClear
              placeholder="每次对话时可覆盖"
              options={projectOptions}
            />
          </Form.Item>
          {watchedKind === 'WORKFLOW' && (
            <Form.Item
              name="workflowTemplateKey"
              label="关联工作流模板"
              rules={[{ required: true, message: '请选择工作流模板' }]}
              style={{ flex: 1 }}
            >
              <Select
                aria-label="选择工作流模板"
                placeholder="选择多步骤工作流"
                options={workflowOptions}
              />
            </Form.Item>
          )}
        </Flex>

        <Form.Item name="greeting" label="开场引导语">
          <Input
            maxLength={500}
            placeholder="进入场景空态时展示，例如：你好，想先了解哪个项目的进展？"
          />
        </Form.Item>

        <Form.Item name="placeholder" label="输入框 Tab 建议提示词">
          <Input
            maxLength={200}
            placeholder="用户按 Tab 可一键填入的常用指令示例"
          />
        </Form.Item>

        <Form.Item name="systemPrompt" label="场景系统指令（System Prompt）">
          <Input.TextArea
            rows={4}
            maxLength={2000}
            placeholder="描述该场景的角色、输出格式、安全约束与执行标准；每轮对话会自动注入。"
          />
        </Form.Item>

        <div className="scenario-drawer-section">
          <Flex
            justify="space-between"
            align="center"
            style={{ marginBottom: 8 }}
          >
            <div>
              <strong>快捷执行</strong>
              <span
                className="task-muted"
                style={{ fontSize: 12, marginLeft: 8 }}
              >
                展示在右侧栏，一键触发
              </span>
            </div>
            <Button
              size="small"
              icon={<Plus size={13} />}
              onClick={() =>
                setQuickActions((prev) => [...prev, createEmptyAction()])
              }
            >
              添加快捷动作
            </Button>
          </Flex>

          {quickActions.length === 0 ? (
            <p className="task-muted" style={{ fontSize: 12, margin: 0 }}>
              暂无快捷执行项，点击右上角添加。
            </p>
          ) : (
            <div className="scenario-action-editor-list">
              {quickActions.map((action, index) => (
                <div
                  key={action.id || index}
                  className="scenario-action-editor-row"
                >
                  <Flex gap={8} align="center">
                    <Input
                      size="small"
                      aria-label={`快捷动作名称 ${index + 1}`}
                      placeholder="按钮名称"
                      value={action.label}
                      onChange={(e) =>
                        updateAction(index, { label: e.target.value })
                      }
                      style={{ flex: 1 }}
                    />
                    <Select
                      size="small"
                      aria-label={`快捷动作类型 ${index + 1}`}
                      value={action.kind || 'prompt'}
                      onChange={(value) => updateAction(index, { kind: value })}
                      options={QUICK_ACTION_KIND_OPTIONS}
                      style={{ width: 132 }}
                    />
                    <Button
                      size="small"
                      type="text"
                      danger
                      aria-label={`移除快捷动作 ${index + 1}`}
                      icon={<Trash2 size={13} />}
                      onClick={() => removeAction(index)}
                    />
                  </Flex>
                  {(action.kind || 'prompt') === 'prompt' && (
                    <Input.TextArea
                      size="small"
                      rows={2}
                      aria-label={`快捷动作指令 ${index + 1}`}
                      placeholder="点击后自动发送给当前场景的指令内容"
                      value={action.prompt}
                      onChange={(e) =>
                        updateAction(index, { prompt: e.target.value })
                      }
                      style={{ marginTop: 6 }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="scenario-drawer-section scenario-template-section">
          <div style={{ marginBottom: 10 }}>
            <strong>执行护栏与模板增强</strong>
            <span
              className="task-muted"
              style={{ fontSize: 12, marginLeft: 8 }}
            >
              为任意场景增加安全边界、填参表单与多岗位串联
            </span>
          </div>

          <Form.Item label="执行护栏">
            <Select
              aria-label="选择执行护栏"
              value={guardrailMode}
              onChange={(value) => {
                setGuardrailMode(value)
                if (value === 'READ_ONLY') {
                  form.setFieldValue('readOnly', true)
                }
              }}
              options={GUARDRAIL_OPTIONS}
            />
          </Form.Item>
          {guardrailMode === 'REQUIRE_CONFIRM' && (
            <Form.Item label="二次确认风险提示">
              <Input.TextArea
                rows={2}
                maxLength={400}
                aria-label="二次确认风险提示"
                placeholder="例如：涉及生产发布或数据写入，请核对目标环境与参数。"
                value={confirmNotice}
                onChange={(e) => setConfirmNotice(e.target.value)}
              />
            </Form.Item>
          )}

          <Flex
            justify="space-between"
            align="center"
            style={{ marginBottom: 8 }}
          >
            <strong style={{ fontSize: 13 }}>参数化变量（最多 6 个）</strong>
            <Button
              size="small"
              disabled={parameters.length >= 6}
              icon={<Plus size={13} />}
              onClick={() =>
                setParameters((prev) => [
                  ...prev,
                  createEmptyParam(prev.length),
                ])
              }
            >
              添加参数
            </Button>
          </Flex>
          {parameters.length === 0 ? (
            <p
              className="task-muted"
              style={{ fontSize: 12, margin: '0 0 12px' }}
            >
              可在快捷指令或提问中用 {'{{key}}'}{' '}
              引用参数，执行时自动弹出填参表单。
            </p>
          ) : (
            <div
              className="scenario-action-editor-list"
              style={{ marginBottom: 12 }}
            >
              {parameters.map((param, idx) => (
                <div key={idx} className="scenario-param-card">
                  <Flex gap={6} align="center">
                    <Input
                      size="small"
                      aria-label={`参数标识 ${idx + 1}`}
                      placeholder="key (如 version)"
                      value={param.key}
                      onChange={(e) =>
                        setParameters((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: e.target.value } : item
                          )
                        )
                      }
                      style={{ width: 130 }}
                    />
                    <Input
                      size="small"
                      aria-label={`参数名称 ${idx + 1}`}
                      placeholder="显示名称"
                      value={param.label}
                      onChange={(e) =>
                        setParameters((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, label: e.target.value }
                              : item
                          )
                        )
                      }
                      style={{ flex: 1 }}
                    />
                    <Select
                      size="small"
                      aria-label={`参数类型 ${idx + 1}`}
                      value={param.type}
                      options={PARAM_TYPE_OPTIONS}
                      onChange={(value) =>
                        setParameters((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, type: value } : item
                          )
                        )
                      }
                      style={{ width: 100 }}
                    />
                    <Button
                      size="small"
                      type="text"
                      danger
                      aria-label={`删除参数 ${idx + 1}`}
                      icon={<Trash2 size={13} />}
                      onClick={() =>
                        setParameters((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    />
                  </Flex>
                  <Flex gap={6} align="center" style={{ marginTop: 6 }}>
                    {param.type === 'select' ? (
                      <Input
                        size="small"
                        aria-label={`参数选项 ${idx + 1}`}
                        placeholder="下拉选项（逗号分隔）"
                        value={param.optionsText}
                        onChange={(e) =>
                          setParameters((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, optionsText: e.target.value }
                                : item
                            )
                          )
                        }
                        style={{ flex: 1 }}
                      />
                    ) : (
                      <Input
                        size="small"
                        aria-label={`参数占位提示 ${idx + 1}`}
                        placeholder="输入占位提示"
                        value={param.placeholder}
                        onChange={(e) =>
                          setParameters((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, placeholder: e.target.value }
                                : item
                            )
                          )
                        }
                        style={{ flex: 1 }}
                      />
                    )}
                    <Input
                      size="small"
                      aria-label={`参数默认值 ${idx + 1}`}
                      placeholder="默认值"
                      value={param.defaultValue}
                      onChange={(e) =>
                        setParameters((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, defaultValue: e.target.value }
                              : item
                          )
                        )
                      }
                      style={{ width: 130 }}
                    />
                    <Switch
                      size="small"
                      checked={param.required}
                      checkedChildren="必填"
                      unCheckedChildren="选填"
                      onChange={(checked) =>
                        setParameters((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, required: checked } : item
                          )
                        )
                      }
                    />
                  </Flex>
                </div>
              ))}
            </div>
          )}

          <Flex
            justify="space-between"
            align="center"
            style={{ marginBottom: 8 }}
          >
            <strong style={{ fontSize: 13 }}>多岗位串联（2～3 步）</strong>
            <Button
              size="small"
              disabled={agentChain.length >= 3}
              icon={<Plus size={13} />}
              onClick={() =>
                setAgentChain((prev) => [
                  ...prev,
                  createEmptyChainStep(prev.length),
                ])
              }
            >
              添加步骤
            </Button>
          </Flex>
          {agentChain.length === 0 ? (
            <p className="task-muted" style={{ fontSize: 12, margin: 0 }}>
              可选：配置 2～3 步（如 调研 →
              审查），保存时自动生成串联工作流模板。
            </p>
          ) : (
            <div className="scenario-action-editor-list">
              {agentChain.map((step, idx) => (
                <div key={idx} className="scenario-chain-step">
                  <Flex gap={6} align="center">
                    <Tag style={{ margin: 0 }}>#{idx + 1}</Tag>
                    <Input
                      size="small"
                      aria-label={`串联步骤名称 ${idx + 1}`}
                      placeholder="阶段名"
                      value={step.name}
                      onChange={(e) =>
                        setAgentChain((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      style={{ width: 120 }}
                    />
                    <Select
                      size="small"
                      aria-label={`串联步骤岗位 ${idx + 1}`}
                      showSearch
                      optionFilterProp="label"
                      value={step.agentSlug}
                      options={agentOptions}
                      onChange={(value) =>
                        setAgentChain((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, agentSlug: value } : item
                          )
                        )
                      }
                      style={{ flex: 1 }}
                    />
                    <Button
                      size="small"
                      type="text"
                      danger
                      aria-label={`删除串联步骤 ${idx + 1}`}
                      icon={<Trash2 size={13} />}
                      onClick={() =>
                        setAgentChain((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    />
                  </Flex>
                  <Input.TextArea
                    size="small"
                    rows={2}
                    aria-label={`串联步骤目标 ${idx + 1}`}
                    placeholder="该岗位在本步的职责目标与输出要求"
                    value={step.goal}
                    onChange={(e) =>
                      setAgentChain((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, goal: e.target.value } : item
                        )
                      )
                    }
                    style={{ marginTop: 6 }}
                  />
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border)',
            }}
          >
            <Flex
              justify="space-between"
              align="center"
              style={{ marginBottom: 8 }}
            >
              <div>
                <strong style={{ fontSize: 13 }}>定时巡检（仅只读场景）</strong>
                {schedule.lastRunAt && (
                  <span
                    className="task-muted"
                    style={{ fontSize: 11.5, marginLeft: 8 }}
                  >
                    上次运行：
                    {new Date(schedule.lastRunAt).toLocaleString('zh-CN')}
                  </span>
                )}
              </div>
              <Switch
                size="small"
                aria-label="开启定时巡检"
                disabled={!isScheduleAllowed}
                checked={isScheduleAllowed && schedule.enabled}
                onChange={(checked) =>
                  setSchedule((prev) => ({ ...prev, enabled: checked }))
                }
              />
            </Flex>
            {!isScheduleAllowed ? (
              <p className="task-muted" style={{ fontSize: 12, margin: 0 }}>
                为防止无人值守误写，仅开启「默认只读」或「只读护栏」的场景允许定时巡检。
              </p>
            ) : schedule.enabled ? (
              <div className="scenario-param-card">
                <Flex gap={8} align="center" wrap="wrap">
                  <Select
                    size="small"
                    aria-label="巡检频率"
                    value={schedule.frequency}
                    onChange={(value) =>
                      setSchedule((prev) => ({ ...prev, frequency: value }))
                    }
                    style={{ width: 120 }}
                    options={[
                      { value: 'DAILY', label: '每天' },
                      { value: 'WEEKLY', label: '每周' },
                      { value: 'INTERVAL_HOURS', label: '每隔 N 小时' },
                    ]}
                  />
                  {schedule.frequency === 'WEEKLY' && (
                    <Select
                      size="small"
                      aria-label="巡检星期"
                      value={schedule.weekday}
                      onChange={(value) =>
                        setSchedule((prev) => ({ ...prev, weekday: value }))
                      }
                      style={{ width: 92 }}
                      options={[
                        { value: 1, label: '周一' },
                        { value: 2, label: '周二' },
                        { value: 3, label: '周三' },
                        { value: 4, label: '周四' },
                        { value: 5, label: '周五' },
                        { value: 6, label: '周六' },
                        { value: 0, label: '周日' },
                      ]}
                    />
                  )}
                  {schedule.frequency === 'INTERVAL_HOURS' ? (
                    <Flex gap={4} align="center">
                      <span className="task-muted" style={{ fontSize: 12 }}>
                        间隔
                      </span>
                      <InputNumber
                        size="small"
                        min={1}
                        max={24}
                        aria-label="巡检小时间隔"
                        value={schedule.intervalHours}
                        onChange={(value) =>
                          setSchedule((prev) => ({
                            ...prev,
                            intervalHours: value || 6,
                          }))
                        }
                        style={{ width: 64 }}
                      />
                      <span className="task-muted" style={{ fontSize: 12 }}>
                        小时
                      </span>
                    </Flex>
                  ) : (
                    <Flex gap={4} align="center">
                      <InputNumber
                        size="small"
                        min={0}
                        max={23}
                        aria-label="巡检小时"
                        value={schedule.hour}
                        onChange={(value) =>
                          setSchedule((prev) => ({
                            ...prev,
                            hour: value ?? 9,
                          }))
                        }
                        style={{ width: 60 }}
                      />
                      <span>:</span>
                      <InputNumber
                        size="small"
                        min={0}
                        max={59}
                        aria-label="巡检分钟"
                        value={schedule.minute}
                        onChange={(value) =>
                          setSchedule((prev) => ({
                            ...prev,
                            minute: value ?? 0,
                          }))
                        }
                        style={{ width: 60 }}
                      />
                    </Flex>
                  )}
                </Flex>
                <Input.TextArea
                  size="small"
                  rows={2}
                  aria-label="定时巡检指令"
                  placeholder="例如：请只读检查当前项目健康状态与风险，输出简报。"
                  value={schedule.prompt}
                  onChange={(e) =>
                    setSchedule((prev) => ({ ...prev, prompt: e.target.value }))
                  }
                  style={{ marginTop: 8 }}
                />
              </div>
            ) : (
              <p className="task-muted" style={{ fontSize: 12, margin: 0 }}>
                开启后将由桌面端后台服务按周期自动执行，结果写入当前会话与运行记录。
              </p>
            )}
          </div>
        </div>
      </Form>
    </Drawer>
  )
}

export default ScenarioEditorDrawer
