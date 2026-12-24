'use strict'

const assert = require('node:assert/strict')
const { EventEmitter, once } = require('node:events')
const test = require('node:test')
const { setTimeout: delay } = require('node:timers/promises')

const { createService } = require('./service.cjs')

const fixture = (context) => {
  const children = []
  const events = new EventEmitter()
  const service = createService({
    launch: () => {
      const child = new EventEmitter()
      child.pid = children.push(child)
      child.exitCode = null
      child.kill = () => {
        child.exitCode = 1
        child.emit('exit', 1)
      }
      events.emit('launch', child)
      return child
    },
    onChange: (state) => events.emit(state),
    onFailure: (error) => events.emit('failed', error),
    log: () => {},
    delays: [5, 5, 5],
  })
  context.after(() => service.stop())
  return { service, children, events }
}

const launch = async ({ service, events }) => {
  const launched = once(events, 'launch')
  const pending = service.start()
  assert.equal(service.start(), pending)
  const [child] = await launched
  child.emit('message', 'ready')
  await pending
  return child
}

test('serializes restarts and waits for exit before starting a replacement', async (context) => {
  const app = fixture(context)
  const first = await launch(app)
  const second = await launch(app)
  assert.equal(first.exitCode, 1)
  assert.equal(app.service.current, second)
  assert.equal(app.children.length, 2)
})

test('recovers after a crash and cancels a scheduled retry on quit', async (context) => {
  const app = fixture(context)
  const first = await launch(app)
  const next = once(app.events, 'launch')
  first.kill()
  assert.equal(app.service.state, 'recovering')
  const [second] = await next
  const ready = once(app.events, 'ready')
  second.emit('message', 'ready')
  await ready
  assert.equal(app.service.current, second)
  second.kill()
  await app.service.stop()
  await delay(15)
  assert.equal(app.children.length, 2)
})

test('stops at three failed recoveries and allows an explicit retry', async (context) => {
  const app = fixture(context)
  const first = await launch(app)
  const failed = once(app.events, 'failed')
  app.events.on('launch', (child) => process.nextTick(() => child.kill()))
  first.kill()
  await failed
  assert.equal(app.children.length, 4)
  assert.equal(app.service.state, 'stopped')
  app.events.removeAllListeners('launch')
  const current = await launch(app)
  assert.equal(app.service.current, current)
})

test('quitting during startup cancels readiness and never relaunches', async (context) => {
  const { events, service, children } = fixture(context)
  const launched = once(events, 'launch')
  const pending = service.start()
  await launched
  await service.stop()
  await pending
  await service.start()
  assert.equal(service.current, undefined)
  assert.equal(children.length, 1)
})
