import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import AgentOffice from './AgentOffice'
import { loadScene } from './officeScene'

const mockResize = jest.fn()

jest.mock('./officeScene', () => ({
  ...jest.requireActual('./officeScene'),
  loadScene: jest.fn(),
}))

const agents = [
  {
    id: 'main',
    name: '数字总经理',
    slug: 'main-agent',
    group: '统筹协调',
    icon: '🧭',
    color: '#3b82f6',
  },
]

const runtimeStateFor = () => ({
  label: '空闲',
  tone: 'idle' as const,
  task: null,
})

describe('AgentOffice fullscreen toggle', () => {
  beforeAll(() => {
    if (!global.ResizeObserver) {
      global.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    }
  })

  beforeEach(() => {
    jest.clearAllMocks()
    ;(loadScene as jest.Mock).mockResolvedValue(() => ({
      available: true,
      agents: [],
      reducedMotion: false,
      dragged: false,
      id: 'office',
      zoom: 1,
      azimuth: 0.82,
      polar: 0.96,
      selected: null,
      start: jest.fn(),
      stop: jest.fn(),
      dispose: jest.fn(),
      resize: mockResize,
      setAgents: jest.fn(),
      hit: jest.fn(() => ''),
      setZoom: jest.fn(),
      setSelected: jest.fn(),
      setScene: jest.fn(),
    }))
    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback: FrameRequestCallback) => {
        callback(0)
        return 1
      })
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('toggles fullscreen class, updates button state, and resizes scene', async () => {
    const { container } = render(
      <AgentOffice
        agents={agents}
        runtimeStateFor={runtimeStateFor}
        selectedId={null}
        onSelect={jest.fn()}
        error={false}
        onRetry={jest.fn()}
      />
    )

    await waitFor(() => expect(loadScene).toHaveBeenCalled())
    const stage = container.querySelector('.ao-stage')
    const toggle = screen.getByRole('button', { name: '全屏显示' })
    expect(stage).not.toHaveClass('is-fullscreen')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    mockResize.mockClear()
    fireEvent.click(toggle)

    expect(stage).toHaveClass('is-fullscreen')
    expect(screen.getByRole('button', { name: '退出全屏' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByText('退出全屏 · Esc')).toBeInTheDocument()
    await waitFor(() => expect(mockResize).toHaveBeenCalled())
  })

  it('exits fullscreen via top button or Escape when no agent drawer is open', async () => {
    const { container } = render(
      <AgentOffice
        agents={agents}
        runtimeStateFor={runtimeStateFor}
        selectedId={null}
        onSelect={jest.fn()}
        error={false}
        onRetry={jest.fn()}
      />
    )

    await waitFor(() => expect(loadScene).toHaveBeenCalled())
    const stage = container.querySelector('.ao-stage')

    fireEvent.click(screen.getByRole('button', { name: '全屏显示' }))
    expect(stage).toHaveClass('is-fullscreen')
    fireEvent.click(screen.getByRole('button', { name: /退出全屏 · Esc/ }))
    expect(stage).not.toHaveClass('is-fullscreen')

    fireEvent.click(screen.getByRole('button', { name: '全屏显示' }))
    expect(stage).toHaveClass('is-fullscreen')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(stage).not.toHaveClass('is-fullscreen')
  })

  it('keeps fullscreen active on Escape while an agent detail drawer is open', async () => {
    const { container } = render(
      <AgentOffice
        agents={agents}
        runtimeStateFor={runtimeStateFor}
        selectedId="main"
        onSelect={jest.fn()}
        error={false}
        onRetry={jest.fn()}
      />
    )

    await waitFor(() => expect(loadScene).toHaveBeenCalled())
    const stage = container.querySelector('.ao-stage')

    fireEvent.click(screen.getByRole('button', { name: '全屏显示' }))
    expect(stage).toHaveClass('is-fullscreen')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(stage).toHaveClass('is-fullscreen')
  })
})
