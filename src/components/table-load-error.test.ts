import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { loadErrorMessage } from './table-load-error'

const err = (status: number | undefined, data: unknown = {}) =>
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
          headers: {},
          config: { headers: new AxiosHeaders() },
          data,
        }
  )

describe('loadErrorMessage (F9)', () => {
  it('ưu tiên message BE, 403 báo không có quyền, mất mạng báo câu chung', () => {
    expect(
      loadErrorMessage(err(500, { code: 'INTERNAL', message: 'Lỗi hệ thống' }))
    ).toBe('Lỗi hệ thống')
    expect(loadErrorMessage(err(403))).toMatch(/không có quyền/)
    expect(loadErrorMessage(err(undefined))).toMatch(/mất kết nối/)
  })
})
