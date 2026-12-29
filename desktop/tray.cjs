'use strict'

const { productName } = require('./package.json')
const { formatShortcutLabel } = require('./shortcut.cjs')

const STATUS_PREFIX = {
  AWAITING_APPROVAL: '待批准',
  AWAITING_REVIEW: '待验收',
  WAITING_CONFIRMATION: '待确认',
  ENVIRONMENT_BLOCKED: '阻塞',
  FAILED: '失败',
  AUTOMATION_FAILED: '定时失败',
  AUTOMATION_MISSED: '定时漏跑',
}

const sectionForTaskStatus = (status) => {
  if (status === 'AWAITING_APPROVAL') return 'plan'
  if (status === 'AWAITING_REVIEW') return 'review'
  return 'runs'
}

const formatPendingTaskLabel = (task) => {
  const prefix = STATUS_PREFIX[task?.status] || '待处理'
  const rawTitle = String(task?.title || '未命名任务').trim()
  const title = rawTitle.length > 28 ? rawTitle.slice(0, 27) + '…' : rawTitle
  return `[${prefix}] ${title}`
}

const createTray = ({
  iconPath,
  onOpen,
  onTogglePopover,
  onOpenLauncher,
  onOpenTask,
  onOpenActions,
  onQuit,
  onCheck,
  onLogs,
  onArtifacts,
  onSettings,
  onRestart,
  backups,
  electronDeps,
}) => {
  const { Menu, Tray, nativeImage } = electronDeps || require('electron')
  const icon = iconPath
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty()
  const tray = new Tray(icon)
  if (icon.isEmpty()) tray.setTitle(productName)
  tray.setToolTip(productName)
  let latestMenu = null
  const usePopover = Boolean(onTogglePopover && typeof tray.on === 'function')
  if (usePopover) {
    tray.on('click', (_event, bounds) => {
      const anchor =
        bounds ||
        (typeof tray.getBounds === 'function' ? tray.getBounds() : null)
      onTogglePopover(anchor)
    })
    tray.on('right-click', () => {
      if (latestMenu && typeof tray.popUpContextMenu === 'function') {
        tray.popUpContextMenu(latestMenu)
      }
    })
  }
  const update = ({ state, tasks, pendingTasks = [], missing, shortcut }) => {
    const labels = {
      starting: '正在启动本地服务…',
      recovering: '正在恢复本地服务…',
      stopped: '本地服务已停止',
      ready: tasks ? '服务运行正常' : '任务状态暂时不可用',
    }
    const busy = state === 'starting' || state === 'recovering'
    const pendingList = Array.isArray(pendingTasks) ? pendingTasks : []
    const pendingCount =
      pendingList.length > 0 ? pendingList.length : (tasks?.waiting ?? 0)

    if (typeof tray.setTitle === 'function') {
      if (icon.isEmpty()) {
        tray.setTitle(
          pendingCount > 0 ? `${productName} ${pendingCount}` : productName
        )
      } else {
        tray.setTitle(pendingCount > 0 ? ` ${pendingCount}` : '')
      }
    }

    const template = [
      { label: labels[state], enabled: false },
      {
        label:
          '运行中  ' +
          (tasks?.running ?? '—') +
          '    排队中  ' +
          (tasks?.queued ?? '—'),
        enabled: false,
      },
      { label: '等待确认  ' + (tasks?.waiting ?? '—'), enabled: false },
    ]

    if (pendingList.length > 0) {
      template.push(
        { type: 'separator' },
        { label: `待处理任务（${pendingList.length}）`, enabled: false },
        ...pendingList.slice(0, 3).map((task) => ({
          label: formatPendingTaskLabel(task),
          click: () => onOpenTask?.(task),
        }))
      )
      if (pendingList.length > 3 && onOpenActions) {
        template.push({
          label: '查看全部待处理…',
          click: onOpenActions,
        })
      }
    }

    template.push({ type: 'separator' })
    if (onOpenLauncher) {
      const shortcutText =
        shortcut && shortcut !== 'disabled'
          ? `（${formatShortcutLabel(shortcut)}）`
          : ''
      template.push({
        label: `快速命令条${shortcutText}`,
        enabled: !busy,
        click: onOpenLauncher,
      })
    }
    template.push(
      { label: '打开 ' + productName, click: onOpen },
      {
        label: missing
          ? '环境检测…（' + missing + ' 个 CLI 未找到）'
          : '环境检测…',
        click: onCheck,
      },
      { label: '应用设置…', enabled: !busy, click: onSettings },
      { type: 'separator' },
      { label: '立即备份', click: () => void backups.manual() },
      { label: '选择每日备份目录…', click: backups.configure },
      { label: '打开日志目录', click: onLogs },
      ...(onArtifacts ? [{ label: '打开产物目录', click: onArtifacts }] : []),
      { label: '重启本地服务', enabled: !busy, click: onRestart },
      { type: 'separator' },
      { label: '退出', click: onQuit }
    )

    latestMenu = Menu.buildFromTemplate(template)
    if (!usePopover) {
      tray.setContextMenu(latestMenu)
    }
  }
  return { update, destroy: () => tray.destroy() }
}

module.exports = {
  createTray,
  formatPendingTaskLabel,
  sectionForTaskStatus,
}
