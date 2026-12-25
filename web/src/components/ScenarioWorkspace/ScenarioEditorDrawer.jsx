import { useEffect, useState } from 'react'

import {
  Alert,
  Button,
  Drawer,
  Flex,
  Form,
  Input,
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

const createEmptyAction = () => ({
  id: `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
  label: '',
  prompt: '',
  kind: 'prompt',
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
  const [formError, setFormError] = useState('')
  const isEditing = Boolean(scenario?.id)
  const watchedKind = Form.useWatch('kind', form)

  useEffect(() => {
    if (!open) return
    setFormError('')
    if (scenario) {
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
    }
  }, [open, scenario, form, workflowTemplates])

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
        readOnly: Boolean(values.readOnly),
        greeting: (values.greeting || '').trim(),
        placeholder: (values.placeholder || '').trim(),
        systemPrompt: (values.systemPrompt || '').trim(),
        quickActions: cleanedActions,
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
      </Form>
    </Drawer>
  )
}

export default ScenarioEditorDrawer
