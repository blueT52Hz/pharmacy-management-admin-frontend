import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { isTransientAuthError, refreshRetryDelay } from './client'

const err = (status?: number, headers: Record<string, string> = {}) =>
  new AxiosError(
    'x',
    'E',
    undefined,
    undefined,
    status === undefined
      ? undefined
      : {
          status,
          statusText: '',
          headers,
          config: { headers: new AxiosHeaders() },
          data: {},
        }
  )

describe('isTransientAuthError (F7)', () => {
  it('429, mất mạng, 5xx là tạm thời — không đăng xuất', () => {
    expect(isTransientAuthError(err(429))).toBe(true)
    expect(isTransientAuthError(err(undefined))).toBe(true)
    expect(isTransientAuthError(err(503))).toBe(true)
  })
  it('401 / 400 từ refresh là hết phiên thật', () => {
    expect(isTransientAuthError(err(401))).toBe(false)
    expect(isTransientAuthError(err(400))).toBe(false)
    expect(isTransientAuthError(new Error('x'))).toBe(false)
  })
})

describe('refreshRetryDelay', () => {
  it('theo Retry-After nếu có, tối đa 10 giây', () => {
    expect(refreshRetryDelay(err(429, { 'retry-after': '3' }), 0)).toBe(3000)
    expect(refreshRetryDelay(err(429, { 'retry-after': '60' }), 0)).toBe(10_000)
  })
  it('không có header: 1s, 2s, 4s', () => {
    expect(refreshRetryDelay(err(429), 0)).toBe(1000)
    expect(refreshRetryDelay(err(429), 1)).toBe(2000)
    expect(refreshRetryDelay(err(429), 2)).toBe(4000)
  })
})
