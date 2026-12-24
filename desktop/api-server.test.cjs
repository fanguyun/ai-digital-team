'use strict'

const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const path = require('node:path')
const test = require('node:test')
const { pathToFileURL } = require('node:url')

const { buildCedarEnv, waitForReady } = require('./api-server.cjs')

test('uses the bundled runtime and a single private database path', () => {
  const dataRoot = path.resolve('Application Support', '100% 中文')
  const runtimeRoot = path.resolve('Runtime')
  const node = path.join(runtimeRoot, 'bin', 'node')
  const env = buildCedarEnv({
    env: { PDT_STORAGE: 'postgresql', PDT_SQLITE_URL: 'file:other.sqlite' },
    dataRoot,
    runtimeRoot,
    node,
    ports: { api: 19001, web: 19000 },
  })
  assert.equal(env.PDT_STORAGE, 'sqlite')
  assert.equal(env.PDT_DATA_DIR, dataRoot)
  assert.equal(
    env.PDT_SQLITE_URL,
    pathToFileURL(path.join(dataRoot, 'pdt.sqlite')).href
  )
  assert.equal(env.TASK_RUNTIME_API_URL, 'http://127.0.0.1:19001/graphql')
  assert.equal(env.PATH.split(path.delimiter)[0], path.dirname(node))
})

test('only accepts readiness from the child that bound both ports', async () => {
  const child = new EventEmitter()
  const ready = waitForReady(child)
  child.emit('message', 'ready')
  await ready
  assert.equal(child.listenerCount('exit'), 0)
  const failed = waitForReady(child)
  child.emit('exit', 1)
  await assert.rejects(failed, /退出/)
  assert.equal(child.listenerCount('message'), 0)
})
