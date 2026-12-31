import {
  getTaskTickerHealth,
  registerScheduledScenarioSweeper,
  runRegisteredScheduledScenarioSweeper,
  startTaskTicker,
} from './taskTicker'

describe('taskTicker', () => {
  const registry = globalThis as typeof globalThis & {
    __pdtTaskTicker?: { timer: ReturnType<typeof setInterval> }
    __pdtScheduledScenarioSweeper?: () => Promise<unknown>
  }

  let previousTicker: typeof registry.__pdtTaskTicker
  let previousSweeper: typeof registry.__pdtScheduledScenarioSweeper

  beforeEach(() => {
    jest.useFakeTimers()
    previousTicker = registry.__pdtTaskTicker
    previousSweeper = registry.__pdtScheduledScenarioSweeper
    delete registry.__pdtTaskTicker
    delete registry.__pdtScheduledScenarioSweeper
  })

  afterEach(() => {
    clearInterval(registry.__pdtTaskTicker?.timer)
    registry.__pdtTaskTicker = previousTicker
    registry.__pdtScheduledScenarioSweeper = previousSweeper
    jest.useRealTimers()
  })

  it('热更新保留一个巡检定时器，并替换为最新调度逻辑', async () => {
    const oldSweep = jest.fn().mockResolvedValue(undefined)
    const newSweep = jest.fn().mockResolvedValue(undefined)
    startTaskTicker(oldSweep, 1000)
    startTaskTicker(newSweep, 1000)
    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    expect(oldSweep).not.toHaveBeenCalled()
    expect(newSweep).toHaveBeenCalledTimes(1)
  })

  it('tracks ticker health transitions across IDLE -> UP -> DEGRADED -> UP', async () => {
    expect(getTaskTickerHealth().status).toBe('IDLE')

    let shouldFail = false
    startTaskTicker(async () => {
      if (shouldFail) throw new Error('boom')
    }, 1000)
    expect(getTaskTickerHealth().status).toBe('IDLE')

    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    await Promise.resolve()
    expect(getTaskTickerHealth()).toMatchObject({
      status: 'UP',
      runCount: 1,
      errorCount: 0,
      lastError: null,
    })

    shouldFail = true
    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    await Promise.resolve()
    expect(getTaskTickerHealth()).toMatchObject({
      status: 'DEGRADED',
      runCount: 2,
      errorCount: 1,
      lastError: 'boom',
    })

    shouldFail = false
    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    await Promise.resolve()
    expect(getTaskTickerHealth()).toMatchObject({
      status: 'UP',
      runCount: 3,
      errorCount: 1,
      lastError: null,
    })
  })

  it('runs registered scheduled scenario sweeper without dynamic import', async () => {
    expect(await runRegisteredScheduledScenarioSweeper()).toBeNull()
    const sweeper = jest.fn().mockResolvedValue({ scenarioTriggered: 1 })
    registerScheduledScenarioSweeper(sweeper)
    expect(await runRegisteredScheduledScenarioSweeper()).toEqual({
      scenarioTriggered: 1,
    })
    expect(sweeper).toHaveBeenCalledTimes(1)
  })
})
