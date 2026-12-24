import { getDirectiveName } from '@cedarjs/testing/api'

import requireSessionOrRuntimeWriter, {
  validateSessionOrRuntimeWriter,
} from './requireSessionOrRuntimeWriter'

describe('requireSessionOrRuntimeWriter directive', () => {
  const originalToken = process.env.TASK_RUNTIME_WRITE_TOKEN

  afterEach(() => {
    if (originalToken === undefined) delete process.env.TASK_RUNTIME_WRITE_TOKEN
    else process.env.TASK_RUNTIME_WRITE_TOKEN = originalToken
  })

  it('declares the expected directive name', () => {
    expect(getDirectiveName(requireSessionOrRuntimeWriter.schema)).toBe(
      'requireSessionOrRuntimeWriter'
    )
  })

  it('accepts a logged-in session', () => {
    expect(() =>
      validateSessionOrRuntimeWriter({ currentUser: { id: 'user-1' } })
    ).not.toThrow()
  })

  it('accepts the runtime writer token without a session', () => {
    process.env.TASK_RUNTIME_WRITE_TOKEN = 'test-runtime-token'
    const authorization = 'Bearer test-runtime-token'
    expect(() =>
      validateSessionOrRuntimeWriter({ event: { headers: { authorization } } })
    ).not.toThrow()
    expect(() =>
      validateSessionOrRuntimeWriter({
        request: { headers: new Headers({ authorization }) },
      })
    ).not.toThrow()
  })

  it('rejects when neither session nor token is valid', () => {
    process.env.TASK_RUNTIME_WRITE_TOKEN = 'test-runtime-token'
    expect(() => validateSessionOrRuntimeWriter({ currentUser: null })).toThrow(
      'Invalid runtime writer token'
    )
  })
})
