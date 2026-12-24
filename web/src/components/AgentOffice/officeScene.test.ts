import { officeWorker } from './officeScene'
import type { Runtime } from './officeScene'

const agent = {
  id: 'main',
  slug: 'main-agent',
  name: '数字总经理',
  group: '管理中枢',
  icon: '✦',
  color: '#6e62d9',
}

const task = { title: '规划项目', status: 'RUNNING', currentStage: 'PLANNING' }
const planning: Runtime = {
  label: '工作中',
  tone: 'working',
  task,
}

describe('Agent Office', () => {
  it('keeps the same worker as a task moves from planning to delivery', () => {
    const worker = officeWorker(agent, planning, 3)
    expect(worker).toMatchObject({ status: 'thinking', activity: 'think' })
    const delivery = officeWorker(
      agent,
      {
        ...planning,
        task: { ...task, currentStage: 'DELIVERY' },
      },
      3
    )
    expect(delivery).toMatchObject({
      status: 'replying',
      activity: 'reply',
      key: worker.key,
      seed: worker.seed,
    })
  })

  it('prioritizes confirmation and queue status over the stage', () => {
    const waiting = officeWorker(
      agent,
      {
        label: '待确认',
        tone: 'waiting',
        task: { ...task, status: 'WAITING_CONFIRMATION' },
      },
      0
    )
    expect(waiting).toMatchObject({
      status: 'waiting',
      activity: null,
      idle: false,
    })
    const queued = officeWorker(
      agent,
      {
        ...planning,
        label: '排队中',
        task: { ...task, status: 'QUEUED' },
      },
      0
    )
    expect(queued).toMatchObject({ activity: null, idle: true })
  })
})
