import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { serverErrorMessage } from './query-server-error'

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
