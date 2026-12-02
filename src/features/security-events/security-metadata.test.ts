import { describe, expect, it } from 'vitest'
import {
  formatMetadataDateTime,
  formatSecurityMetadata,
} from './security-metadata'

const SID = '8509f533-1c2d-4e5f-8a9b-0c1d2e3f4a5b'
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-/i

describe('formatSecurityMetadata', () => {
  it('SESSION_REVOKED_BY_USER có device/ip: câu dễ đọc, mã phiên chỉ ở tooltip', () => {
    const view = formatSecurityMetadata('AUTH.SESSION_REVOKED_BY_USER', {
      revokedSessionId: SID,
      device: 'Chrome · Windows',
      ip: '203.0.113.7',
    })
    expect(view.text).toBe(
      'Đăng xuất thiết bị: Chrome · Windows (IP 203.0.113.7)'
    )
    expect(view.text).not.toMatch(UUID_RE)
    expect(view.title).toBe(`Mã phiên bị đăng xuất: ${SID}`)
  })

  it('SESSION_REVOKED_BY_USER có device, ip null: bỏ phần IP', () => {
    const view = formatSecurityMetadata('AUTH.SESSION_REVOKED_BY_USER', {
      revokedSessionId: SID,
      device: 'Thiết bị không xác định',
      ip: null,
    })
    expect(view.text).toBe('Đăng xuất thiết bị: Thiết bị không xác định')
  })

  it('SESSION_REVOKED_BY_USER dữ liệu cũ chỉ có revokedSessionId: "Đăng xuất một thiết bị khác", không in UUID', () => {
    const view = formatSecurityMetadata('AUTH.SESSION_REVOKED_BY_USER', {
      revokedSessionId: SID,
    })
    expect(view.text).toBe('Đăng xuất một thiết bị khác')
    expect(view.title).toContain(SID)
  })

  it('SESSION_LIMIT_EXCEEDED: "Vượt giới hạn 5 thiết bị · đã đăng xuất 5 phiên"', () => {
    const view = formatSecurityMetadata('AUTH.SESSION_LIMIT_EXCEEDED', {
      limit: 5,
      revokedCount: 5,
    })
    expect(view).toEqual({
      text: 'Vượt giới hạn 5 thiết bị · đã đăng xuất 5 phiên',
      title: undefined,
    })
  })

  it('BRUTE_FORCE_SUSPECTED: số lần sai trong N phút', () => {
    expect(
      formatSecurityMetadata('AUTH.BRUTE_FORCE_SUSPECTED', {
        count: 5,
        windowMinutes: 15,
      }).text
    ).toBe('Sai mật khẩu 5 lần trong 15 phút')
  })

  it('LOGIN_FAILED_BURST: nhãn tiếng Việt, thời điểm định dạng vi-VN', () => {
    const iso = '2026-12-02T03:04:05.000Z'
    expect(
      formatSecurityMetadata('AUTH.LOGIN_FAILED_BURST', {
        count: 20,
        windowStart: iso,
      }).text
    ).toBe(`Số lần sai: 20 · Bắt đầu từ: ${formatMetadataDateTime(iso)}`)
  })

  it('SESSIONS_REVOKED_BY_ADMIN: trigger/status sang tiếng Việt, ẩn revokedBy (UUID) vào tooltip', () => {
    const adminId = '436f8f12-896c-4527-bd85-11ec6ef4ba32'
    const view = formatSecurityMetadata('AUTH.SESSIONS_REVOKED_BY_ADMIN', {
      revokedBy: adminId,
      trigger: 'STATUS_CHANGE',
      status: 'LOCKED',
    })
    expect(view.text).toBe(
      'Lý do: Đổi trạng thái tài khoản · Trạng thái mới: Bị khoá'
    )
    expect(view.title).toBe(`Mã người thực hiện: ${adminId}`)
    expect(
      formatSecurityMetadata('AUTH.SESSIONS_REVOKED_BY_ADMIN', {
        trigger: 'PASSWORD_RESET',
      }).text
    ).toBe('Lý do: Đặt lại mật khẩu')
    expect(
      formatSecurityMetadata('AUTH.SESSIONS_REVOKED_BY_ADMIN', {
        trigger: 'DELETE',
      }).text
    ).toBe('Lý do: Xoá tài khoản')
  })

  it('khoá lạ giữ "khoá: giá trị"; giá trị enum lạ giữ nguyên; khoá *Id và giá trị UUID bị ẩn', () => {
    const view = formatSecurityMetadata('AUTH.SOMETHING_NEW', {
      foo: 'bar',
      nested: { a: 1 },
      trigger: 'NEW_TRIGGER',
      targetId: 'abc',
      other: SID,
      empty: '',
    })
    expect(view.text).toBe('foo: bar · nested: {"a":1} · Lý do: NEW_TRIGGER')
    expect(view.title).toBe(`targetId: abc\nother: ${SID}`)
  })

  it('metadata rỗng/không phải object → chuỗi rỗng', () => {
    expect(formatSecurityMetadata('AUTH.LOGIN_OK', null).text).toBe('')
    expect(formatSecurityMetadata('AUTH.LOGIN_OK', [1, 2]).text).toBe('')
    expect(formatSecurityMetadata('AUTH.LOGIN_OK', {}).text).toBe('')
  })
})
