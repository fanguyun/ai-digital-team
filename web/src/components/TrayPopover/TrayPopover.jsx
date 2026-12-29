import { useEffect, useRef, useState } from 'react'

import {
  Activity,
  AppWindow,
  Archive,
  FolderOpen,
  Power,
  RefreshCw,
  Settings,
  Sparkles,
  Stethoscope,
} from 'lucide-react'

const STATE_LABELS = {
  starting: '正在启动本地服务…',
  recovering: '正在恢复本地服务…',
  stopped: '本地服务已停止',
  ready: '服务运行正常',
}

const SHORTCUT_LABELS = {
  'Option+Space': '⌥Space',
  'CommandOrControl+Shift+Space': '⌘⇧Space',
  'Control+Space': '⌃Space',
  disabled: '',
}

const STATUS_PREFIX = {
  AWAITING_APPROVAL: '待批准',
  AWAITING_REVIEW: '待验收',
  WAITING_CONFIRMATION: '待确认',
  ENVIRONMENT_BLOCKED: '阻塞',
  FAILED: '失败',
  AUTOMATION_FAILED: '定时失败',
  AUTOMATION_MISSED: '定时漏跑',
}

const DEFAULT_TRAY_STATE = {
  state: 'ready',
  tasks: null,
  pendingTasks: [],
  missing: 0,
  shortcut: 'Option+Space',
  productName: 'Flock',
}

const runAction = (action, payload) => {
  window.flockLauncher?.runTrayAction?.(action, payload)
}

const TrayPopover = () => {
  const [trayState, setTrayState] = useState(DEFAULT_TRAY_STATE)
  const rootRef = useRef(null)

  useEffect(() => {
    document.documentElement.classList.add('is-tray-surface')
    return () => {
      document.documentElement.classList.remove('is-tray-surface')
    }
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return undefined
    const reportHeight = () => {
      const measured = Math.ceil(
        Math.max(el.getBoundingClientRect().height || 0, el.scrollHeight || 0)
      )
      if (measured > 0) {
        window.flockLauncher?.resizeTray?.(measured)
      }
    }
    reportHeight()
    if (typeof ResizeObserver !== 'function') return undefined
    const observer = new ResizeObserver(reportHeight)
    observer.observe(el)
    return () => observer.disconnect()
  }, [trayState])

  useEffect(() => {
    let active = true
    window.flockLauncher
      ?.getTrayState?.()
      .then((initial) => {
        if (active && initial)
          setTrayState({ ...DEFAULT_TRAY_STATE, ...initial })
      })
      .catch(() => {})
    const unsubscribe = window.flockLauncher?.onTrayState?.((next) => {
      if (next) setTrayState({ ...DEFAULT_TRAY_STATE, ...next })
    })
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        runAction('hide')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      active = false
      unsubscribe?.()
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const busy =
    trayState.state === 'starting' || trayState.state === 'recovering'
  const statusLabel =
    trayState.state === 'ready' && !trayState.tasks
      ? '任务状态暂时不可用'
      : STATE_LABELS[trayState.state] || '服务状态未知'
  const shortcutLabel = SHORTCUT_LABELS[trayState.shortcut] || ''
  const pendingTasks = Array.isArray(trayState.pendingTasks)
    ? trayState.pendingTasks
    : []
  const productName = trayState.productName || 'Flock'

  return (
    <main
      ref={rootRef}
      className="tray-popover"
      aria-label={`${productName} 菜单栏面板`}
    >
      <header className="tray-popover-head">
        <div className="tray-popover-status">
          <span
            className={`tray-popover-dot is-${trayState.state}`}
            aria-hidden="true"
          />
          <strong>{statusLabel}</strong>
        </div>
        <div className="tray-popover-stats">
          <div>
            <span>运行中</span>
            <b>{trayState.tasks?.running ?? '—'}</b>
          </div>
          <div>
            <span>排队中</span>
            <b>{trayState.tasks?.queued ?? '—'}</b>
          </div>
          <div>
            <span>等待确认</span>
            <b>{trayState.tasks?.waiting ?? '—'}</b>
          </div>
        </div>
      </header>

      {pendingTasks.length > 0 && (
        <section className="tray-popover-section" aria-label="待处理任务">
          <div className="tray-popover-caption">
            待处理任务（{pendingTasks.length}）
          </div>
          {pendingTasks.slice(0, 3).map((task) => (
            <button
              key={task.id}
              type="button"
              className="tray-popover-task"
              title={task.title || '未命名任务'}
              onClick={() => runAction('open-task', task)}
            >
              <span className="tray-popover-tag">
                {STATUS_PREFIX[task.status] || '待处理'}
              </span>
              <strong>{task.title || '未命名任务'}</strong>
            </button>
          ))}
          {pendingTasks.length > 3 && (
            <button
              type="button"
              className="tray-popover-item"
              onClick={() => runAction('open-actions')}
            >
              <Activity size={14} aria-hidden="true" />
              <span>查看全部待处理…</span>
            </button>
          )}
        </section>
      )}

      <section className="tray-popover-section">
        <button
          type="button"
          className="tray-popover-item is-primary"
          disabled={busy}
          onClick={() => runAction('open-launcher')}
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>快速命令条</span>
          {shortcutLabel && <kbd>{shortcutLabel}</kbd>}
        </button>
        <button
          type="button"
          className="tray-popover-item"
          onClick={() => runAction('open-main')}
        >
          <AppWindow size={14} aria-hidden="true" />
          <span>打开 {productName}</span>
        </button>
        <button
          type="button"
          className="tray-popover-item"
          onClick={() => runAction('check')}
        >
          <Stethoscope size={14} aria-hidden="true" />
          <span>
            {trayState.missing
              ? `环境检测…（${trayState.missing} 个 CLI 未找到）`
              : '环境检测…'}
          </span>
        </button>
        <button
          type="button"
          className="tray-popover-item"
          disabled={busy}
          onClick={() => runAction('settings')}
        >
          <Settings size={14} aria-hidden="true" />
          <span>应用设置…</span>
        </button>
      </section>

      <section className="tray-popover-section">
        <button
          type="button"
          className="tray-popover-item"
          onClick={() => runAction('backup')}
        >
          <Archive size={14} aria-hidden="true" />
          <span>立即备份</span>
        </button>
        <button
          type="button"
          className="tray-popover-item"
          onClick={() => runAction('configure-backup')}
        >
          <FolderOpen size={14} aria-hidden="true" />
          <span>选择每日备份目录…</span>
        </button>
        <button
          type="button"
          className="tray-popover-item"
          onClick={() => runAction('logs')}
        >
          <FolderOpen size={14} aria-hidden="true" />
          <span>打开日志目录</span>
        </button>
        <button
          type="button"
          className="tray-popover-item"
          onClick={() => runAction('open-artifacts')}
        >
          <FolderOpen size={14} aria-hidden="true" />
          <span>打开产物目录</span>
        </button>
        <button
          type="button"
          className="tray-popover-item"
          disabled={busy}
          onClick={() => runAction('restart')}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>重启本地服务</span>
        </button>
      </section>

      <footer className="tray-popover-section tray-popover-footer">
        <button
          type="button"
          className="tray-popover-item is-danger"
          onClick={() => runAction('quit')}
        >
          <Power size={14} aria-hidden="true" />
          <span>退出</span>
        </button>
      </footer>
    </main>
  )
}

export default TrayPopover
