'use strict'

const assert = require('node:assert/strict')
const test = require('node:test')

const {
  graphqlEndpoint,
  parseActiveRunCount,
  quitWarning,
  readActiveRunCount,
  readTaskStatus,
} = require('./preflight.cjs')

test('normalizes the local GraphQL endpoint', () => {
  assert.equal(
    graphqlEndpoint('http://127.0.0.1:8901'),
    'http://127.0.0.1:8901/graphql'
  )
  assert.equal(
    graphqlEndpoint('http://127.0.0.1:8901/graphql'),
    'http://127.0.0.1:8901/graphql'
  )
})

test('uses one query for live counts and keeps unknown states distinct from zero', async () => {
  const read = (data) =>
    readTaskStatus({
      apiUrl: 'http://127.0.0.1:8901',
      token: 'test',
      fetchImpl: async (_url, options) => {
        assert.match(options.body, /statusCounts/)
        return { ok: true, json: async () => data }
      },
    })
  const taskRuns = {
    totalCount: 3,
    statusCounts: [
      { status: 'QUEUED', count: 0 },
      { status: 'RUNNING', count: 2 },
      { status: 'WAITING_CONFIRMATION', count: 1 },
    ],
  }
  assert.deepEqual(await read({ data: { taskRuns } }), {
    total: 3,
    queued: 0,
    running: 2,
    waiting: 1,
  })
  assert.equal(await read({ errors: [{}] }), null)
  assert.equal(
    (await read({ data: { taskRuns: { totalCount: 2 } } })).running,
    null
  )
})

test('parses active task counts and produces quit warnings', () => {
  assert.equal(
    parseActiveRunCount({ data: { taskRuns: { totalCount: 2 } } }),
    2
  )
  assert.equal(
    parseActiveRunCount({ data: { taskRuns: { totalCount: 'bad' } } }),
    null
  )
  assert.equal(quitWarning(0), null)
  assert.match(quitWarning(2), /2 个任务/)
  assert.match(quitWarning(null), /无法确认当前任务状态/)
})

test('uses the runtime writer token when querying active tasks', async () => {
  let request
  const count = await readActiveRunCount({
    apiUrl: 'http://127.0.0.1:8901',
    token: 'runtime-token',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return {
        ok: true,
        json: async () => ({ data: { taskRuns: { totalCount: 1 } } }),
      }
    },
  })
  assert.equal(count, 1)
  assert.equal(request.url, 'http://127.0.0.1:8901/graphql')
  assert.equal(request.options.headers.authorization, 'Bearer runtime-token')
})
