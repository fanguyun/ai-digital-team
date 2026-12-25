jest.mock('src/lib/db', () => ({
  db: {
    opsPreset: { findUnique: jest.fn() },
    runbookRun: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
    taskRun: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    taskEvent: {
      create: jest.fn(),
    },
  },
}))

jest.mock('src/lib/artifactVault', () => ({
  toVaultPath: (...segments: string[]) => `vault://${segments.join('/')}`,
  writeVaultFile: (vaultPath: string) => vaultPath,
  readVaultOrRepoText: jest.fn(),
}))

jest.mock('src/lib/k8sRunbook', () => {
  const actual = jest.requireActual('src/lib/k8sRunbook')
  return {
    ...actual,
    analyzeK8sLogs: jest.fn(),
    inspectWorkloadSnapshot: jest.fn(),
    buildK8sHealthReport: jest.fn(),
  }
})

jest.mock('src/lib/runtimeEvents', () => ({
  publishTaskRun: jest.fn(),
}))

jest.mock('src/services/tasks/tasks', () => ({
  createTask: jest.fn(),
  dispatchTask: jest.fn(),
}))

import { readVaultOrRepoText } from 'src/lib/artifactVault'
import { db } from 'src/lib/db'
import { analyzeK8sLogs, inspectWorkloadSnapshot } from 'src/lib/k8sRunbook'
import { publishTaskRun } from 'src/lib/runtimeEvents'
import { createTask, dispatchTask } from 'src/services/tasks/tasks'

import {
  cancelK8sImageDeploy,
  dispatchRunbookAgentAnalysis,
  mapRunbookStatusToTaskRunStatus,
  prepareK8sImageDeploy,
  runK8sLogAnalysis,
} from './runbooks'

