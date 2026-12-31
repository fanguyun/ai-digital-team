import { logger } from 'src/lib/logger'

const INTERVAL_MS = 30_000

export type TaskTickerHealthStatus = 'IDLE' | 'UP' | 'DEGRADED'

export type TaskTickerHealth = {
  status: TaskTickerHealthStatus
  startedAt: Date | null
  lastRunAt: Date | null
  lastSuccessAt: Date | null
  lastError: string | null
  runCount: number
  errorCount: number
}

type SweeperFn = () => Promise<unknown>

type Ticker = {
  sweep: SweeperFn
  timer: ReturnType<typeof setInterval>
  health: TaskTickerHealth
}

const registry = globalThis as typeof globalThis & {
  __pdtTaskTicker?: Ticker
  __pdtScheduledScenarioSweeper?: SweeperFn
}

const createInitialHealth = (): TaskTickerHealth => ({
  status: 'IDLE',
  startedAt: new Date(),
  lastRunAt: null,
  lastSuccessAt: null,
  lastError: null,
  runCount: 0,
  errorCount: 0,
})

const formatErrorMessage = (error: unknown) => {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code
    return typeof code === 'string' && code
      ? `${code}: ${error.message}`
      : error.message
  }
  return String(error)
}

export const registerScheduledScenarioSweeper = (sweeper: SweeperFn) => {
  registry.__pdtScheduledScenarioSweeper = sweeper
}

export const runRegisteredScheduledScenarioSweeper = async () => {
  const sweeper = registry.__pdtScheduledScenarioSweeper
  if (!sweeper) return null
  return sweeper()
}

export const getTaskTickerHealth = (): TaskTickerHealth => {
  const ticker = registry.__pdtTaskTicker
  if (!ticker) {
    return {
      status: 'IDLE',
      startedAt: null,
      lastRunAt: null,
      lastSuccessAt: null,
      lastError: null,
      runCount: 0,
      errorCount: 0,
    }
  }
  return { ...ticker.health }
}

/**
 * 后台巡检定时器：不依赖前端查询，也能回收执行、推进队列。
 * 只启动一次；定时器 unref，不阻塞进程退出。
 */
export const startTaskTicker = (sweep: SweeperFn, intervalMs = INTERVAL_MS) => {
  if (registry.__pdtTaskTicker) {
    registry.__pdtTaskTicker.sweep = sweep
    return
  }

  const health = createInitialHealth()
  const runOnce = () => {
    const active = registry.__pdtTaskTicker
    if (!active) return
    active.health.lastRunAt = new Date()
    active.health.runCount += 1
    void active
      .sweep()
      .then(() => {
        active.health.status = 'UP'
        active.health.lastSuccessAt = new Date()
        active.health.lastError = null
      })
      .catch((error) => {
        active.health.status = 'DEGRADED'
        active.health.errorCount += 1
        active.health.lastError = formatErrorMessage(error)
        logger.warn({ error }, 'task ticker sweep failed')
      })
  }

  const timer = setInterval(runOnce, intervalMs)
  registry.__pdtTaskTicker = { sweep, timer, health }

  ;(timer as unknown as { unref?: () => void }).unref?.()
}
