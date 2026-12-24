'use strict'

const assert = require('node:assert/strict')
const { createServer } = require('node:net')
const path = require('node:path')
const test = require('node:test')

const {
  availablePorts,
  checkTools,
  environmentReport,
} = require('./diagnostics.cjs')

test('detects an occupied port and can select another loopback pair', async (context) => {
  const occupied = createServer()
  await new Promise((resolve, reject) => {
    occupied.once('error', reject)
    occupied.listen(0, '127.0.0.1', resolve)
  })
  context.after(() => occupied.close())
  const web = occupied.address().port
  await assert.rejects(availablePorts({ web, api: 0 }), { code: 'EADDRINUSE' })
  const ports = await availablePorts({ web: 0, api: 0 })
  assert.notEqual(ports.web, web)
  assert.notEqual(ports.api, ports.web)
  assert.ok(occupied.listening)
})

test('CLI checks accept overrides, skip directories and tolerate missing tools', async () => {
  const tools = await checkTools(
    {
      PATH: '',
      ROLE_EVAL_CODEX_BIN: process.execPath,
      ROLE_EVAL_DSH_BIN: __dirname,
    },
    __dirname
  )
  assert.deepEqual(
    tools.map((tool) => tool.ok),
    [true, false, false]
  )
  const report = await environmentReport(
    {
      dataRoot: __dirname,
      workspace: path.resolve(__dirname, '..'),
      ports: { api: 8901 },
    },
    null,
    tools
  )
  assert.match(report, /✓ 团队工作区/)
  assert.match(report, /⚠ 本地 API/)
  assert.match(report, /⚠ SQLite/)
  assert.match(report, /未找到可执行的 agy/)
})
