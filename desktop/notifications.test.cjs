'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')

const { createRunNotifier, formatDockBadge } = require('./notifications.cjs')

test('establishes baseline on first poll without notifying historical runs', () => {
  const notifier = createRunNotifier()
  const first = notifier.diff([
    { id: 'r1', title: '历史完成', status: 'COMPLETED' },
    { id: 'r2', title: '运行中', status: 'RUNNING' },
  ])
  assert.deepEqual(first, [])
})

test('notifies on completed, failed, and waiting transitions and routes accurately', () => {
  const notifier = createRunNotifier()
  notifier.diff([
    { id: 'r-task', title: '修复超时', status: 'RUNNING', taskId: 'task-1' },
    {
      id: 'r-rb',
      title: '部署 order',
      status: 'RUNNING',
      externalReference: 'runbook:rb-42',
    },
    { id: 'r-ext', title: '外部会话', status: 'RUNNING' },
  ])

  const alerts = notifier.diff([
    { id: 'r-task', title: '修复超时', status: 'COMPLETED', taskId: 'task-1' },
    {
      id: 'r-rb',
      title: '部署 order',
      status: 'WAITING_CONFIRMATION',
      externalReference: 'runbook:rb-42',
    },
    { id: 'r-ext', title: '外部会话', status: 'FAILED' },
  ])

  assert.equal(alerts.length, 3)
  assert.deepEqual(alerts[0], {
    kind: 'completed',
    title: '任务已完成',
    body: '修复超时',
    target: { view: 'tasks', taskId: 'task-1', section: 'runs' },
  })
  assert.deepEqual(alerts[1], {
    kind: 'waiting',
    title: '需要你确认',
    body: '部署 order',
    target: { view: 'runbooks', runbookId: 'rb-42' },
  })
  assert.deepEqual(alerts[2], {
    kind: 'failed',
    title: '任务执行失败',
    body: '外部会话',
    target: { view: 'runs' },
  })

  // Duplicate poll must not notify again for the same (id, status)
  assert.deepEqual(
    notifier.diff([
      {
        id: 'r-task',
        title: '修复超时',
        status: 'COMPLETED',
        taskId: 'task-1',
      },
    ]),
    []
  )
})

test('collapses bursts above maxPerBatch into a summary notification', () => {
  const notifier = createRunNotifier({ maxPerBatch: 3 })
  notifier.diff([
    { id: '1', title: '任务 1', status: 'RUNNING' },
    { id: '2', title: '任务 2', status: 'RUNNING' },
    { id: '3', title: '任务 3', status: 'RUNNING' },
    { id: '4', title: '任务 4', status: 'RUNNING' },
  ])

  const alerts = notifier.diff([
    { id: '1', title: '任务 1', status: 'COMPLETED' },
    { id: '2', title: '任务 2', status: 'COMPLETED' },
    { id: '3', title: '任务 3', status: 'COMPLETED' },
    { id: '4', title: '任务 4', status: 'COMPLETED' },
  ])

  assert.equal(alerts.length, 3)
  assert.equal(alerts[2].kind, 'summary')
  assert.deepEqual(alerts[2].target, { view: 'actions' })
  assert.match(alerts[2].body, /另有 2 条/)
})

test('formats macOS dock badge counts and includes truncated failure summary', () => {
  assert.equal(formatDockBadge(0), '')
  assert.equal(formatDockBadge(-2), '')
  assert.equal(formatDockBadge(NaN), '')
  assert.equal(formatDockBadge(3), '3')
  assert.equal(formatDockBadge(99), '99')
  assert.equal(formatDockBadge(142), '99+')

  const notifier = createRunNotifier()
  notifier.diff([{ id: 'r-fail', title: '晨间巡检', status: 'RUNNING' }])
  const alerts = notifier.diff([
    {
      id: 'r-fail',
      title: '晨间巡检',
      status: 'FAILED',
      summary:
        'HTTP 401   \n  令牌额度已耗尽，请切换备用引擎继续执行任务并检查配置项。'.repeat(
          2
        ),
    },
  ])
  assert.equal(alerts.length, 1)
  assert.equal(alerts[0].kind, 'failed')
  assert.match(alerts[0].body, /^晨间巡检 · HTTP 401/)
  assert.ok(alerts[0].body.endsWith('…'))
})
