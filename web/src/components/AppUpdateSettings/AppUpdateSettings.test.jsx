import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import AppUpdateSettings from './AppUpdateSettings'

const originalMatchMedia = window.matchMedia
beforeAll(() => {
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }))
})
afterAll(() => {
  window.matchMedia = originalMatchMedia
})

describe('AppUpdateSettings', () => {
  afterEach(() => {
    delete window.flockDesktop
    jest.clearAllMocks()
  })

  it('shows browser fallback notice when flockDesktop bridge is unavailable', () => {
    render(<AppUpdateSettings />)
    expect(screen.getByText('当前在浏览器模式运行')).toBeInTheDocument()
  })

  it('renders up-to-date state in desktop mode', async () => {
    window.flockDesktop = {
      isDesktop: true,
      checkForUpdate: jest.fn().mockResolvedValue({
        currentVersion: '0.1.19',
        latestVersion: '0.1.19',
        latestAppPath: '/repo/dist-desktop/0.1.19/mac-arm64/Flock.app',
        latestBuiltAt: '2026-12-25T04:00:00.000Z',
        hasUpdate: false,
        canAutoReplace: true,
        currentAppPath: '/Applications/Flock.app',
        targetAppPath: '/Applications/Flock.app',
        releasesDir: '/repo/dist-desktop',
        availableVersions: [
          {
            version: '0.1.19',
            appPath: '/repo/dist-desktop/0.1.19/mac-arm64/Flock.app',
            builtAt: '2026-12-25T04:00:00.000Z',
          },
        ],
      }),
    }

    render(<AppUpdateSettings />)
    await waitFor(() => {
      expect(
        screen.getByText('当前已是最新本地版本（v0.1.19）')
      ).toBeInTheDocument()
    })
  })

  it('opens confirmation modal and triggers installUpdate on confirm', async () => {
    const installUpdate = jest.fn().mockResolvedValue({
      ok: true,
      targetVersion: '0.1.19',
      targetAppPath: '/Applications/Flock.app',
    })
    window.flockDesktop = {
      isDesktop: true,
      checkForUpdate: jest.fn().mockResolvedValue({
        currentVersion: '0.1.18',
        latestVersion: '0.1.19',
        latestAppPath: '/repo/dist-desktop/0.1.19/mac-arm64/Flock.app',
        latestBuiltAt: '2026-12-25T04:00:00.000Z',
        hasUpdate: true,
        canAutoReplace: true,
        currentAppPath: '/Applications/Flock.app',
        targetAppPath: '/Applications/Flock.app',
        releasesDir: '/repo/dist-desktop',
        availableVersions: [
          {
            version: '0.1.19',
            appPath: '/repo/dist-desktop/0.1.19/mac-arm64/Flock.app',
            builtAt: '2026-12-25T04:00:00.000Z',
          },
          {
            version: '0.1.18',
            appPath: '/repo/dist-desktop/0.1.18/mac-arm64/Flock.app',
            builtAt: '2026-12-25T03:00:00.000Z',
          },
        ],
      }),
      installUpdate,
      revealRelease: jest.fn().mockResolvedValue(true),
    }

    render(<AppUpdateSettings />)
    await waitFor(() => {
      expect(screen.getByText('发现新版本 v0.1.19')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: '更新安装并重启' }))
    expect(screen.getByText('确认安装 v0.1.19')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '确认更新并重启' }))
    await waitFor(() => {
      expect(installUpdate).toHaveBeenCalledWith({ version: '0.1.19' })
    })
    expect(screen.getByText(/正在退出并替换安装 v0\.1\.19/)).toBeInTheDocument()
  })

  it('displays error alert when checkForUpdate rejects', async () => {
    window.flockDesktop = {
      isDesktop: true,
      checkForUpdate: jest.fn().mockRejectedValue(new Error('目录不可读')),
    }

    render(<AppUpdateSettings />)
    await waitFor(() => {
      expect(screen.getByText('目录不可读')).toBeInTheDocument()
    })
  })
})
