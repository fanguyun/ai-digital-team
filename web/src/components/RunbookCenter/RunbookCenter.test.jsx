import { fireEvent, render, screen, waitFor } from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import RunbookCenter from './RunbookCenter'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
}))
jest.mock('src/components/MarkdownDocument/MarkdownDocument', () => ({
  __esModule: true,
  default: ({ content }) => <div data-testid="runbook-markdown">{content}</div>,
}))

const originalMessageChannel = global.MessageChannel
beforeAll(() => {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }))
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  if (!global.MessageChannel) {
    global.MessageChannel = class {
      port1 = { onmessage: null, close() {} }
      port2 = {
        postMessage: (d) =>
          setTimeout(() => this.port1.onmessage?.({ data: d }), 0),
        close() {},
      }
    }
  }
})
afterAll(() => {
  global.MessageChannel = originalMessageChannel
})

const preset = {
  id: 'p1',
  key: 'staging-cluster',
  name: '测试集群',
  kubeContext: 'k8s-staging',
  env: 'staging',
  namespaces: [
    {
      name: 'trade',
      apps: [
        {
          name: 'order-service',
          workload: 'deployment/order-service',
          container: 'order-service',
        },
      ],
    },
  ],
}

describe('RunbookCenter', () => {
  it('runs deploy precheck, shows double-confirmation modal, confirms update, and offers quick rollback', async () => {
    const prepareRun = {
      id: 'run-1',
      scenarioKey: 'k8s-deploy-image',
      title: '部署 order-service → order:1.2.3',
      presetKey: 'staging-cluster',
      presetName: '测试集群',
      kubeContext: 'k8s-staging',
      env: 'staging',
      namespace: 'trade',
      appName: 'order-service',
      workload: 'deployment/order-service',
      container: 'order-service',
      status: 'AWAITING_CONFIRM',
      previousImage: 'order:1.2.2',
      targetImage: 'order:1.2.3',
      commandPreview:
        'kubectl --context k8s-staging -n trade set image deployment/order-service order-service=order:1.2.3',
      rollbackCommand:
        'kubectl --context k8s-staging -n trade set image deployment/order-service order-service=order:1.2.2',
      summary: '预检完成',
    }
    const doneRun = {
      ...prepareRun,
      status: 'COMPLETED',
      reportPath: 'vault://reports/runbooks/run-1.md',
      summary: '部署成功',
    }
    const mutations = {
      PrepareK8sImageDeploy: jest
        .fn()
        .mockResolvedValue({ data: { prepareK8sImageDeploy: prepareRun } }),
      ConfirmK8sImageDeploy: jest
        .fn()
        .mockResolvedValue({ data: { confirmK8sImageDeploy: doneRun } }),
      CancelK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      VerifyK8sDeployment: jest.fn().mockResolvedValue({ data: {} }),
      RunK8sLogAnalysis: jest.fn().mockResolvedValue({ data: {} }),
      RunK8sHealthReport: jest.fn().mockResolvedValue({ data: {} }),
      DispatchRunbookAgentAnalysis: jest.fn().mockResolvedValue({ data: {} }),
    }
    useQuery.mockImplementation((query, options) => {
      const op = query.definitions[0].name.value
      if (op === 'RunbookReportContent') {
        return {
          data: options?.skip
            ? undefined
            : { runbookReportContent: '# 部署简报' },
          loading: false,
        }
      }
      return {
        data: { opsPresets: [preset], runbookRuns: [doneRun] },
        loading: false,
        refetch: jest.fn().mockResolvedValue({ data: {} }),
      }
    })
    useMutation.mockImplementation((query) => [
      mutations[query.definitions[0].name.value],
      { loading: false },
    ])

    render(<RunbookCenter />)
    fireEvent.change(screen.getByLabelText('目标镜像 ID'), {
      target: { value: 'order:1.2.3' },
    })
    fireEvent.click(screen.getByRole('button', { name: '预检并核对变更' }))

    expect(
      await screen.findByText('二次确认：仅更新容器镜像')
    ).toBeInTheDocument()
    expect(screen.getByText('order:1.2.2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '确认更新镜像' }))
    await waitFor(() =>
      expect(mutations.ConfirmK8sImageDeploy).toHaveBeenCalledWith({
        variables: { id: 'run-1', expectedTargetImage: 'order:1.2.3' },
      })
    )

    // 快速回退按钮会以 previousImage 重新发起预检确认
    fireEvent.click(screen.getByRole('button', { name: '快速回退镜像' }))
    await waitFor(() =>
      expect(mutations.PrepareK8sImageDeploy).toHaveBeenLastCalledWith({
        variables: {
          input: {
            presetKey: 'staging-cluster',
            namespace: 'trade',
            appName: 'order-service',
            targetImage: 'order:1.2.2',
          },
        },
      })
    )
  })

  it('dispatches read-only deep analysis with selected local agent and links to task', async () => {
    const logRun = {
      id: 'run-log-1',
      scenarioKey: 'k8s-log-analysis',
      title: '日志分析 · order-service（近 1h）',
      presetKey: 'staging-cluster',
      presetName: '测试集群',
      kubeContext: 'k8s-staging',
      env: 'staging',
      namespace: 'trade',
      appName: 'order-service',
      workload: 'deployment/order-service',
      container: 'order-service',
      status: 'COMPLETED',
      reportPath: 'vault://reports/runbooks/run-log-1.md',
      summary: '命中 2 条超时异常',
    }
    const dispatchMock = jest.fn().mockResolvedValue({
      data: {
        dispatchRunbookAgentAnalysis: {
          taskId: 'task-deep-1',
          taskTitle: '[深度分析] 日志分析 · order-service（近 1h）',
          tool: 'deepseek-harness',
          agentSlug: 'platform-operations-agent',
        },
      },
    })
    const mutations = {
      PrepareK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      ConfirmK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      CancelK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      VerifyK8sDeployment: jest.fn().mockResolvedValue({ data: {} }),
      RunK8sLogAnalysis: jest.fn().mockResolvedValue({ data: {} }),
      RunK8sHealthReport: jest.fn().mockResolvedValue({ data: {} }),
      DispatchRunbookAgentAnalysis: dispatchMock,
    }
    useQuery.mockImplementation((query, options) => {
      const op = query.definitions[0].name.value
      if (op === 'RunbookReportContent') {
        return {
          data: options?.skip
            ? undefined
            : { runbookReportContent: '# 日志分析简报' },
          loading: false,
        }
      }
      return {
        data: { opsPresets: [preset], runbookRuns: [logRun] },
        loading: false,
        refetch: jest.fn().mockResolvedValue({ data: {} }),
      }
    })
    useMutation.mockImplementation((query) => [
      mutations[query.definitions[0].name.value],
      { loading: false },
    ])

    const onOpenTask = jest.fn()
    render(<RunbookCenter onOpenTask={onOpenTask} />)

    const agentSelect = screen.getByLabelText('选择深度分析本地 Agent')
    fireEvent.mouseDown(agentSelect)
    fireEvent.click(await screen.findByTitle('DeepSeek Harness (dsh)'))

    fireEvent.click(screen.getByRole('button', { name: '交给 Agent 深度分析' }))

    await waitFor(() =>
      expect(dispatchMock).toHaveBeenCalledWith({
        variables: { id: 'run-log-1', tool: 'deepseek-harness' },
      })
    )

    fireEvent.click(await screen.findByRole('button', { name: '前往任务查看' }))
    expect(onOpenTask).toHaveBeenCalledWith('task-deep-1')
  })

  it('passes extended log options, extraPrompt, and auto-opens confirmation for openRunbookId', async () => {
    const waitingRun = {
      id: 'rb-wait-1',
      scenarioKey: 'k8s-deploy-image',
      title: '部署 order-service → order:2.0.0',
      presetKey: 'staging-cluster',
      presetName: '测试集群',
      kubeContext: 'k8s-staging',
      env: 'staging',
      namespace: 'trade',
      appName: 'order-service',
      workload: 'deployment/order-service',
      container: 'order-service',
      status: 'AWAITING_CONFIRM',
      previousImage: 'order:1.0.0',
      targetImage: 'order:2.0.0',
      commandPreview: 'kubectl set image ...',
      summary: '待确认',
    }
    const logRun = {
      ...waitingRun,
      id: 'rb-log-2',
      scenarioKey: 'k8s-log-analysis',
      title: '日志分析 · order-service（近 72h · 重启前）',
      status: 'COMPLETED',
      reportPath: 'vault://reports/runbooks/rb-log-2.md',
    }
    const runLogMock = jest.fn().mockResolvedValue({
      data: { runK8sLogAnalysis: logRun },
    })
    const dispatchMock = jest.fn().mockResolvedValue({
      data: {
        dispatchRunbookAgentAnalysis: {
          taskId: 'task-deep-2',
          taskTitle: '[深度分析] 日志分析',
          tool: 'codex',
          agentSlug: 'platform-operations-agent',
        },
      },
    })
    const mutations = {
      PrepareK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      ConfirmK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      CancelK8sImageDeploy: jest.fn().mockResolvedValue({ data: {} }),
      VerifyK8sDeployment: jest.fn().mockResolvedValue({ data: {} }),
      RunK8sLogAnalysis: runLogMock,
      RunK8sHealthReport: jest.fn().mockResolvedValue({ data: {} }),
      DispatchRunbookAgentAnalysis: dispatchMock,
    }
    useQuery.mockImplementation((query, options) => {
      const op = query.definitions[0].name.value
      if (op === 'RunbookReportContent') {
        return {
          data: options?.skip
            ? undefined
            : { runbookReportContent: '# 日志简报' },
          loading: false,
        }
      }
      return {
        data: { opsPresets: [preset], runbookRuns: [waitingRun, logRun] },
        loading: false,
        refetch: jest.fn().mockResolvedValue({ data: {} }),
      }
    })
    useMutation.mockImplementation((query) => [
      mutations[query.definitions[0].name.value],
      { loading: false },
    ])

    const onOpenRunbookHandled = jest.fn()
    render(
      <RunbookCenter
        openRunbookId="rb-wait-1"
        onOpenRunbookHandled={onOpenRunbookHandled}
      />
    )

    expect(
      await screen.findByText('二次确认：仅更新容器镜像')
    ).toBeInTheDocument()
    expect(onOpenRunbookHandled).toHaveBeenCalled()

    // 关闭弹窗后测试日志分析新参数与 extraPrompt
    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
    fireEvent.click(screen.getByRole('tab', { name: /只读日志分析/ }))

    fireEvent.mouseDown(screen.getByLabelText('日志时间窗口'))
    fireEvent.click(await screen.findByTitle('近 72 小时（低频）'))
    fireEvent.mouseDown(screen.getByLabelText('日志尾部行数'))
    fireEvent.click(await screen.findByTitle('500 行'))
    fireEvent.click(screen.getByLabelText(/查看重启前日志/))
    fireEvent.click(screen.getByRole('button', { name: '运行只读日志分析' }))

    await waitFor(() =>
      expect(runLogMock).toHaveBeenCalledWith({
        variables: {
          input: {
            presetKey: 'staging-cluster',
            namespace: 'trade',
            appName: 'order-service',
            since: '72h',
            tailLines: 500,
            previous: true,
          },
        },
      })
    )

    fireEvent.change(screen.getByLabelText('补充深度分析要求'), {
      target: { value: '重点查邮箱绑定' },
    })
    fireEvent.click(screen.getByRole('button', { name: '交给 Agent 深度分析' }))
    await waitFor(() =>
      expect(dispatchMock).toHaveBeenCalledWith({
        variables: {
          id: 'rb-log-2',
          tool: 'codex',
          extraPrompt: '重点查邮箱绑定',
        },
      })
    )
  })
})
