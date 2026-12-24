import { useState } from 'react'

import {
  Alert,
  Button,
  Input,
  Modal,
  Popconfirm,
  Select,
  Switch,
  Tag,
} from 'antd'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import { copyText } from 'src/lib/clipboard'

import agentManifest from '../../../../agents/manifest.json'

export const WORKFLOW_TEMPLATES_CHANGED_EVENT = 'pdt:workflow-templates-changed'

const ALL_WORKFLOW_TEMPLATES = gql`
  query AllWorkflowTemplates {
    allWorkflowTemplates {
      key
      version
      name
      description
      alias
      defaultTool
      readOnly
      enabled
      builtin
      steps {
        key
        name
        kind
        agentSlug
        prompt
        inputFrom
      }
    }
  }
`

const SAVE_WORKFLOW_TEMPLATE = gql`
  mutation SaveWorkflowTemplate($input: SaveWorkflowTemplateInput!) {
    saveWorkflowTemplate(input: $input) {
      key
      version
      name
      enabled
    }
  }
`

const DELETE_WORKFLOW_TEMPLATE = gql`
  mutation DeleteWorkflowTemplate($key: String!) {
    deleteWorkflowTemplate(key: $key)
  }
`

const DRAFT_WORKFLOW_TEMPLATE = gql`
  mutation DraftWorkflowTemplate($prompt: String!) {
    draftWorkflowTemplate(prompt: $prompt) {
      key
      name
      description
      alias
      defaultTool
      enabled
      steps {
        key
        name
        kind
        agentSlug
        prompt
        inputFrom
      }
    }
  }
`

const ENGINE_OPTIONS = [
  { value: 'codex', label: 'Codex' },
  { value: 'deepseek-harness', label: 'DeepSeek Harness' },
  { value: 'antigravity', label: 'Antigravity' },
]

const AGENT_OPTIONS = (agentManifest.agents || []).map((agent) => ({
  value: agent.slug,
  label: agent.name,
}))

const createBlankDraft = () => ({
  isNew: true,
  key: `custom-${Date.now().toString(36).slice(-5)}`,
  name: '',
  description: '',
  alias: '',
  defaultTool: 'codex',
  enabled: true,
  steps: [
    {
      key: 'step-1',
      name: '分析与整理',
      kind: 'AGENT',
      agentSlug: 'main-agent',
      prompt: '请围绕任务目标执行只读分析，输出结构化 Markdown 结果。',
      inputFrom: [],
    },
  ],
})

const cloneForEdit = (template, asCopy = false) => ({
  isNew: asCopy,
  key: asCopy ? `${template.key}-copy`.slice(0, 48) : template.key,
  name: asCopy ? `${template.name}（副本）`.slice(0, 60) : template.name,
  description: template.description || '',
  alias: asCopy ? '' : template.alias || '',
  defaultTool: template.defaultTool || 'codex',
  enabled: template.enabled !== false,
  steps: (template.steps || []).map((step) => ({
    key: step.key,
    name: step.name,
    kind: step.kind === 'HUMAN' ? 'HUMAN' : 'AGENT',
    agentSlug: step.kind === 'HUMAN' ? 'user' : step.agentSlug || 'main-agent',
    prompt: step.prompt || '',
    inputFrom: Array.isArray(step.inputFrom) ? [...step.inputFrom] : [],
  })),
})

const emitChanged = () => {
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function'
  ) {
    window.dispatchEvent(new CustomEvent(WORKFLOW_TEMPLATES_CHANGED_EVENT))
  }
}

