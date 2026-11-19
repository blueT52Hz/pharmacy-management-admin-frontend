import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { serverErrorMessage, shouldRetryQuery } from './query-server-error'

const err = (status: number) =>
  new AxiosError('x', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: {},
  })

describe('serverErrorMessage', () => {
  it('chỉ 5xx mới báo lỗi máy chủ', () => {
    expect(serverErrorMessage(err(500))).toMatch(/Máy chủ/)
    expect(serverErrorMessage(err(503))).toMatch(/Máy chủ/)
    expect(serverErrorMessage(err(404))).toBeNull()
    expect(serverErrorMessage(new Error('x'))).toBeNull()
  })
})

describe('shouldRetryQuery (F13)', () => {
  it('chỉ thử lại lỗi mạng / 5xx, tối đa 2 lần', () => {
    expect(shouldRetryQuery(0, err(503))).toBe(true)
    expect(shouldRetryQuery(1, new AxiosError('net'))).toBe(true)
    expect(shouldRetryQuery(2, err(503))).toBe(false)
    expect(shouldRetryQuery(0, err(404))).toBe(false)
    expect(shouldRetryQuery(0, err(400))).toBe(false)
    expect(shouldRetryQuery(0, err(429))).toBe(false)
    expect(shouldRetryQuery(0, new Error('zod'))).toBe(false)
  })
})
