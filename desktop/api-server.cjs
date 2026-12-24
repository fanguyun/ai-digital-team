'use strict'

const { spawn } = require('node:child_process')
const { homedir } = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const buildCedarEnv = ({ env, dataRoot, runtimeRoot, node, ports }) => {
  const searchPaths = [
    path.isAbsolute(node) && path.dirname(node),
    ...String(env.PATH || '').split(path.delimiter),
    path.join(homedir(), '.local', 'bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
  ]
  return {
    ...env,
    NODE_ENV: 'production',
    PATH: [...new Set(searchPaths.filter(Boolean))].join(path.delimiter),
    NODE_PATH: runtimeRoot,
    CEDAR_CWD: runtimeRoot,
    CEDAR_ENV_FILES_LOADED: 'true',
    PDT_DATA_DIR: dataRoot,
    PDT_SQLITE_URL: pathToFileURL(path.join(dataRoot, 'pdt.sqlite')).href,
    PDT_STORAGE: 'sqlite',
    PDT_DESKTOP_MODE: '1',
    TASK_RUNTIME_API_URL: 'http://127.0.0.1:' + ports.api + '/graphql',
  }
}

const waitForReady = (child, timeoutMs = 60000) =>
  new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer)
      child.off('message', onMessage)
      child.off('exit', onExit)
      child.off('error', finish)
      if (error) reject(error)
      else resolve()
    }
    const onExit = (code) =>
      finish(new Error('本地服务启动期间退出，退出码 ' + code))
    const onMessage = (message) => {
      if (message === 'ready') finish()
    }
    const timer = setTimeout(
      () => finish(new Error('等待本地服务超时')),
      timeoutMs
    )
    child.on('message', onMessage)
    child.once('exit', onExit)
    child.once('error', finish)
  })

const startCedar = ({
  runtimeRoot,
  workspace,
  node,
  ports,
  dataRoot,
  env,
  onLog,
}) => {
  const entry = path.join(runtimeRoot, 'desktop', 'serve.cjs')
  const child = spawn(node, [entry, String(ports.api), String(ports.web)], {
    cwd: workspace,
    env: buildCedarEnv({ env, runtimeRoot, node, dataRoot, ports }),
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  })
  child.stdout.on('data', (chunk) => onLog('stdout', String(chunk)))
  child.stderr.on('data', (chunk) => onLog('stderr', String(chunk)))
  return child
}

const stopChildProcess = async (child) => {
  if (!child?.pid || child.exitCode !== null || child.signalCode) return
  await new Promise((resolve) => {
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
    child.kill('SIGTERM')
  })
}

module.exports = { buildCedarEnv, startCedar, waitForReady, stopChildProcess }
