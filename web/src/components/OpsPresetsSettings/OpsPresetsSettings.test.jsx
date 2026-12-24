import { fireEvent, render, screen, waitFor } from '@cedarjs/testing/web'
import { useMutation, useQuery } from '@cedarjs/web'

import OpsPresetsSettings from './OpsPresetsSettings'

jest.mock('@cedarjs/web', () => ({
  ...jest.requireActual('@cedarjs/web'),
  useQuery: jest.fn(),
  useMutation: jest.fn(),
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

describe('OpsPresetsSettings', () => {
  it('lists existing presets, probes local contexts, and saves a preset', async () => {
    const savePreset = jest.fn().mockResolvedValue({ data: {} })
    const refetch = jest.fn().mockResolvedValue({ data: {} })
    const runProbe = jest.fn().mockResolvedValue({
      data: {
        probeKubeContexts: {
          available: true,
          contexts: ['k8s-staging', 'k8s-prod'],
          error: null,
        },
      },
    })

    useQuery.mockImplementation((query) => {
      const op = query.definitions[0].name.value
      if (op === 'ProbeKubeContexts') {
        return { data: null, loading: false, refetch: runProbe }
      }
      return {
        data: {
          opsPresets: [
            {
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
            },
          ],
        },
        loading: false,
        refetch,
      }
    })
    useMutation.mockImplementation((query) => {
      const op = query.definitions[0].name.value
      if (op === 'SaveOpsPreset') return [savePreset, { loading: false }]
      return [jest.fn().mockResolvedValue({ data: {} }), { loading: false }]
    })

    render(<OpsPresetsSettings />)
    expect(screen.getByText('测试集群')).toBeInTheDocument()
    expect(screen.getByText('k8s-staging')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '探测本机 Context' }))
    expect(await screen.findByText(/已探测到 2 个/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /编\s*辑/ }))
    fireEvent.click(screen.getByRole('button', { name: '保存预设' }))

    await waitFor(() => {
      expect(savePreset).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            key: 'staging-cluster',
            name: '测试集群',
            kubeContext: 'k8s-staging',
            env: 'staging',
          }),
        },
      })
    })
  })
})
