import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { feedRetry } from './use-audit-logs'

const httpError = (status: number) =>
  new AxiosError('x', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status, statusText: '', data: {}, headers: {}, config: { headers: new AxiosHeaders() },
  })

describe('feedRetry (feed nhật ký / sự kiện bảo mật)', () => {
  it('không thử lại lỗi 4xx và request đã huỷ', () => {
    expect(feedRetry(0, httpError(400))).toBe(false)
    expect(feedRetry(0, httpError(403))).toBe(false)
    expect(feedRetry(0, httpError(404))).toBe(false)
    expect(feedRetry(0, new AxiosError('canceled', AxiosError.ERR_CANCELED))).toBe(false)
  })

  it('lỗi mạng / 5xx chỉ thử lại đúng 1 lần', () => {
    expect(feedRetry(0, httpError(500))).toBe(true)
    expect(feedRetry(1, httpError(500))).toBe(false)
    expect(feedRetry(0, new AxiosError('Network Error', AxiosError.ERR_NETWORK))).toBe(true)
    expect(feedRetry(1, new Error('timeout'))).toBe(false)
  })
})