const presetRow = {
  id: 'preset-1',
  key: 'staging-cluster',
  name: '测试集群',
  kubeContext: 'k8s-staging',
  env: 'staging',
  namespacesJson: JSON.stringify([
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
  ]),
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('runbooks service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(db.opsPreset.findUnique as jest.Mock).mockResolvedValue(presetRow)
  })

  it('syncs runK8sLogAnalysis lifecycle to TaskRun with vault evidence and pubSub', async () => {
    const baseRun = {
      id: 'rb-log-1',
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
      status: 'RUNNING',
      summary: null,
      reportPath: null,
    }
    const doneRun = {
      ...baseRun,
      status: 'COMPLETED',
      reportPath: 'vault://reports/runbooks/rb-log-1.md',
      summary: '命中 2 条超时异常',
    }
    ;(db.runbookRun.create as jest.Mock).mockResolvedValue(baseRun)
    ;(db.runbookRun.update as jest.Mock).mockResolvedValue(doneRun)
    ;(analyzeK8sLogs as jest.Mock).mockResolvedValue({
      summary: '命中 2 条超时异常',
      markdown: '# 日志分析简报',
    })
    ;(db.taskRun.findFirst as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'tr-1',
        externalReference: 'runbook:rb-log-1',
        events: [{ sequence: 1 }],
      })
    ;(db.taskRun.create as jest.Mock).mockResolvedValue({
      id: 'tr-1',
      status: 'RUNNING',
    })
    ;(db.taskRun.update as jest.Mock).mockResolvedValue({
      id: 'tr-1',
      status: 'COMPLETED',
    })

    const pubSub = { publish: jest.fn() } as never
    await runK8sLogAnalysis(
      {
        input: {
          presetKey: 'staging-cluster',
          namespace: 'trade',
          appName: 'order-service',
          since: '1h',
        },
      },
      { context: { pubSub } }
    )

    expect(db.taskRun.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          platform: 'runbook',
          externalReference: 'runbook:rb-log-1',
          primaryAgent: 'platform-operations-agent',
          status: 'RUNNING',
          currentStage: 'EXECUTION',
        }),
      })
    )
    expect(db.taskRun.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'tr-1' },
        data: expect.objectContaining({
          status: 'COMPLETED',
          currentStage: 'DELIVERY',
          summary: '命中 2 条超时异常',
        }),
      })
    )
    expect(db.taskEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          taskRunId: 'tr-1',
          sequence: 2,
          evidence: { path: 'vault://reports/runbooks/rb-log-1.md' },
        }),
      })
    )
    expect(publishTaskRun).toHaveBeenCalledTimes(2)
  })

  it('maps deploy preparation and cancellation statuses accurately', async () => {
    expect(
      mapRunbookStatusToTaskRunStatus({ status: 'AWAITING_CONFIRM' })
    ).toBe('WAITING_CONFIRMATION')
    expect(mapRunbookStatusToTaskRunStatus({ status: 'COMMAND_ONLY' })).toBe(
      'COMPLETED'
    )
    expect(
      mapRunbookStatusToTaskRunStatus({ status: 'FAILED', error: '用户取消' })
    ).toBe('CANCELLED')

    ;(inspectWorkloadSnapshot as jest.Mock).mockResolvedValue({
      currentImage: 'order:1.0.0',
      readyReplicas: 2,
      desiredReplicas: 2,
    })
    ;(db.runbookRun.create as jest.Mock).mockResolvedValue({
      id: 'rb-deploy-1',
      title: '部署 order-service → order:1.0.1',
      presetName: '测试集群',
      namespace: 'trade',
      appName: 'order-service',
      status: 'AWAITING_CONFIRM',
      summary: '待确认',
    })
    ;(db.taskRun.findFirst as jest.Mock).mockResolvedValue(null)
    ;(db.taskRun.create as jest.Mock).mockResolvedValue({ id: 'tr-deploy' })

    await prepareK8sImageDeploy({
      input: {
        presetKey: 'staging-cluster',
        namespace: 'trade',
        appName: 'order-service',
        targetImage: 'order:1.0.1',
      },
    })
    expect(db.taskRun.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'WAITING_CONFIRMATION',
          currentStage: 'PLANNING',
        }),
      })
    )

    ;(db.runbookRun.findUnique as jest.Mock).mockResolvedValue({
      id: 'rb-deploy-1',
      status: 'AWAITING_CONFIRM',
    })
    ;(db.runbookRun.update as jest.Mock).mockResolvedValue({
      id: 'rb-deploy-1',
      title: '部署 order-service → order:1.0.1',
      presetName: '测试集群',
      namespace: 'trade',
      appName: 'order-service',
      status: 'FAILED',
      error: '用户取消',
      summary: '已取消本次镜像更新',
    })
    ;(db.taskRun.findFirst as jest.Mock).mockResolvedValue({
      id: 'tr-deploy',
      events: [{ sequence: 1 }],
    })
    ;(db.taskRun.update as jest.Mock).mockResolvedValue({ id: 'tr-deploy' })

    await cancelK8sImageDeploy({ id: 'rb-deploy-1' })
    expect(db.taskRun.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'CANCELLED' }),
      })
    )
  })

  it('rejects unsupported agent tools and dispatches a read-only truncated analysis task', async () => {
    await expect(
      dispatchRunbookAgentAnalysis({ id: 'rb-1', tool: 'unknown-cli' })
    ).rejects.toThrow('仅支持 codex / deepseek-harness / antigravity 本地工具')

    ;(db.runbookRun.findUnique as jest.Mock).mockResolvedValue({
      id: 'rb-1',
      title: '日志分析 · order-service（近 1h）',
      presetName: '测试集群',
      kubeContext: 'k8s-staging',
      env: 'staging',
      namespace: 'trade',
      workload: 'deployment/order-service',
      container: 'order-service',
      reportPath: 'vault://reports/runbooks/rb-1.md',
    })
    ;(readVaultOrRepoText as jest.Mock).mockReturnValue(
      'ERROR timeout\n'.repeat(500)
    )
    ;(createTask as jest.Mock).mockResolvedValue({
      id: 'task-99',
      title: '[深度分析] 日志分析 · order-service（近 1h）',
    })
    ;(dispatchTask as jest.Mock).mockResolvedValue({ id: 'task-99' })

    const res = await dispatchRunbookAgentAnalysis({
      id: 'rb-1',
      tool: 'deepseek-harness',
      extraPrompt: '重点关注数据库连接池',
    })

    expect(res).toEqual({
      taskId: 'task-99',
      taskTitle: '[深度分析] 日志分析 · order-service（近 1h）',
      tool: 'deepseek-harness',
      agentSlug: 'platform-operations-agent',
    })
    const createInput = (createTask as jest.Mock).mock.calls[0][0].input
    expect(createInput.readOnly).toBe(true)
    expect(createInput.mode).toBe('auto')
    expect(createInput.agentSlug).toBe('platform-operations-agent')
    expect(createInput.brief.length).toBeLessThanOrEqual(4000)
    expect(createInput.brief).toContain('重点关注数据库连接池')
    expect(createInput.brief).toContain('禁止执行任何 kubectl 写操作')
    expect(dispatchTask).toHaveBeenCalledWith({
      id: 'task-99',
      tool: 'deepseek-harness',
      mode: 'auto',
    })
  })
})
