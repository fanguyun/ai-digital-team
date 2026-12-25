import { useCallback, useEffect, useState } from 'react'

import { Alert, Button, Flex, Modal, Tag } from 'antd'
import {
  CheckCircle2,
  Download,
  FolderOpen,
  FolderSearch,
  RefreshCw,
} from 'lucide-react'

const formatBuiltAt = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const getDesktopBridge = () =>
  typeof window !== 'undefined' ? window.flockDesktop || null : null

const AppUpdateSettings = () => {
  const bridge = getDesktopBridge()
  const [status, setStatus] = useState(null)
  const [checking, setChecking] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [installNotice, setInstallNotice] = useState('')
  const [error, setError] = useState('')
  const [confirmTarget, setConfirmTarget] = useState(null)

  const checkUpdate = useCallback(async () => {
    const api = getDesktopBridge()
    if (!api?.checkForUpdate) return
    setChecking(true)
    setError('')
    try {
      const next = await api.checkForUpdate()
      setStatus(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : '检查更新失败')
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    if (bridge?.checkForUpdate) {
      void checkUpdate()
    }
  }, [bridge, checkUpdate])

  const handleChooseDir = async () => {
    if (!bridge?.chooseReleasesDir) return
    setChecking(true)
    setError('')
    try {
      const next = await bridge.chooseReleasesDir()
      setStatus(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : '切换构建目录失败')
    } finally {
      setChecking(false)
    }
  }

  const handleReveal = async (appPath) => {
    if (!bridge?.revealRelease || !appPath) return
    setError('')
    try {
      await bridge.revealRelease(appPath)
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法在访达中显示该版本')
    }
  }

  const handleConfirmInstall = async () => {
    if (!bridge?.installUpdate || !confirmTarget) return
    setInstalling(true)
    setError('')
    try {
      const res = await bridge.installUpdate({
        version: confirmTarget.version,
      })
      setConfirmTarget(null)
      setInstallNotice(
        `正在退出并替换安装 v${res?.targetVersion || confirmTarget.version}，完成后将自动重新启动…`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : '启动更新安装失败')
    } finally {
      setInstalling(false)
    }
  }

  if (!bridge) {
    return (
      <div className="app-update-settings">
        <div className="app-update-card">
          <div className="app-update-head">
            <div>
              <h2>版本与更新</h2>
              <p>检查本地打包的桌面应用新版本，一键替换安装并重启。</p>
            </div>
          </div>
          <Alert
            type="info"
            showIcon
            title="当前在浏览器模式运行"
            description="本地 .app 版本检测与一键替换安装仅在 Flock 桌面应用中可用。请打开 Flock.app 后前往「设置与健康 → 版本与更新」使用。"
          />
        </div>
      </div>
    )
  }

  const available = status?.availableVersions || []
  const latestItem = available[0] || null

  return (
    <div className="app-update-settings">
      {error && (
        <Alert
          type="error"
          showIcon
          closable
          title={error}
          onClose={() => setError('')}
        />
      )}
      {installNotice && <Alert type="info" showIcon title={installNotice} />}

      <div className="app-update-card">
        <div className="app-update-head">
          <div>
            <Flex align="center" gap={8} wrap="wrap">
              <h2>版本与更新</h2>
              {status?.currentVersion && (
                <Tag style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                  当前 v{status.currentVersion}
                </Tag>
              )}
            </Flex>
            <p>
              扫描本机打包目录中的新版本（由 yarn desktop:package
              生成），支持安全替换安装与自动重启。
            </p>
          </div>
          <Button
            icon={<RefreshCw size={14} aria-hidden="true" />}
            loading={checking}
            disabled={installing}
            onClick={() => void checkUpdate()}
          >
            检查更新
          </Button>
        </div>

        <div className="app-update-meta">
          <div className="app-update-meta-row">
            <span className="app-update-meta-label">当前应用位置</span>
            <code className="app-update-path">
              {status?.currentAppPath || '开发模式（未从 .app 包启动）'}
            </code>
          </div>
          <div className="app-update-meta-row">
            <span className="app-update-meta-label">替换安装目标</span>
            <code className="app-update-path">
              {status?.targetAppPath || '—'}
            </code>
          </div>
          <div className="app-update-meta-row">
            <span className="app-update-meta-label">构建产物目录</span>
            <Flex align="center" gap={8} wrap="wrap" style={{ minWidth: 0 }}>
              <code className="app-update-path">
                {status?.releasesDir || '未配置'}
              </code>
              <Button
                size="small"
                icon={<FolderSearch size={13} aria-hidden="true" />}
                onClick={() => void handleChooseDir()}
              >
                切换目录
              </Button>
            </Flex>
          </div>
        </div>

        {status && status.hasUpdate && latestItem && (
          <div className="app-update-banner is-available">
            <div className="app-update-banner-copy">
              <strong>发现新版本 v{latestItem.version}</strong>
              <span>
                v{status.currentVersion} → v{latestItem.version} · 构建于{' '}
                {formatBuiltAt(latestItem.builtAt)}
              </span>
              {!status.canAutoReplace && status.reason && (
                <span className="app-update-hint">{status.reason}</span>
              )}
            </div>
            <Flex gap={8} wrap="wrap">
              <Button
                icon={<FolderOpen size={14} aria-hidden="true" />}
                onClick={() => void handleReveal(latestItem.appPath)}
              >
                在访达中显示
              </Button>
              <Button
                type="primary"
                icon={<Download size={14} aria-hidden="true" />}
                disabled={!status.canAutoReplace || installing}
                onClick={() => setConfirmTarget(latestItem)}
              >
                更新安装并重启
              </Button>
            </Flex>
          </div>
        )}

        {status && !status.hasUpdate && status.latestVersion && (
          <div className="app-update-banner is-latest">
            <Flex align="center" gap={8}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>当前已是最新本地版本（v{status.currentVersion}）</span>
            </Flex>
          </div>
        )}

        {status && !status.latestVersion && (
          <div className="app-update-banner">
            <span>
              未在构建目录中检测到有效的 .app 版本，可运行{' '}
              <code>yarn desktop:package</code> 打包新版本后重新检查。
            </span>
          </div>
        )}
      </div>

      <div className="app-update-card">
        <div className="app-update-head">
          <div>
            <h3>近期本地构建版本</h3>
            <p>最多显示最近 10 个有效版本。</p>
          </div>
        </div>
        {available.length === 0 ? (
          <p className="app-update-empty">暂无已打包版本。</p>
        ) : (
          <div className="app-update-version-list">
            {available.map((item, index) => {
              const isCurrent = item.version === status?.currentVersion
              return (
                <div key={item.version} className="app-update-version-row">
                  <Flex
                    align="center"
                    gap={8}
                    wrap="wrap"
                    style={{ minWidth: 0 }}
                  >
                    <strong className="app-update-ver">v{item.version}</strong>
                    {isCurrent && <Tag style={{ margin: 0 }}>当前版本</Tag>}
                    {index === 0 && (
                      <Tag color="blue" style={{ margin: 0 }}>
                        最新
                      </Tag>
                    )}
                    <span className="app-update-time">
                      {formatBuiltAt(item.builtAt)}
                    </span>
                  </Flex>
                  <Flex gap={6}>
                    <Button
                      size="small"
                      type="text"
                      icon={<FolderOpen size={13} aria-hidden="true" />}
                      onClick={() => void handleReveal(item.appPath)}
                    >
                      访达中显示
                    </Button>
                    {!isCurrent && status?.canAutoReplace && (
                      <Button
                        size="small"
                        disabled={installing}
                        onClick={() => setConfirmTarget(item)}
                      >
                        安装此版本
                      </Button>
                    )}
                  </Flex>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(confirmTarget)}
        title={`确认安装 v${confirmTarget?.version || ''}`}
        okText="确认更新并重启"
        cancelText="取消"
        confirmLoading={installing}
        onOk={() => void handleConfirmInstall()}
        onCancel={() => setConfirmTarget(null)}
        width={560}
        destroyOnHidden
      >
        {confirmTarget && status && (
          <div className="app-update-confirm">
            <Alert
              type="warning"
              showIcon
              title="应用将自动退出、替换旧版本并重新启动"
              description="本地 SQLite 数据库、日志与用户配置位于 Application Support 目录，升级过程不会影响任何业务数据。"
              style={{ marginBottom: 12 }}
            />
            <div className="app-update-meta">
              <div className="app-update-meta-row">
                <span className="app-update-meta-label">版本变更</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  v{status.currentVersion} → v{confirmTarget.version}
                </strong>
              </div>
              <div className="app-update-meta-row">
                <span className="app-update-meta-label">新包路径</span>
                <code className="app-update-path">{confirmTarget.appPath}</code>
              </div>
              <div className="app-update-meta-row">
                <span className="app-update-meta-label">将被替换</span>
                <code className="app-update-path">{status.targetAppPath}</code>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default AppUpdateSettings
