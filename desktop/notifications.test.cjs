'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')

const { createRunNotifier } = require('./notifications.cjs')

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
