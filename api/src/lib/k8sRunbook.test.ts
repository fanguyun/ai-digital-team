import {
  analyzeK8sLogs,
  assertSafeImage,
  assertSafeWorkload,
  buildK8sHealthReport,
  buildSetImageArgs,
  executeK8sImageUpdate,
  validateOpsPresetInput,
  type KubectlRunner,
} from './k8sRunbook'

describe('k8sRunbook validation and security guardrails', () => {
  it('allows only safe kubectl set image arguments and blocks injection', () => {
    expect(
      buildSetImageArgs({
        kubeContext: 'k8s-staging',
        namespace: 'trade',
        workload: 'deployment/order-service',
        container: 'order-service',
        image: 'registry.example.com/trade/order:1.2.3',
      })
    ).toEqual([
      '--context',
      'k8s-staging',
      '-n',
      'trade',
      'set',
      'image',
      'deployment/order-service',
      'order-service=registry.example.com/trade/order:1.2.3',
    ])

    expect(() => assertSafeWorkload('secret/db-pass')).toThrow()
    expect(() => assertSafeImage('nginx:1.27; rm -rf /')).toThrow()
    expect(() => assertSafeImage('--dry-run=none')).toThrow()
    expect(() =>
      validateOpsPresetInput({
        key: 'bad key',
        name: '测试',
        kubeContext: 'k8s-dev',
        env: 'dev',
        namespaces: [],
      })
    ).toThrow()
  })

  it('blocks automatic changes on prod and returns command-only checklist', async () => {
    const runner: KubectlRunner = jest.fn()
    const result = await executeK8sImageUpdate(
      {
        presetName: '生产集群',
        kubeContext: 'k8s-prod',
        env: 'prod',
        namespace: 'trade',
        appName: 'order-service',
        workload: 'deployment/order-service',
        container: 'order-service',
        previousImage: 'registry.example.com/trade/order:1.2.2',
        targetImage: 'registry.example.com/trade/order:1.2.3',
      },
      runner
    )

    expect(runner).not.toHaveBeenCalled()
    expect(result.status).toBe('COMMAND_ONLY')
    expect(result.markdown).toContain(
      'kubectl --context k8s-prod -n trade set image'
    )
    expect(result.markdown).toContain('registry.example.com/trade/order:1.2.2')
  })

  it('executes set image, rollout status, and snapshot verification on staging', async () => {
    const calls: string[][] = []
    const runner: KubectlRunner = jest.fn(async (args) => {
      calls.push(args)
      if (args.includes('deployment/order-service') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            spec: {
              replicas: 2,
              selector: { matchLabels: { app: 'order-service' } },
              template: {
                spec: {
                  containers: [
                    {
                      name: 'order-service',
                      image: 'registry.example.com/trade/order:1.2.3',
                    },
                  ],
                },
              },
            },
            status: {
              readyReplicas: 2,
              updatedReplicas: 2,
              availableReplicas: 2,
            },
          }),
          stderr: '',
        }
      }
      if (args.includes('pods')) {
        return {
          stdout: JSON.stringify({
            items: [
              {
                metadata: { name: 'order-service-abc' },
                status: {
                  phase: 'Running',
                  containerStatuses: [
                    {
                      name: 'order-service',
                      ready: true,
                      restartCount: 0,
                      image: 'registry.example.com/trade/order:1.2.3',
                    },
                  ],
                },
              },
            ],
          }),
          stderr: '',
        }
      }
      return { stdout: '{}', stderr: '' }
    })

    const result = await executeK8sImageUpdate(
      {
        presetName: '测试集群',
        kubeContext: 'k8s-staging',
        env: 'staging',
        namespace: 'trade',
        appName: 'order-service',
        workload: 'deployment/order-service',
        container: 'order-service',
        previousImage: 'registry.example.com/trade/order:1.2.2',
        targetImage: 'registry.example.com/trade/order:1.2.3',
      },
      runner
    )

    expect(result.status).toBe('COMPLETED')
    expect(calls[0]).toEqual([
      '--context',
      'k8s-staging',
      '-n',
      'trade',
      'set',
      'image',
      'deployment/order-service',
      'order-service=registry.example.com/trade/order:1.2.3',
    ])
    expect(calls[1]).toContain('rollout')
    expect(result.markdown).toContain('deployment/order-service')
  })

  it('produces clustered read-only log analysis and health reports', async () => {
    const runner: KubectlRunner = jest.fn(async (args) => {
      if (args.includes('deployment/api') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            spec: {
              replicas: 2,
              selector: { matchLabels: { app: 'api' } },
              template: {
                spec: { containers: [{ name: 'api', image: 'api:1.0.0' }] },
              },
            },
            status: { readyReplicas: 1, availableReplicas: 1 },
          }),
          stderr: '',
        }
      }
      if (args.includes('pods') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            items: [
              {
                metadata: { name: 'api-0' },
                status: {
                  phase: 'Running',
                  containerStatuses: [
                    {
                      name: 'api',
                      ready: false,
                      restartCount: 4,
                      image: 'api:1.0.0',
                      state: { waiting: { reason: 'CrashLoopBackOff' } },
                    },
                  ],
                },
              },
            ],
          }),
          stderr: '',
        }
      }
      if (args.includes('logs')) {
        return {
          stdout:
            '2026-12-24T01:00:00Z ERROR database timeout\n2026-12-24T01:00:02Z FATAL panic: nil pointer',
          stderr: '',
        }
      }
      if (args.includes('top')) {
        return { stdout: 'api-0 120m 256Mi\n', stderr: '' }
      }
      return { stdout: '{}', stderr: '' }
    })

    const logReport = await analyzeK8sLogs(
      {
        presetName: '测试集群',
        kubeContext: 'k8s-staging',
        env: 'staging',
        namespace: 'core',
        appName: 'api',
        workload: 'deployment/api',
        container: 'api',
        since: '1h',
      },
      runner
    )
    expect(logReport.markdown).toContain('Panic / 致命异常')
    expect(logReport.markdown).toContain('超时 / 连接异常')

    const health = await buildK8sHealthReport(
      {
        presetName: '测试集群',
        kubeContext: 'k8s-staging',
        env: 'staging',
        namespace: 'core',
        appName: 'api',
        workload: 'deployment/api',
        container: 'api',
      },
      runner
    )
    expect(health.summary).toContain('🔴 严重异常')
    expect(health.markdown).toContain('api-0 120m 256Mi')
  })

  it('supports extended since windows, clamped tailLines, and --previous flag', async () => {
    const logCalls: string[][] = []
    const runner: KubectlRunner = jest.fn(async (args) => {
      if (args.includes('deployment/api') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            spec: {
              replicas: 1,
              selector: { matchLabels: { app: 'api' } },
              template: {
                spec: { containers: [{ name: 'api', image: 'api:1.0.0' }] },
              },
            },
            status: { readyReplicas: 1, availableReplicas: 1 },
          }),
          stderr: '',
        }
      }
      if (args.includes('pods') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            items: [
              {
                metadata: { name: 'api-0' },
                status: {
                  phase: 'Running',
                  containerStatuses: [
                    { name: 'api', ready: true, restartCount: 1 },
                  ],
                },
              },
            ],
          }),
          stderr: '',
        }
      }
      if (args.includes('logs')) {
        logCalls.push(args)
        return { stdout: 'previous crash log\n', stderr: '' }
      }
      return { stdout: '{}', stderr: '' }
    })

    const report = await analyzeK8sLogs(
      {
        presetName: '测试集群',
        kubeContext: 'k8s-staging',
        env: 'staging',
        namespace: 'core',
        appName: 'api',
        workload: 'deployment/api',
        container: 'api',
        since: '168h',
        tailLines: 2000,
        previous: true,
      },
      runner
    )

    expect(logCalls[0]).toContain('--since=168h')
    expect(logCalls[0]).toContain('--tail=1000')
    expect(logCalls[0]).toContain('--previous')
    expect(report.markdown).toContain('`--previous`')
  })

  it('includes pod uptime, live cpu/memory, last exit reason, and normal+warning events in health report', async () => {
    const startedAt = new Date(
      Date.now() - (50 * 60 + 15) * 60_000
    ).toISOString()
    const runner: KubectlRunner = jest.fn(async (args) => {
      if (args.includes('deployment/api') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            metadata: { creationTimestamp: '2026-12-20T01:00:00Z' },
            spec: {
              replicas: 1,
              selector: { matchLabels: { app: 'api' } },
              template: {
                spec: { containers: [{ name: 'api', image: 'api:2.0.0' }] },
              },
            },
            status: {
              readyReplicas: 1,
              availableReplicas: 1,
              conditions: [
                {
                  type: 'Progressing',
                  lastUpdateTime: '2026-12-23T08:00:00Z',
                },
              ],
            },
          }),
          stderr: '',
        }
      }
      if (args.includes('pods') && args.includes('-o')) {
        return {
          stdout: JSON.stringify({
            items: [
              {
                metadata: {
                  name: 'api-0',
                  creationTimestamp: '2026-12-23T08:00:00Z',
                },
                status: {
                  phase: 'Running',
                  startTime: startedAt,
                  containerStatuses: [
                    {
                      name: 'api',
                      ready: true,
                      restartCount: 1,
                      state: { running: { startedAt } },
                      lastState: { terminated: { reason: 'Error' } },
                    },
                  ],
                },
              },
            ],
          }),
          stderr: '',
        }
      }
      if (args.includes('events')) {
        return {
          stdout: JSON.stringify({
            items: [
              {
                type: 'Normal',
                reason: 'Pulled',
                message: 'Successfully pulled image api:2.0.0',
                count: 1,
                lastTimestamp: '2026-12-23T08:00:05Z',
                involvedObject: { kind: 'Pod', name: 'api-0' },
              },
              {
                type: 'Warning',
                reason: 'Unhealthy',
                message: 'Readiness probe timed out',
                count: 2,
                lastTimestamp: '2026-12-23T09:00:00Z',
                involvedObject: { kind: 'Pod', name: 'api-0' },
              },
            ],
          }),
          stderr: '',
        }
      }
      if (args.includes('top')) {
        return { stdout: 'api-0 85m 192Mi\n', stderr: '' }
      }
      return { stdout: '{}', stderr: '' }
    })

    const health = await buildK8sHealthReport(
      {
        presetName: '测试集群',
        kubeContext: 'k8s-staging',
        env: 'staging',
        namespace: 'core',
        appName: 'api',
        workload: 'deployment/api',
        container: 'api',
      },
      runner
    )

    expect(health.summary).toContain('Warning 1')
    expect(health.markdown).toContain('2026-12-23 08:00:00Z')
    expect(health.markdown).toContain('2天 2小时')
    expect(health.markdown).toContain('85m / 192Mi')
    expect(health.markdown).toContain('上次退出:Error')
    expect(health.markdown).toContain('## Pod 近期完整事件（最近 20 条）')
    expect(health.markdown).toContain('`Normal` **Pulled**')
    expect(health.markdown).toContain('`Warning` **Unhealthy**')
  })
})
