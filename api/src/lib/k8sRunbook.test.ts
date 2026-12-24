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
})
