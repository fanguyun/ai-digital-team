import { diagnoseFailure, fallbackToolsFor } from './failureDiagnosis'

describe('diagnoseFailure', () => {
  it('prioritizes quota exhaustion over HTTP 401 auth errors', () => {
    const message =
      'server_error: PackyCodeALL: [sk-1Gmx***cD8q] 该令牌额度已用尽 !token.UnlimitedQuota && token.RemainQuota = -59857 (HTTP 401, packy_api_error)'
    expect(diagnoseFailure(message)).toMatchObject({
      category: 'quota',
      label: '额度已用尽',
      tone: 'error',
      recommendSwitchEngine: true,
    })
  })

  it('classifies auth, rate_limit, timeout, network and env failures', () => {
    expect(diagnoseFailure('HTTP 401 Unauthorized')?.category).toBe('auth')
    expect(diagnoseFailure('Error 429 rate_limit_exceeded')?.category).toBe(
      'rate_limit'
    )
    expect(diagnoseFailure('Request ETIMEDOUT after 60s')?.category).toBe(
      'timeout'
    )
    expect(diagnoseFailure('502 Bad Gateway fetch failed')?.category).toBe(
      'network'
    )
    expect(diagnoseFailure('spawn codex ENOENT')?.category).toBe('env')
  })

  it('returns null for empty or unmatched messages', () => {
    expect(diagnoseFailure('')).toBeNull()
    expect(diagnoseFailure(null)).toBeNull()
    expect(diagnoseFailure('未知业务错误')).toBeNull()
  })
})

describe('fallbackToolsFor', () => {
  it('excludes the current engine and preserves priority order', () => {
    expect(fallbackToolsFor('deepseek-harness')).toEqual([
      { value: 'codex', label: 'Codex' },
      { value: 'antigravity', label: 'AGY' },
    ])
    expect(fallbackToolsFor('codex')).toEqual([
      { value: 'deepseek-harness', label: 'DSH' },
      { value: 'antigravity', label: 'AGY' },
    ])
    expect(fallbackToolsFor('antigravity')).toEqual([
      { value: 'codex', label: 'Codex' },
      { value: 'deepseek-harness', label: 'DSH' },
    ])
  })

  it('returns all 3 engines when current tool is unknown or runbook', () => {
    expect(fallbackToolsFor('runbook')).toHaveLength(3)
    expect(fallbackToolsFor(null)).toHaveLength(3)
  })
})
