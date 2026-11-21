import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  VOID_WINDOW_MS,
  voidAccess,
  voidErrorMessage,
} from './void-eligibility'

const now = Date.parse('2026-11-20T10:00:00+07:00')
const ago = (ms: number) => new Date(now - ms).toISOString()

describe('voidAccess', () => {
  it('ẩn khi không có order:void', () => {
    expect(
      voidAccess({ canVoid: false, allBranches: true, soldAt: ago(0), now })
    ).toBe('hidden')
  })
  it('chi nhánh: trong 7 ngày được huỷ, quá 7×24 giờ thì khoá', () => {
    expect(
      voidAccess({
        canVoid: true,
        allBranches: false,
        soldAt: ago(VOID_WINDOW_MS),
        now,
      })
    ).toBe('allowed')
    expect(
      voidAccess({
        canVoid: true,
        allBranches: false,
        soldAt: ago(VOID_WINDOW_MS + 1000),
        now,
      })
    ).toBe('too-old')
  })
  it('quản trị chuỗi không giới hạn ngày', () => {
    expect(
      voidAccess({
        canVoid: true,
        allBranches: true,
        soldAt: ago(30 * VOID_WINDOW_MS),
        now,
      })
    ).toBe('allowed')
  })
  it('ngày hỏng: để BE quyết', () => {
    expect(
      voidAccess({ canVoid: true, allBranches: false, soldAt: 'x', now })
    ).toBe('allowed')
  })
})

describe('voidErrorMessage', () => {
  const axios403 = (message: string) =>
    new AxiosError('x', '403', undefined, undefined, {
      status: 403,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { code: '1500', message },
    })
  it('403 thiếu order:void → cần quản lý duyệt', () => {
    expect(
      voidErrorMessage(axios403('Bạn không có quyền thực hiện thao tác này'))
    ).toBe('Cần quản lý duyệt huỷ hoá đơn')
  })
  it('403 quá 7 ngày → giữ nguyên message BE', () => {
    const msg = 'Hoá đơn đã thu quá 7 ngày — chỉ quản trị chuỗi huỷ được'
    expect(voidErrorMessage(axios403(msg))).toBe(msg)
  })
})
