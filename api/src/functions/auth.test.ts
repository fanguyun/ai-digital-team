jest.mock('src/lib/db', () => ({
  db: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}))

jest.mock('src/lib/passwords', () => ({
  hashPassword: jest.fn(async (pw: string) => `hashed:${pw}`),
  verifyPassword: jest.fn(
    async (pw: string, encoded: string) => encoded === `hashed:${pw}`
  ),
}))

jest.mock('src/lib/sessions', () => ({
  authenticate: jest.fn(),
  clearSessionCookie: jest.fn(() => 'pdt_session=; Max-Age=0'),
  createSession: jest.fn(),
  destroySession: jest.fn(),
  userFromCookie: jest.fn(),
}))

import type { APIGatewayEvent } from 'aws-lambda'

import { db } from 'src/lib/db'
import { hashPassword, verifyPassword } from 'src/lib/passwords'
import { userFromCookie } from 'src/lib/sessions'

import { handler } from './auth'

const makeEvent = (overrides: Partial<APIGatewayEvent>): APIGatewayEvent =>
  ({
    httpMethod: 'PUT',
    headers: {},
    body: null,
    ...overrides,
  }) as APIGatewayEvent

describe('auth PUT password change', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('rejects unauthenticated requests with 401', async () => {
    ;(userFromCookie as jest.Mock).mockResolvedValue(null)
    const res = await handler(
      makeEvent({
        body: JSON.stringify({
          currentPassword: 'old-password',
          newPassword: 'new-password',
        }),
      })
    )
    expect(res.statusCode).toBe(401)
  })

  it('rejects short new passwords with 400', async () => {
    ;(userFromCookie as jest.Mock).mockResolvedValue({
      id: 'u1',
      username: 'fan',
    })
    const res = await handler(
      makeEvent({
        body: JSON.stringify({
          currentPassword: 'old-password',
          newPassword: '123',
        }),
      })
    )
    expect(res.statusCode).toBe(400)
  })

  it('rejects wrong current password with 401', async () => {
    ;(userFromCookie as jest.Mock).mockResolvedValue({
      id: 'u1',
      username: 'fan',
    })
    ;(db.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'u1',
      username: 'fan',
      passwordHash: 'hashed:correct-old',
    })
    const res = await handler(
      makeEvent({
        body: JSON.stringify({
          currentPassword: 'wrong-old',
          newPassword: 'new-password',
        }),
      })
    )
    expect(res.statusCode).toBe(401)
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it('updates password hash when authenticated and current password matches', async () => {
    ;(userFromCookie as jest.Mock).mockResolvedValue({
      id: 'u1',
      username: 'fan',
    })
    ;(db.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'u1',
      username: 'fan',
      passwordHash: 'hashed:correct-old',
    })
    ;(db.user.update as jest.Mock).mockResolvedValue({ id: 'u1' })
    const res = await handler(
      makeEvent({
        body: JSON.stringify({
          currentPassword: 'correct-old',
          newPassword: 'new-strong-password',
        }),
      })
    )
    expect(res.statusCode).toBe(200)
    expect(verifyPassword).toHaveBeenCalledWith(
      'correct-old',
      'hashed:correct-old'
    )
    expect(hashPassword).toHaveBeenCalledWith('new-strong-password')
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { passwordHash: 'hashed:new-strong-password' },
    })
  })
})
