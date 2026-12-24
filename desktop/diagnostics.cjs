'use strict'

const { constants } = require('node:fs')
const { access, readdir, stat } = require('node:fs/promises')
const { createServer } = require('node:net')
const { homedir } = require('node:os')
const path = require('node:path')

const { missingWorkspaceFiles } = require('./paths.cjs')

const probePort = (port) =>
  new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      const bound = server.address().port
      server.close((error) => (error ? reject(error) : resolve(bound)))
    })
  })

const availablePorts = async (ports) => {
  const web = await probePort(ports.web)
  const api = await probePort(ports.api)
  if (api === web) throw new Error('网页和 API 需要使用不同的端口。')
  return { api, web }
}

const findCli = async (name, env, searchPaths) => {
  const override = env['ROLE_EVAL_' + name.toUpperCase() + '_BIN']?.trim()
  const candidates = searchPaths.map((directory) => path.join(directory, name))
  if (override && path.isAbsolute(override)) candidates.unshift(override)
  for (const file of candidates) {
    try {
      await access(file, constants.X_OK)
      if ((await stat(file)).isFile()) return file
    } catch {
      continue
    }
  }
  return null
}

const checkTools = async (env, home = homedir()) => {
  const versionsDir = path.join(home, '.local/share/fnm/node-versions')
  const versions = await readdir(versionsDir).catch(() => [])
  const searchPaths = [
    ...env.PATH.split(path.delimiter).filter(Boolean),
    ...versions
      .filter((name) => /^v?\d/.test(name))
      .sort((left, right) =>
        right.localeCompare(left, undefined, { numeric: true })
      )
      .map((name) => path.join(versionsDir, name, 'installation/bin')),
  ]
  const tools = [
    ['codex', 'Codex'],
    ['dsh', 'DeepSeek Harness'],
    ['agy', 'Antigravity'],
  ]
  return Promise.all(
    tools.map(async ([name, label]) => {
      const file = await findCli(name, env, searchPaths)
      return {
        label,
        ok: Boolean(file),
        detail: file || '未找到可执行的 ' + name + '，其他工具可继续使用',
      }
    })
  )
}

const checkDataRoot = (dataRoot) =>
  access(dataRoot, constants.R_OK | constants.W_OK | constants.X_OK)

const environmentReport = async (
  { workspace, dataRoot, ports },
  status,
  tools
) => {
  const missing = missingWorkspaceFiles(workspace)
  const writable = await checkDataRoot(dataRoot).then(
    () => true,
    () => false
  )
  const database = path.join(dataRoot, 'pdt.sqlite')
  const readable = await access(database, constants.R_OK | constants.W_OK).then(
    () => true,
    () => false
  )
  const checks = [
    {
      label: '团队工作区',
      ok: !missing.length,
      detail: missing.length ? '缺失或不可读 ' + missing.join('、') : workspace,
    },
    {
      label: '数据目录',
      ok: writable,
      detail: writable ? dataRoot : '无法读写 ' + dataRoot,
    },
    {
      label: '本地 API',
      ok: Boolean(status),
      detail:
        '127.0.0.1:' +
        ports.api +
        (status ? ' 任务查询成功' : ' 任务查询未通过'),
    },
    {
      label: 'SQLite',
      ok: Boolean(status && readable),
      detail: !readable
        ? '文件缺失或无法读写'
        : status
          ? '任务统计可读'
          : '文件可访问，查询尚未验证',
    },
    ...tools,
  ]
  return checks
    .map(
      ({ label, ok, detail }) => (ok ? '✓ ' : '⚠ ') + label + '    ' + detail
    )
    .join('\n\n')
}

module.exports = {
  availablePorts,
  checkDataRoot,
  checkTools,
  environmentReport,
}
