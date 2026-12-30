import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Select } from 'antd'
import {
  ArrowRight,
  ClipboardPaste,
  Copy,
  CornerDownLeft,
  Inbox,
  Paperclip,
  Search,
  Sparkles,
  X,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

import { WORKFLOW_TEMPLATES_CHANGED_EVENT } from 'src/components/WorkflowTemplateEditor/WorkflowTemplateEditor'
import {
  ACTION_REGISTRY_EVENT,
  getActionRegistry,
} from 'src/lib/actionRegistry'
import { copyText } from 'src/lib/clipboard'
import { useFocusTrap } from 'src/lib/focusTrap'
import { buildL0ContextPrompt } from 'src/lib/l0ContextBuilder'
import {
  engineLabelFor,
  nextLauncherEngine,
  parseQuickCommand,
} from 'src/lib/quickCommand'

import agentManifest from '../../../../agents/manifest.json'

const LAUNCHER_PROJECT_STORAGE_KEY = 'pdt.launcher.projectId'
const DISPATCH_TOOL_STORAGE_KEY = 'pdt.taskDispatch.tool'

const STATUS_META = {
  AWAITING_APPROVAL: { label: '待批准', section: 'plan' },
  AWAITING_REVIEW: { label: '待验收', section: 'review' },
  WAITING_CONFIRMATION: { label: '待确认', section: 'runs' },
  ENVIRONMENT_BLOCKED: { label: '阻塞', section: 'runs' },
}

const LAUNCHER_CONTEXT_QUERY = gql`
  query QuickLauncherContext {
    workspaceProjects {
      id
      key
      name
      defaultBranch
      gitValid
    }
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
    workflowTemplates {
      key
      name
      alias
      defaultTool
      enabled
      builtin
      steps {
        key
        name
        kind
        agentSlug
      }
    }
    tasks(
      statuses: [
        "AWAITING_APPROVAL"
        "AWAITING_REVIEW"
        "WAITING_CONFIRMATION"
        "ENVIRONMENT_BLOCKED"
      ]
    ) {
      id
      title
      status
      agentSlug
      updatedAt
    }
  }
`

const LAUNCHER_CREATE_WORKFLOW = gql`
  mutation QuickLauncherCreateWorkflow($input: CreateWorkflowTaskInput!) {
    createWorkflowTask(input: $input) {
      id
      workflow {
        version
      }
    }
  }
`

const LAUNCHER_START_WORKFLOW = gql`
  mutation QuickLauncherStartWorkflow(
    $taskId: ID!
    $version: Int!
    $tool: String
  ) {
    startWorkflow(taskId: $taskId, version: $version, tool: $tool) {
      id
    }
  }
`

const LAUNCHER_CREATE_TASK = gql`
  mutation QuickLauncherCreateTask($input: CreateTaskInput!) {
    createTask(input: $input) {
      id
      title
      status
    }
  }
`

const LAUNCHER_DISPATCH_TASK = gql`
  mutation QuickLauncherDispatchTask($id: ID!, $tool: String) {
    dispatchTask(id: $id, tool: $tool) {
      id
      status
    }
  }
`

const LAUNCHER_PREPARE_DEPLOY = gql`
  mutation QuickLauncherPrepareDeploy($input: PrepareK8sDeployInput!) {
    prepareK8sImageDeploy(input: $input) {
      id
      presetName
      kubeContext
      env
      namespace
      appName
      workload
      container
      previousImage
      targetImage
      commandPreview
      rollbackCommand
      summary
    }
  }
`

const LAUNCHER_CONFIRM_DEPLOY = gql`
  mutation QuickLauncherConfirmDeploy($id: ID!, $expectedTargetImage: String!) {
    confirmK8sImageDeploy(id: $id, expectedTargetImage: $expectedTargetImage) {
      id
      status
      summary
    }
  }
`

const LAUNCHER_CANCEL_DEPLOY = gql`
  mutation QuickLauncherCancelDeploy($id: ID!) {
    cancelK8sImageDeploy(id: $id) {
      id
    }
  }
`

const LAUNCHER_RUN_LOGS = gql`
  mutation QuickLauncherRunLogs($input: RunK8sReadonlyInput!) {
    runK8sLogAnalysis(input: $input) {
      id
      status
      summary
    }
  }
`

const LAUNCHER_RUN_HEALTH = gql`
  mutation QuickLauncherRunHealth($input: RunK8sReadonlyInput!) {
    runK8sHealthReport(input: $input) {
      id
      status
      summary
    }
  }
`

const readStorage = (key, fallback = '') => {
  try {
    return window.localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

const writeStorage = (key, value) => {
  try {
    if (value) window.localStorage.setItem(key, value)
    else window.localStorage.removeItem(key)
  } catch {
    // Ignore storage failures in private browsing.
  }
}

const openMainTarget = (target = {}) => {
  if (typeof window !== 'undefined' && window.flockLauncher?.openMain) {
    window.flockLauncher.openMain(target)
    return
  }
  const url = new URL(window.location.href)
  url.searchParams.delete('surface')
  if (target.view && target.view !== 'overview') {
    url.searchParams.set('view', target.view)
  } else {
    url.searchParams.delete('view')
  }
  if (target.taskId) url.searchParams.set('taskId', target.taskId)
  else url.searchParams.delete('taskId')
  if (target.section) url.searchParams.set('section', target.section)
  else url.searchParams.delete('section')
  window.location.assign(url.toString())
}

const QuickLauncher = ({
  embedded = false,
  initialInput = '',
  autoSubmit = false,
  requestToken = 0,
  onClose,
  onNavigateMain,
}) => {
  const panelRef = useRef(null)
  const inputRef = useRef(null)
  const lastHandledTokenRef = useRef(0)
  const autoSubmitHandledRef = useRef(0)
  const [input, setInput] = useState(initialInput)
  const [overrideTool, setOverrideTool] = useState(null)
  const [actions, setActions] = useState(() => getActionRegistry())
  const [projectId, setProjectId] = useState(() =>
    readStorage(LAUNCHER_PROJECT_STORAGE_KEY)
  )
  const [clipboardText, setClipboardText] = useState('')
  const [attachedFiles, setAttachedFiles] = useState([])
  const [showPending, setShowPending] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [rbPresetKey, setRbPresetKey] = useState('')
  const [rbNamespace, setRbNamespace] = useState('')
  const [rbAppName, setRbAppName] = useState('')
  const [rbImage, setRbImage] = useState('')
  const [rbSince, setRbSince] = useState('1h')
  const [rbConfirmRun, setRbConfirmRun] = useState(null)

  useFocusTrap(panelRef, embedded)

  const navigateMain = useCallback(
    (target = {}) => {
      if (onNavigateMain) {
        onNavigateMain(target)
        onClose?.()
        return
      }
      openMainTarget(target)
    },
    [onClose, onNavigateMain]
  )

  const defaultTool = useMemo(
    () => readStorage(DISPATCH_TOOL_STORAGE_KEY, 'codex'),
    []
  )

  const { data, refetch } = useQuery(LAUNCHER_CONTEXT_QUERY, {
    fetchPolicy: 'cache-and-network',
  })
  const [createTask] = useMutation(LAUNCHER_CREATE_TASK)
  const [dispatchTask] = useMutation(LAUNCHER_DISPATCH_TASK)
  const [createWorkflowTask] = useMutation(LAUNCHER_CREATE_WORKFLOW)
  const [startWorkflow] = useMutation(LAUNCHER_START_WORKFLOW)
  const [prepareDeploy] = useMutation(LAUNCHER_PREPARE_DEPLOY)
  const [confirmDeploy] = useMutation(LAUNCHER_CONFIRM_DEPLOY)
  const [cancelDeploy] = useMutation(LAUNCHER_CANCEL_DEPLOY)
  const [runLogs] = useMutation(LAUNCHER_RUN_LOGS)
  const [runHealth] = useMutation(LAUNCHER_RUN_HEALTH)

  useEffect(() => {
    const sync = () => setActions(getActionRegistry())
    const syncWorkflows = () => void refetch()
    window.addEventListener(ACTION_REGISTRY_EVENT, sync)
    window.addEventListener(WORKFLOW_TEMPLATES_CHANGED_EVENT, syncWorkflows)
    return () => {
      window.removeEventListener(ACTION_REGISTRY_EVENT, sync)
      window.removeEventListener(
        WORKFLOW_TEMPLATES_CHANGED_EVENT,
        syncWorkflows
      )
    }
  }, [refetch])

  const mergedActions = useMemo(() => {
    const workflowActions = (data?.workflowTemplates || [])
      .filter(
        (tpl) => tpl && tpl.enabled !== false && String(tpl.alias || '').trim()
      )
      .map((tpl) => ({
        id: `workflow:${tpl.key}`,
        templateKey: tpl.key,
        alias: String(tpl.alias).trim(),
        extraAliases: [],
        label: tpl.name,
        description: `多步工作流（${tpl.steps?.length || 0} 步）`,
        kind: 'workflow',
        agentSlug:
          tpl.steps?.find((s) => s.kind === 'AGENT')?.agentSlug || 'main-agent',
        defaultTool: tpl.defaultTool || 'codex',
        stepCount: tpl.steps?.length || 0,
        pinned: true,
        defaultTitle: tpl.name,
      }))
    return [...workflowActions, ...actions]
  }, [actions, data?.workflowTemplates])

  const pinnedActions = useMemo(
    () => mergedActions.filter((action) => action.pinned).slice(0, 8),
    [mergedActions]
  )

  const opsPresets = useMemo(() => data?.opsPresets || [], [data?.opsPresets])
  const activeRbPreset = useMemo(
    () =>
      opsPresets.find((item) => item.key === rbPresetKey) ||
      opsPresets[0] ||
      null,
    [opsPresets, rbPresetKey]
  )
  const rbNamespaces = activeRbPreset?.namespaces || []
  const activeRbNamespace = useMemo(
    () =>
      rbNamespaces.find((item) => item.name === rbNamespace) ||
      rbNamespaces[0] ||
      null,
    [rbNamespace, rbNamespaces]
  )
  const rbApps = activeRbNamespace?.apps || []
  const activeRbApp = useMemo(
    () => rbApps.find((item) => item.name === rbAppName) || rbApps[0] || null,
    [rbAppName, rbApps]
  )

  const projects = useMemo(
    () => data?.workspaceProjects || [],
    [data?.workspaceProjects]
  )
  const pendingTasks = useMemo(() => {
    const list = data?.tasks || []
    return [...list].sort(
      (a, b) =>
        new Date(b.updatedAt || 0).getTime() -
        new Date(a.updatedAt || 0).getTime()
    )
  }, [data?.tasks])

  const activeProject = projects.find((item) => item.id === projectId) || null

  const parsed = useMemo(
    () =>
      parseQuickCommand(input, {
        agents: agentManifest.agents || [],
        actions: mergedActions,
        defaultTool,
        overrideTool,
      }),
    [defaultTool, input, mergedActions, overrideTool]
  )

  useEffect(() => {
    inputRef.current?.focus()
    if (typeof window === 'undefined' || !window.flockLauncher?.onShown) {
      return undefined
    }
    return window.flockLauncher.onShown(() => {
      setFeedback(null)
      setActions(getActionRegistry())
      void refetch()
      window.requestAnimationFrame(() => inputRef.current?.focus())
    })
  }, [refetch])

  const handleSelectProject = (nextId) => {
    setProjectId(nextId)
    writeStorage(LAUNCHER_PROJECT_STORAGE_KEY, nextId)
  }

  const handleAttachClipboard = async () => {
    setFeedback(null)
    try {
      const text = window.flockLauncher?.readClipboardText
        ? await window.flockLauncher.readClipboardText()
        : await navigator.clipboard?.readText()
      const cleaned = String(text || '').trim()
      if (!cleaned) {
        setFeedback({ tone: 'info', text: '剪贴板里暂时没有可附加的文本。' })
        return
      }
      setClipboardText(cleaned.slice(0, 4000))
    } catch {
      setFeedback({
        tone: 'error',
        text: '无法读取剪贴板，请直接粘贴到输入框。',
      })
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    const files = Array.from(event.dataTransfer?.files || [])
    if (!files.length) return
    setAttachedFiles((current) => {
      const next = [...current]
      for (const file of files) {
        const entry = file.path || file.name
        if (entry && !next.includes(entry)) next.push(entry)
      }
      return next
    })
  }

  const handleCycleEngine = useCallback(() => {
    const nextTool = nextLauncherEngine(parsed.tool)
    setOverrideTool(nextTool)
    writeStorage(DISPATCH_TOOL_STORAGE_KEY, nextTool)
  }, [parsed.tool])

  const handleCopyL0Context = async () => {
    if (parsed.kind !== 'dispatch' && parsed.kind !== 'workflow') return
    const prompt = buildL0ContextPrompt({
      parsed,
      project: activeProject,
      clipboardText,
      attachedFiles,
    })
    const copied = await copyText(prompt)
    setFeedback(
      copied
        ? {
            tone: 'success',
            text: `已复制前台上下文指令（${parsed.agentName}），可直接切到 ${parsed.toolLabel} 粘贴开始对话。`,
          }
        : {
            tone: 'error',
            text: '复制前台上下文失败，请重试或手动复制。',
          }
    )
  }

  const handleSubmit = useCallback(
    async (rawOverride) => {
      if (submitting) return
      const targetCommand =
        typeof rawOverride === 'string'
          ? parseQuickCommand(rawOverride, {
              agents: agentManifest.agents || [],
              actions: mergedActions,
              defaultTool,
              overrideTool,
            })
          : parsed
      if (targetCommand.kind === 'empty') {
        if (pendingTasks.length > 0) setShowPending((value) => !value)
        return
      }
      if (targetCommand.kind === 'open-actions') {
        navigateMain({ view: 'actions' })
        return
      }
      if (targetCommand.kind === 'runbook') {
        if (!activeRbPreset || !activeRbNamespace || !activeRbApp) {
          setFeedback({
            tone: 'error',
            text: '请先在「设置 → 运维预设」配置集群、命名空间与应用。',
            view: 'health',
            settingsTab: 'ops-presets',
          })
          return
        }
        setSubmitting(true)
        setFeedback(null)
        try {
          if (targetCommand.runbookKey === 'k8s-deploy-image') {
            const image = (rbImage || targetCommand.rawArgs || '').trim()
            if (!image) {
              setFeedback({
                tone: 'error',
                text: '请先输入目标镜像 ID。',
              })
              return
            }
            const res = await prepareDeploy({
              variables: {
                input: {
                  presetKey: activeRbPreset.key,
                  namespace: activeRbNamespace.name,
                  appName: activeRbApp.name,
                  targetImage: image,
                },
              },
            })
            setRbConfirmRun(res?.data?.prepareK8sImageDeploy || null)
            return
          }

          if (targetCommand.runbookKey === 'k8s-log-analysis') {
            const res = await runLogs({
              variables: {
                input: {
                  presetKey: activeRbPreset.key,
                  namespace: activeRbNamespace.name,
                  appName: activeRbApp.name,
                  since: rbSince,
                },
              },
            })
            const run = res?.data?.runK8sLogAnalysis
            setFeedback({
              tone: run?.status === 'COMPLETED' ? 'success' : 'error',
              text: run?.summary || '日志分析已完成',
              view: 'runbooks',
            })
            return
          }

          const res = await runHealth({
            variables: {
              input: {
                presetKey: activeRbPreset.key,
                namespace: activeRbNamespace.name,
                appName: activeRbApp.name,
              },
            },
          })
          const run = res?.data?.runK8sHealthReport
          setFeedback({
            tone: run?.status === 'COMPLETED' ? 'success' : 'error',
            text: run?.summary || '健康简报已生成',
            view: 'runbooks',
          })
        } catch (rbError) {
          setFeedback({
            tone: 'error',
            text: rbError.message || '执行失败',
          })
        } finally {
          setSubmitting(false)
        }
        return
      }

      setSubmitting(true)
      setFeedback(null)
      try {
        const briefParts = [targetCommand.brief]
        if (clipboardText) {
          briefParts.push('', '## 附加剪贴板内容', clipboardText)
        }
        if (attachedFiles.length > 0) {
          briefParts.push(
            '',
            '## 附加文件',
            ...attachedFiles.map((file) => `- ${file}`)
          )
        }
        if (targetCommand.kind === 'workflow') {
          const createdWf = await createWorkflowTask({
            variables: {
              input: {
                templateKey: targetCommand.templateKey,
                title: targetCommand.title,
                questions: briefParts.join('\n'),
                scope: activeProject ? activeProject.name : '当前工作区',
                ...(activeProject ? { projectId: activeProject.id } : {}),
              },
            },
          })
          const wfTask = createdWf?.data?.createWorkflowTask
          if (!wfTask?.id) throw new Error('创建工作流任务未返回任务 ID')
          await startWorkflow({
            variables: {
              taskId: wfTask.id,
              version: wfTask.workflow?.version || 1,
              tool: targetCommand.tool,
            },
          })
          setInput('')
          setClipboardText('')
          setAttachedFiles([])
          setFeedback({
            tone: 'success',
            text: `已启动工作流「${targetCommand.templateName}」· ${engineLabelFor(targetCommand.tool)}`,
            taskId: wfTask.id,
            section: 'runs',
          })
          void refetch()
          return
        }
        const createResult = await createTask({
          variables: {
            input: {
              title: targetCommand.title,
              brief: briefParts.join('\n'),
              acceptance:
                targetCommand.acceptance ||
                (targetCommand.readOnly
                  ? '输出清晰结论与依据，无越界写入。'
                  : '改动聚焦目标问题，附自测结果与回滚说明。'),
              agentSlug: targetCommand.agentSlug,
              priority: 'P1',
              readOnly: targetCommand.readOnly,
              mode: targetCommand.mode,
              ...(activeProject ? { projectId: activeProject.id } : {}),
            },
          },
        })
        const created = createResult?.data?.createTask
        if (!created?.id) throw new Error('创建任务未返回任务 ID')

        await dispatchTask({
          variables: { id: created.id, tool: targetCommand.tool },
        })

        setInput('')
        setClipboardText('')
        setAttachedFiles([])
        setFeedback({
          tone: 'success',
          text: `已派发给「${targetCommand.agentName}」· ${engineLabelFor(targetCommand.tool)}`,
          taskId: created.id,
          section: targetCommand.mode === 'plan' ? 'plan' : 'runs',
        })
        void refetch()
      } catch (error) {
        setFeedback({
          tone: 'error',
          text: error?.message || '派发失败，请稍后重试。',
        })
      } finally {
        setSubmitting(false)
      }
    },
    [
      activeProject,
      attachedFiles,
      clipboardText,
      createTask,
      createWorkflowTask,
      activeRbApp,
      activeRbNamespace,
      activeRbPreset,
      prepareDeploy,
      rbImage,
      rbSince,
      runHealth,
      runLogs,
      defaultTool,
      dispatchTask,
      mergedActions,
      navigateMain,
      overrideTool,
      parsed,
      pendingTasks.length,
      refetch,
      startWorkflow,
      submitting,
    ]
  )

  useEffect(() => {
    if (!requestToken || lastHandledTokenRef.current === requestToken) return
    lastHandledTokenRef.current = requestToken
    setInput(initialInput || '')
    setFeedback(null)
    inputRef.current?.focus()
    if (
      autoSubmit &&
      initialInput &&
      initialInput.trim() &&
      autoSubmitHandledRef.current !== requestToken
    ) {
      autoSubmitHandledRef.current = requestToken
      void handleSubmit(initialInput)
    }
  }, [autoSubmit, handleSubmit, initialInput, requestToken])

  const handleKeyDown = (event) => {
    if (event.nativeEvent?.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      if (feedback?.tone === 'error') {
        setFeedback(null)
      } else if (onClose) {
        onClose()
      } else if (window.flockLauncher?.hide) {
        window.flockLauncher.hide()
      } else {
        setShowPending(false)
      }
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      handleCycleEngine()
      return
    }
    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault()
      void handleCopyL0Context()
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      void handleSubmit()
    }
  }

  const Container = embedded ? 'section' : 'main'
  const containerProps = embedded
    ? {
        ref: panelRef,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': '快速指令',
        tabIndex: -1,
      }
    : {}

  return (
    <Container
      {...containerProps}
      className={`quick-launcher ${embedded ? 'is-embedded' : ''} ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="quick-launcher-input-row">
        <Search size={18} className="quick-launcher-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(event) => {
            setInput(event.target.value)
            if (feedback?.tone !== 'success') setFeedback(null)
          }}
          onKeyDown={handleKeyDown}
          placeholder="输入目标，如：修 登录超时、审、研 竞品分析、@codex…"
          aria-label="快速命令输入框"
          disabled={submitting}
        />
        {input && (
          <button
            type="button"
            className="quick-launcher-clear"
            aria-label="清空指令"
            onClick={() => {
              setInput('')
              inputRef.current?.focus()
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="quick-launcher-secondary"
          disabled={
            submitting ||
            (parsed.kind !== 'dispatch' && parsed.kind !== 'workflow')
          }
          title="复制结构化上下文指令，切到前台工具粘贴对话"
          onClick={() => void handleCopyL0Context()}
        >
          <Copy size={13} aria-hidden="true" />
          <span>前台复制</span>
        </button>
        <button
          type="button"
          className="quick-launcher-submit"
          disabled={submitting || parsed.kind === 'empty'}
          aria-busy={submitting}
          onClick={() => void handleSubmit()}
        >
          <span>{submitting ? '派发中…' : '执行'}</span>
          <CornerDownLeft size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="quick-launcher-toolbar">
        <div className="quick-launcher-project">
          <span>项目</span>
          <Select
            size="small"
            variant="borderless"
            popupMatchSelectWidth={false}
            aria-label="目标项目"
            value={projectId || ''}
            onChange={(value) => handleSelectProject(value || '')}
            style={{ minWidth: 128, maxWidth: 220 }}
            options={[
              { value: '', label: '当前团队默认目录' },
              ...projects.map((project) => ({
                value: project.id,
                label: project.name,
              })),
            ]}
          />
        </div>

        <button
          type="button"
          className="quick-launcher-chip"
          onClick={() => void handleAttachClipboard()}
        >
          <ClipboardPaste size={13} aria-hidden="true" />
          <span>附加剪贴板</span>
        </button>

        <button
          type="button"
          className={`quick-launcher-chip ${showPending ? 'is-active' : ''}`}
          aria-expanded={showPending}
          onClick={() => setShowPending((value) => !value)}
        >
          <Inbox size={13} aria-hidden="true" />
          <span>待处理 {pendingTasks.length}</span>
        </button>
      </div>

      {(clipboardText || attachedFiles.length > 0) && (
        <div className="quick-launcher-attachments">
          {clipboardText && (
            <span className="quick-launcher-attachment">
              <ClipboardPaste size={12} aria-hidden="true" />
              <span>剪贴板 · {clipboardText.length} 字</span>
              <button
                type="button"
                aria-label="移除剪贴板内容"
                onClick={() => setClipboardText('')}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          )}
          {attachedFiles.map((file) => (
            <span key={file} className="quick-launcher-attachment">
              <Paperclip size={12} aria-hidden="true" />
              <span>{file.split(/[\\/]/).pop()}</span>
              <button
                type="button"
                aria-label={`移除文件 ${file}`}
                onClick={() =>
                  setAttachedFiles((current) =>
                    current.filter((item) => item !== file)
                  )
                }
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      <section className="quick-launcher-preview" aria-live="polite">
        {parsed.kind === 'empty' ? (
          <div className="quick-launcher-examples">
            <span className="quick-launcher-label">
              <Sparkles size={13} aria-hidden="true" /> 置顶快捷动作
            </span>
            <div className="quick-launcher-example-list">
              {pinnedActions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    if (action.kind === 'open-actions') {
                      setInput(action.alias)
                    } else {
                      setInput(`${action.alias} `)
                    }
                    inputRef.current?.focus()
                  }}
                >
                  {action.alias}
                  {action.kind !== 'open-actions' && (
                    <small className="quick-launcher-chip-label">
                      {action.label}
                    </small>
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : parsed.kind === 'open-actions' ? (
          <div className="quick-launcher-route">
            <ArrowRight size={15} aria-hidden="true" />
            <strong>{parsed.label}</strong>
            <span>{parsed.reason}</span>
          </div>
        ) : parsed.kind === 'runbook' ? (
          <div className="quick-launcher-route-card">
            <div className="quick-launcher-route">
              <ArrowRight size={15} aria-hidden="true" />
              <strong>{parsed.label}</strong>
              <span
                className={`quick-launcher-mode ${parsed.readOnly ? 'is-readonly' : 'is-plan'}`}
              >
                {parsed.readOnly ? '纯只读巡检' : '预检 + 二次确认'}
              </span>
            </div>
            {opsPresets.length === 0 ? (
              <div className="quick-launcher-runbook-form">
                <span>尚未配置集群预设，</span>
                <button
                  type="button"
                  className="quick-launcher-chip"
                  onClick={() =>
                    navigateMain({
                      view: 'health',
                      settingsTab: 'ops-presets',
                    })
                  }
                >
                  前往配置运维预设
                </button>
              </div>
            ) : (
              <div className="quick-launcher-runbook-form">
                <div className="quick-launcher-runbook-grid">
                  <div className="quick-launcher-runbook-field">
                    <span>集群</span>
                    <Select
                      size="small"
                      popupMatchSelectWidth={false}
                      aria-label="快捷集群预设"
                      value={activeRbPreset?.key || undefined}
                      onChange={(value) => {
                        setRbPresetKey(value || '')
                        setRbNamespace('')
                        setRbAppName('')
                        setRbConfirmRun(null)
                      }}
                      style={{ width: '100%' }}
                      options={opsPresets.map((preset) => ({
                        value: preset.key,
                        label: `${preset.name} (${preset.env})`,
                      }))}
                    />
                  </div>
                  <div className="quick-launcher-runbook-field">
                    <span>命名空间</span>
                    <Select
                      size="small"
                      popupMatchSelectWidth={false}
                      aria-label="快捷命名空间"
                      value={activeRbNamespace?.name || undefined}
                      onChange={(value) => {
                        setRbNamespace(value || '')
                        setRbAppName('')
                        setRbConfirmRun(null)
                      }}
                      style={{ width: '100%' }}
                      options={rbNamespaces.map((ns) => ({
                        value: ns.name,
                        label: ns.name,
                      }))}
                    />
                  </div>
                  <div className="quick-launcher-runbook-field">
                    <span>应用</span>
                    <Select
                      size="small"
                      popupMatchSelectWidth={false}
                      aria-label="快捷应用"
                      value={activeRbApp?.name || undefined}
                      onChange={(value) => {
                        setRbAppName(value || '')
                        setRbConfirmRun(null)
                      }}
                      style={{ width: '100%' }}
                      options={rbApps.map((app) => ({
                        value: app.name,
                        label: app.name,
                      }))}
                    />
                  </div>
                </div>

                <div className="quick-launcher-runbook-extra">
                  {parsed.runbookKey === 'k8s-deploy-image' && (
                    <label>
                      <span>目标镜像 ID</span>
                      <input
                        type="text"
                        aria-label="快捷目标镜像"
                        placeholder="registry/ns/app:tag"
                        value={rbImage || parsed.rawArgs || ''}
                        onChange={(event) => {
                          setRbImage(event.target.value)
                          setRbConfirmRun(null)
                        }}
                      />
                    </label>
                  )}
                  {parsed.runbookKey === 'k8s-log-analysis' && (
                    <div className="quick-launcher-runbook-field">
                      <span>时间窗口</span>
                      <Select
                        size="small"
                        popupMatchSelectWidth={false}
                        aria-label="快捷日志时间窗口"
                        value={rbSince}
                        onChange={(value) => setRbSince(value)}
                        style={{ width: '100%' }}
                        options={[
                          { value: '15m', label: '近 15 分钟' },
                          { value: '1h', label: '近 1 小时' },
                          { value: '6h', label: '近 6 小时' },
                          { value: '24h', label: '近 24 小时' },
                        ]}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    className="quick-launcher-submit"
                    disabled={submitting}
                    onClick={() => void handleSubmit()}
                  >
                    {parsed.runbookKey === 'k8s-deploy-image'
                      ? '预检并核对'
                      : '立即运行'}
                  </button>
                </div>

                {rbConfirmRun && (
                  <div
                    className="quick-launcher-runbook-confirm"
                    role="region"
                    aria-label="部署二次确认"
                  >
                    <strong>
                      {rbConfirmRun.env === 'prod'
                        ? '生产环境（仅生成命令，不自动变更）'
                        : '二次确认：仅更新镜像'}
                    </strong>
                    <div>
                      {rbConfirmRun.presetName} · {rbConfirmRun.namespace}/
                      {rbConfirmRun.appName}：
                      {rbConfirmRun.previousImage || '未知'} →{' '}
                      {rbConfirmRun.targetImage}
                    </div>
                    <pre>{rbConfirmRun.commandPreview}</pre>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="quick-launcher-submit"
                        disabled={submitting}
                        onClick={async () => {
                          setSubmitting(true)
                          try {
                            const res = await confirmDeploy({
                              variables: {
                                id: rbConfirmRun.id,
                                expectedTargetImage: rbConfirmRun.targetImage,
                              },
                            })
                            const done = res?.data?.confirmK8sImageDeploy
                            setRbConfirmRun(null)
                            setFeedback({
                              tone:
                                done?.status === 'FAILED' ? 'error' : 'success',
                              text: done?.summary || '部署流程已结束',
                              view: 'runbooks',
                            })
                          } catch (err) {
                            setFeedback({
                              tone: 'error',
                              text: err.message || '确认执行失败',
                            })
                          } finally {
                            setSubmitting(false)
                          }
                        }}
                      >
                        {rbConfirmRun.env === 'prod'
                          ? '生成核对单'
                          : '确认执行'}
                      </button>
                      <button
                        type="button"
                        className="quick-launcher-chip"
                        onClick={async () => {
                          const id = rbConfirmRun.id
                          setRbConfirmRun(null)
                          await cancelDeploy({ variables: { id } }).catch(
                            () => {}
                          )
                        }}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="quick-launcher-route-card">
            <div className="quick-launcher-route">
              <ArrowRight size={15} aria-hidden="true" />
              <strong>
                {parsed.agentName} · {parsed.toolLabel}
              </strong>
              <span
                className={`quick-launcher-mode ${parsed.readOnly ? 'is-readonly' : 'is-plan'}`}
              >
                {parsed.kind === 'workflow'
                  ? `多步工作流 · ${parsed.stepCount || 0} 步`
                  : parsed.readOnly
                    ? '只读分析'
                    : '方案确认后写入'}
              </span>
            </div>
            <p>{parsed.reason}</p>
          </div>
        )}
      </section>

      {feedback && (
        <div
          className={`quick-launcher-feedback tone-${feedback.tone}`}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
        >
          <span>{feedback.text}</span>
          {feedback.taskId && (
            <button
              type="button"
              onClick={() =>
                navigateMain({
                  view: 'tasks',
                  taskId: feedback.taskId,
                  section: feedback.section,
                })
              }
            >
              查看任务
            </button>
          )}
          {!feedback.taskId && feedback.view && (
            <button
              type="button"
              onClick={() =>
                navigateMain({
                  view: feedback.view,
                  ...(feedback.settingsTab
                    ? { settingsTab: feedback.settingsTab }
                    : {}),
                })
              }
            >
              {feedback.view === 'runbooks' ? '查看简报' : '前往设置'}
            </button>
          )}
        </div>
      )}

      {(showPending ||
        (parsed.kind === 'empty' && pendingTasks.length > 0)) && (
        <section className="quick-launcher-pending" aria-label="待处理任务">
          {pendingTasks.length === 0 ? (
            <p className="quick-launcher-empty">当前没有待处理任务。</p>
          ) : (
            pendingTasks.slice(0, 4).map((task) => {
              const meta = STATUS_META[task.status] || {
                label: '待处理',
                section: 'runs',
              }
              return (
                <button
                  key={task.id}
                  type="button"
                  className="quick-launcher-pending-item"
                  onClick={() =>
                    navigateMain({
                      view: 'tasks',
                      taskId: task.id,
                      section: meta.section,
                    })
                  }
                >
                  <span className="quick-launcher-pending-tag">
                    {meta.label}
                  </span>
                  <strong>{task.title}</strong>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
              )
            })
          )}
        </section>
      )}

      <footer className="quick-launcher-footer">
        <span>
          <kbd>Enter</kbd> 派发
        </span>
        <span>
          <kbd>⇧Enter</kbd> 前台复制
        </span>
        <span>
          <kbd>Tab</kbd> 换引擎
        </span>
        <span>
          <kbd>Esc</kbd> 隐藏
        </span>
        <button
          type="button"
          className="quick-launcher-open-main"
          onClick={() => {
            if (embedded && onClose) onClose()
            else navigateMain({ view: 'overview' })
          }}
        >
          {embedded ? '关闭' : '打开主界面'}
        </button>
      </footer>
    </Container>
  )
}

export default QuickLauncher