const WorkflowTemplateEditor = () => {
  const { data, loading, error, refetch } = useQuery(ALL_WORKFLOW_TEMPLATES, {
    fetchPolicy: 'cache-and-network',
  })
  const [saveTemplate, { loading: saving }] = useMutation(
    SAVE_WORKFLOW_TEMPLATE
  )
  const [deleteTemplate] = useMutation(DELETE_WORKFLOW_TEMPLATE)
  const [generateDraft, { loading: drafting }] = useMutation(
    DRAFT_WORKFLOW_TEMPLATE
  )

  const [draft, setDraft] = useState(null)
  const [aiPrompt, setAiPrompt] = useState('')
  const [notice, setNotice] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importJson, setImportJson] = useState('')

  const templates = data?.allWorkflowTemplates || []

  const updateStep = (index, patch) => {
    setDraft((current) => {
      if (!current) return current
      const steps = current.steps.map((step, i) =>
        i === index ? { ...step, ...patch } : step
      )
      return { ...current, steps }
    })
  }

  const moveStep = (index, delta) => {
    setDraft((current) => {
      if (!current) return current
      const nextIndex = index + delta
      if (nextIndex < 0 || nextIndex >= current.steps.length) return current
      const steps = [...current.steps]
      const [moved] = steps.splice(index, 1)
      steps.splice(nextIndex, 0, moved)
      return { ...current, steps }
    })
  }

  const addStep = (kind) => {
    setDraft((current) => {
      if (!current || current.steps.length >= 8) return current
      const seq = current.steps.length + 1
      const key =
        kind === 'HUMAN'
          ? `gate-${seq}-${Date.now().toString(36).slice(-2)}`
          : `step-${seq}-${Date.now().toString(36).slice(-2)}`
      const prevAgent = [...current.steps]
        .reverse()
        .find((item) => item.kind === 'AGENT')
      return {
        ...current,
        steps: [
          ...current.steps,
          kind === 'HUMAN'
            ? {
                key,
                name: '人工确认',
                kind: 'HUMAN',
                agentSlug: 'user',
                prompt: '',
                inputFrom: prevAgent ? [prevAgent.key] : [],
              }
            : {
                key,
                name: `步骤 ${seq}`,
                kind: 'AGENT',
                agentSlug: 'main-agent',
                prompt: '',
                inputFrom: prevAgent ? [prevAgent.key] : [],
              },
        ],
      }
    })
  }

  const removeStep = (index) => {
    setDraft((current) => {
      if (!current) return current
      const removedKey = current.steps[index]?.key
      const steps = current.steps
        .filter((_, i) => i !== index)
        .map((step) => ({
          ...step,
          inputFrom: (step.inputFrom || []).filter((dep) => dep !== removedKey),
        }))
      return { ...current, steps }
    })
  }

  const handleGenerateDraft = async () => {
    if (!aiPrompt.trim()) return
    setNotice(null)
    try {
      const result = await generateDraft({
        variables: { prompt: aiPrompt.trim() },
      })
      const generated = result?.data?.draftWorkflowTemplate
      if (generated) {
        setDraft(cloneForEdit(generated, false))
        setDraft((current) => (current ? { ...current, isNew: true } : current))
        setNotice({
          tone: 'success',
          text: '已生成工作流草稿，请核对步骤与岗位后再点击「保存模板」。',
        })
      }
    } catch (err) {
      setNotice({ tone: 'error', text: err.message || '生成草稿失败' })
    }
  }

  const handleSave = async () => {
    if (!draft) return
    setNotice(null)
    try {
      const sanitizedSteps = draft.steps.map((step, index) => {
        const priorKeys = new Set(
          draft.steps.slice(0, index).map((item) => item.key)
        )
        return {
          key: step.key.trim(),
          name: step.name.trim(),
          kind: step.kind,
          agentSlug: step.kind === 'HUMAN' ? 'user' : step.agentSlug,
          ...(step.kind === 'AGENT' && step.prompt?.trim()
            ? { prompt: step.prompt.trim() }
            : {}),
          inputFrom: (step.inputFrom || []).filter((dep) => priorKeys.has(dep)),
        }
      })
      await saveTemplate({
        variables: {
          input: {
            key: draft.key.trim(),
            name: draft.name.trim(),
            description: draft.description?.trim() || '',
            alias: draft.alias?.trim() || '',
            defaultTool: draft.defaultTool || 'codex',
            enabled: draft.enabled !== false,
            steps: sanitizedSteps,
          },
        },
      })
      setNotice({ tone: 'success', text: `已保存工作流模板「${draft.name}」` })
      setDraft((current) => (current ? { ...current, isNew: false } : current))
      await refetch()
      emitChanged()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message || '保存模板失败' })
    }
  }

  const handleDelete = async (key) => {
    setNotice(null)
    try {
      await deleteTemplate({ variables: { key } })
      if (draft?.key === key) setDraft(null)
      setNotice({ tone: 'success', text: '已删除自定义工作流模板' })
      await refetch()
      emitChanged()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message || '删除失败' })
    }
  }

  const handleExport = async (template) => {
    const payload = JSON.stringify(
      {
        key: template.key,
        name: template.name,
        description: template.description || '',
        alias: template.alias || '',
        defaultTool: template.defaultTool || 'codex',
        enabled: template.enabled !== false,
        steps: template.steps.map((step) => ({
          key: step.key,
          name: step.name,
          kind: step.kind,
          agentSlug: step.agentSlug,
          ...(step.prompt ? { prompt: step.prompt } : {}),
          ...(step.inputFrom ? { inputFrom: step.inputFrom } : {}),
        })),
      },
      null,
      2
    )
    const copied = await copyText(payload)
    setNotice({
      tone: copied ? 'success' : 'error',
      text: copied
        ? `已复制「${template.name}」的 JSON 配置到剪贴板`
        : '复制 JSON 失败，请稍后重试',
    })
  }

  const handleConfirmImport = () => {
    try {
      const parsed = JSON.parse(importJson)
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !Array.isArray(parsed.steps)
      ) {
        throw new Error('JSON 中缺少 steps 数组')
      }
      setDraft(cloneForEdit(parsed, false))
      setDraft((current) => (current ? { ...current, isNew: true } : current))
      setImportOpen(false)
      setImportJson('')
      setNotice({
        tone: 'success',
        text: '已导入到编辑区，核对无误后点击「保存模板」。',
      })
    } catch (err) {
      setNotice({ tone: 'error', text: `JSON 导入失败：${err.message}` })
    }
  }

  return (
    <div
      className="appearance-settings ant-card ant-card-bordered"
      style={{ padding: 20 }}
    >
      <div className="appearance-settings-head">
        <div>
          <h2>工作流模板</h2>
          <p>
            使用纵向步骤卡片自由编排多岗位接力与人工确认门禁，无需改代码或重新打包。自定义模板默认以只读分析模式运行。
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            icon={<Upload size={14} aria-hidden="true" />}
            onClick={() => setImportOpen(true)}
          >
            导入 JSON
          </Button>
          <Button
            type="primary"
            icon={<Plus size={14} aria-hidden="true" />}
            onClick={() => {
              setNotice(null)
              setDraft(createBlankDraft())
            }}
          >
            新建模板
          </Button>
        </div>
      </div>

      <div className="workflow-editor-ai">
        <Input
          aria-label="用一句话描述期望的工作流"
          placeholder="智能建流：例如「产品拆需求 → 交互给页面结构 → 人工确认 → 研发列技术方案」"
          value={aiPrompt}
          onChange={(event) => setAiPrompt(event.target.value)}
          onPressEnter={() => void handleGenerateDraft()}
        />
        <Button
          icon={<Sparkles size={14} aria-hidden="true" />}
          loading={drafting}
          disabled={!aiPrompt.trim()}
          onClick={() => void handleGenerateDraft()}
        >
          生成草稿
        </Button>
      </div>

      {notice && (
        <Alert
          type={notice.tone === 'error' ? 'error' : 'success'}
          showIcon
          closable
          style={{ marginTop: 12 }}
          title={notice.text}
          onClose={() => setNotice(null)}
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          style={{ marginTop: 12 }}
          title={`读取模板失败：${error.message}`}
        />
      )}

      <div className="workflow-editor-layout">
        <aside className="workflow-editor-list" aria-label="工作流模板列表">
          {loading && !templates.length && (
            <p className="appearance-settings-hint">正在读取工作流模板…</p>
          )}
          {templates.map((template) => (
            <div
              key={template.key}
              className={`workflow-template-item ${draft?.key === template.key ? 'is-active' : ''}`}
            >
              <div className="workflow-template-item-head">
                <strong>{template.name}</strong>
                <Tag color={template.builtin ? 'default' : 'blue'}>
                  {template.builtin ? '内置' : '自定义'}
                </Tag>
                {template.enabled === false && (
                  <Tag color="warning">已停用</Tag>
                )}
              </div>
              <small>
                {template.steps.length} 步
                {template.alias ? ` · 别名「${template.alias}」` : ''} · v
                {template.version}
              </small>
              <div className="workflow-template-item-actions">
                {template.builtin ? (
                  <Button
                    size="small"
                    icon={<Copy size={12} aria-hidden="true" />}
                    onClick={() => setDraft(cloneForEdit(template, true))}
                  >
                    复制魔改
                  </Button>
                ) : (
                  <Button
                    size="small"
                    onClick={() => setDraft(cloneForEdit(template, false))}
                  >
                    编辑
                  </Button>
                )}
                <Button
                  size="small"
                  icon={<Download size={12} aria-hidden="true" />}
                  onClick={() => void handleExport(template)}
                >
                  导出
                </Button>
                {!template.builtin && (
                  <Popconfirm
                    title={`确定删除「${template.name}」？`}
                    okText="删除"
                    cancelText="取消"
                    onConfirm={() => void handleDelete(template.key)}
                  >
                    <Button
                      size="small"
                      danger
                      aria-label={`删除模板 ${template.name}`}
                      icon={<Trash2 size={12} aria-hidden="true" />}
                    />
                  </Popconfirm>
                )}
              </div>
            </div>
          ))}
        </aside>

        <section className="workflow-editor-panel" aria-label="步骤卡片编辑器">
          {!draft ? (
            <div className="workflow-editor-empty">
              <p>
                选择左侧模板进行编辑/复制，或点击「新建模板」与「生成草稿」。
              </p>
            </div>
          ) : (
            <div className="workflow-editor-form">
              <div className="workflow-editor-meta">
                <Input
                  aria-label="模板名称"
                  placeholder="模板名称（如：产品方案接力）"
                  value={draft.name}
                  maxLength={60}
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                />
                <Input
                  aria-label="模板标识 key"
                  placeholder="唯一 key（小写字母/数字/-）"
                  value={draft.key}
                  disabled={!draft.isNew}
                  maxLength={48}
                  onChange={(event) =>
                    setDraft({ ...draft, key: event.target.value })
                  }
                />
                <Input
                  aria-label="命令条短别名"
                  placeholder="命令条短别名（可选）"
                  value={draft.alias}
                  maxLength={16}
                  onChange={(event) =>
                    setDraft({ ...draft, alias: event.target.value })
                  }
                />
                <Select
                  aria-label="默认执行引擎"
                  value={draft.defaultTool}
                  options={ENGINE_OPTIONS}
                  onChange={(value) =>
                    setDraft({ ...draft, defaultTool: value })
                  }
                />
              </div>

              <div className="workflow-editor-meta-sub">
                <Input
                  aria-label="模板简介"
                  placeholder="简短说明适用场景（可选）"
                  value={draft.description}
                  maxLength={300}
                  onChange={(event) =>
                    setDraft({ ...draft, description: event.target.value })
                  }
                />
                <div className="action-registry-pin">
                  <span>启用</span>
                  <Switch
                    size="small"
                    aria-label="启用此模板"
                    checked={draft.enabled}
                    onChange={(checked) =>
                      setDraft({ ...draft, enabled: checked })
                    }
                  />
                </div>
              </div>

              <div className="workflow-step-cards">
                {draft.steps.map((step, index) => {
                  const priorAgentOptions = draft.steps
                    .slice(0, index)
                    .filter((item) => item.kind === 'AGENT')
                    .map((item) => ({
                      value: item.key,
                      label: `${item.name} (${item.key})`,
                    }))
                  return (
                    <article
                      key={step.key}
                      className={`workflow-step-card ${step.kind === 'HUMAN' ? 'is-human' : ''}`}
                    >
                      <header className="workflow-step-card-head">
                        <span className="workflow-step-order">{index + 1}</span>
                        <Tag color={step.kind === 'HUMAN' ? 'gold' : 'green'}>
                          {step.kind === 'HUMAN' ? (
                            <>
                              <ShieldCheck size={12} aria-hidden="true" />{' '}
                              人工确认门禁
                            </>
                          ) : (
                            '岗位步骤'
                          )}
                        </Tag>
                        <Input
                          aria-label={`第 ${index + 1} 步名称`}
                          value={step.name}
                          maxLength={60}
                          onChange={(event) =>
                            updateStep(index, { name: event.target.value })
                          }
                        />
                        <div className="workflow-step-moves">
                          <Button
                            size="small"
                            aria-label={`上移步骤 ${step.name}`}
                            disabled={index === 0}
                            icon={<ArrowUp size={12} aria-hidden="true" />}
                            onClick={() => moveStep(index, -1)}
                          />
                          <Button
                            size="small"
                            aria-label={`下移步骤 ${step.name}`}
                            disabled={index === draft.steps.length - 1}
                            icon={<ArrowDown size={12} aria-hidden="true" />}
                            onClick={() => moveStep(index, 1)}
                          />
                          <Button
                            size="small"
                            danger
                            aria-label={`删除步骤 ${step.name}`}
                            disabled={draft.steps.length <= 1}
                            icon={<Trash2 size={12} aria-hidden="true" />}
                            onClick={() => removeStep(index)}
                          />
                        </div>
                      </header>

                      {step.kind === 'AGENT' && (
                        <div className="workflow-step-card-body">
                          <div className="workflow-step-row">
                            <Select
                              aria-label={`第 ${index + 1} 步执行岗位`}
                              value={step.agentSlug}
                              options={AGENT_OPTIONS}
                              style={{ minWidth: 190 }}
                              onChange={(value) =>
                                updateStep(index, { agentSlug: value })
                              }
                            />
                            {priorAgentOptions.length > 0 && (
                              <Select
                                mode="multiple"
                                allowClear
                                aria-label={`第 ${index + 1} 步上游依赖`}
                                placeholder="引用上游步骤产物（默认自动带入上一步）"
                                value={step.inputFrom}
                                options={priorAgentOptions}
                                style={{ flex: 1, minWidth: 200 }}
                                onChange={(values) =>
                                  updateStep(index, { inputFrom: values })
                                }
                              />
                            )}
                          </div>
                          <Input.TextArea
                            aria-label={`第 ${index + 1} 步指令`}
                            rows={2}
                            maxLength={2000}
                            placeholder="本步指令 Prompt（保持只读分析）"
                            value={step.prompt}
                            onChange={(event) =>
                              updateStep(index, { prompt: event.target.value })
                            }
                          />
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>

              <div className="workflow-editor-footer">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    disabled={draft.steps.length >= 8}
                    onClick={() => addStep('AGENT')}
                  >
                    + 添加岗位步骤
                  </Button>
                  <Button
                    disabled={draft.steps.length >= 8}
                    onClick={() => addStep('HUMAN')}
                  >
                    + 添加人工确认门禁
                  </Button>
                </div>
                <Button
                  type="primary"
                  loading={saving}
                  onClick={() => void handleSave()}
                >
                  保存模板
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={importOpen}
        title="导入工作流模板 JSON"
        okText="导入到编辑区"
        cancelText="取消"
        onCancel={() => setImportOpen(false)}
        onOk={handleConfirmImport}
      >
        <Input.TextArea
          aria-label="粘贴工作流 JSON"
          rows={10}
          value={importJson}
          placeholder='{"key":"custom-demo","name":"示例流程","steps":[...]}'
          onChange={(event) => setImportJson(event.target.value)}
        />
      </Modal>
    </div>
  )
}

export default WorkflowTemplateEditor
