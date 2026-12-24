'use strict'

const { stopChildProcess, waitForReady } = require('./api-server.cjs')

const createService = ({
  launch,
  onChange,
  onFailure,
  log,
  delays = [1000, 2000, 4000],
}) => {
  let child
  let state = 'stopped'
  let pending
  let timer
  let closed = false
  let attempts = []

  const change = (next) => {
    state = next
    onChange(next)
  }

  const recover = (error) => {
    if (closed) return
    log(error.message)
    const now = Date.now()
    attempts = attempts.filter((time) => now - time < 60000)
    const delay = delays[attempts.length]
    if (delay === undefined) {
      change('stopped')
      onFailure(error)
      return
    }
    attempts.push(now)
    change('recovering')
    log('准备第 ' + attempts.length + ' 次自动恢复')
    timer = setTimeout(() => void start(true), delay)
  }

  const detach = async () => {
    const previous = child
    child = undefined
    await stopChildProcess(previous)
  }

  const replace = async () => {
    await detach()
    if (closed) return
    const current = launch()
    child = current
    current.on('error', (error) => log('[process-error] ' + error.message))
    current.once('exit', (code, signal) => {
      log('[process-exit] ' + (signal ?? code))
      if (child !== current || state !== 'ready') return
      child = undefined
      recover(new Error('本地服务意外退出，' + (signal ?? code)))
    })
    await waitForReady(current)
    if (closed) return
    if (current.exitCode !== null || current.signalCode) {
      throw new Error('本地服务启动后立即退出')
    }
    change('ready')
  }

  const start = (automatic = false) => {
    if (closed || pending) return pending
    clearTimeout(timer)
    if (!automatic) attempts = []
    change(automatic ? 'recovering' : 'starting')
    pending = replace()
      .catch(async (error) => {
        await detach()
        throw error
      })
      .finally(() => {
        pending = undefined
      })
      .catch((error) => {
        if (closed) return
        if (automatic) return recover(error)
        change('stopped')
        throw error
      })
    return pending
  }

  const stop = async () => {
    closed = true
    clearTimeout(timer)
    await detach()
    await pending
  }

  return {
    start,
    stop,
    get state() {
      return state
    },
    get current() {
      return state === 'ready' && child?.exitCode === null && !child.signalCode
        ? child
        : undefined
    },
  }
}

module.exports = { createService }
