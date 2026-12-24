'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')

const {
  createTray,
  formatPendingTaskLabel,
  sectionForTaskStatus,
} = require('./tray.cjs')

const makeElectronMock = () => {
  let lastTitle = ''
  let lastTemplate = []
  return {
    getState: () => ({ lastTitle, lastTemplate }),
    deps: {
      nativeImage: {
        createFromPath: () => ({ isEmpty: () => false }),
        createEmpty: () => ({ isEmpty: () => true }),
      },
      Menu: {
        buildFromTemplate: (template) => {
          lastTemplate = template
          return template
        },
      },
      Tray: class MockTray {
        setTitle(title) {
          lastTitle = title
        }
        setToolTip() {}
        setContextMenu() {}
        destroy() {}
      },
    },
  }
}

test('maps task statuses to drawer sections and concise tray labels', () => {
  assert.equal(sectionForTaskStatus('AWAITING_APPROVAL'), 'plan')
  assert.equal(sectionForTaskStatus('AWAITING_REVIEW'), 'review')
  assert.equal(sectionForTaskStatus('WAITING_CONFIRMATION'), 'runs')
  assert.equal(
    formatPendingTaskLabel({
      status: 'AWAITING_REVIEW',
      title: '修复登录超时',
    }),
    '[待验收] 修复登录超时'
  )
})

test('shows pending count badge, top 3 pending tasks, and launcher shortcut item', () => {
  const mock = makeElectronMock()
  let openedTask = null
  let openedAll = false
  let openedLauncher = false
  let openedArtifacts = false

  const tray = createTray({
    iconPath: '/tmp/icon.png',
    electronDeps: mock.deps,
    backups: { manual: () => {}, configure: () => {} },
    onOpen: () => {},
    onOpenLauncher: () => {
      openedLauncher = true
    },
    onOpenTask: (task) => {
      openedTask = task
    },
    onOpenActions: () => {
      openedAll = true
    },
    onCheck: () => {},
    onSettings: () => {},
    onLogs: () => {},
    onArtifacts: () => {
      openedArtifacts = true
    },
    onRestart: () => {},
    onQuit: () => {},
  })

  tray.update({
    state: 'ready',
    tasks: { running: 1, queued: 0, waiting: 0 },
    pendingTasks: [],
    missing: 0,
    shortcut: 'Option+Space',
  })
  assert.equal(mock.getState().lastTitle, '')

  const pendingTasks = [
    { id: 't1', title: '任务一', status: 'AWAITING_APPROVAL' },
    { id: 't2', title: '任务二', status: 'AWAITING_REVIEW' },
    { id: 't3', title: '任务三', status: 'WAITING_CONFIRMATION' },
    { id: 't4', title: '任务四', status: 'ENVIRONMENT_BLOCKED' },
  ]
  tray.update({
    state: 'ready',
    tasks: { running: 1, queued: 2, waiting: 1 },
    pendingTasks,
    missing: 0,
    shortcut: 'Option+Space',
  })

  const { lastTitle, lastTemplate } = mock.getState()
  assert.equal(lastTitle, ' 4')
  const firstTaskItem = lastTemplate.find((item) =>
    String(item.label).includes('任务一')
  )
  assert.ok(firstTaskItem)
  assert.equal(
    lastTemplate.some((item) => String(item.label).includes('任务四')),
    false
  )
  const viewAllItem = lastTemplate.find((item) =>
    String(item.label).includes('查看全部待处理')
  )
  assert.ok(viewAllItem)
  const launcherItem = lastTemplate.find((item) =>
    String(item.label).includes('快速命令条（⌥Space）')
  )
  assert.ok(launcherItem)
  const artifactsItem = lastTemplate.find((item) =>
    String(item.label).includes('打开产物目录')
  )
  assert.ok(artifactsItem)

  firstTaskItem.click()
  assert.equal(openedTask.id, 't1')
  viewAllItem.click()
  assert.equal(openedAll, true)
  launcherItem.click()
  assert.equal(openedLauncher, true)
  artifactsItem.click()
  assert.equal(openedArtifacts, true)
})

test('opens custom popover on left-click and falls back to native menu on right-click', () => {
  const listeners = new Map()
  let contextMenuAssigned = false
  let poppedMenu = null
  let toggledBounds = null

  const mock = makeElectronMock()
  mock.deps.Tray = class PopoverTray {
    setTitle() {}
    setToolTip() {}
    setContextMenu() {
      contextMenuAssigned = true
    }
    popUpContextMenu(menu) {
      poppedMenu = menu
    }
    on(event, handler) {
      listeners.set(event, handler)
    }
    getBounds() {
      return { x: 100, y: 0, width: 24, height: 24 }
    }
    destroy() {}
  }

  const tray = createTray({
    iconPath: '/tmp/icon.png',
    electronDeps: mock.deps,
    backups: { manual: () => {}, configure: () => {} },
    onTogglePopover: (bounds) => {
      toggledBounds = bounds
    },
    onOpen: () => {},
    onCheck: () => {},
    onSettings: () => {},
    onLogs: () => {},
    onRestart: () => {},
    onQuit: () => {},
  })

  tray.update({
    state: 'ready',
    tasks: { running: 0, queued: 0, waiting: 0 },
    pendingTasks: [],
    missing: 0,
    shortcut: 'Option+Space',
  })

  assert.equal(contextMenuAssigned, false)

  const clickBounds = { x: 500, y: 0, width: 22, height: 24 }
  listeners.get('click')({}, clickBounds)
  assert.deepEqual(toggledBounds, clickBounds)

  listeners.get('right-click')()
  assert.ok(Array.isArray(poppedMenu))
})
