import { beforeEach, describe, expect, it } from 'vitest'
import { signToken } from '@/mocks/domain/jwt'
import { describeUserAgent } from '@/mocks/lib/auth-sessions'
import { DEMO_PASSWORD } from '@/mocks/seed/users'

const api = (p: string) => `/api${p}`

async function login(username: string, password = DEMO_PASSWORD) {
  return fetch(api('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}

describe('handler auth', () => {
  // Như BE: body chỉ có access token (refresh token nằm trong "cookie"); phiên nạp riêng qua /auth/me + /permission/me.
  it('đăng nhập đúng chỉ trả access token', async () => {
    const res = await login('duocsi1')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(Object.keys(body)).toEqual(['accessToken'])
    expect(body.accessToken.split('.')).toHaveLength(3)
  })

  it('/permission/me trả vai trò, quyền, phạm vi chi nhánh', async () => {
    const { accessToken } = await (await login('duocsi1')).json()
    const res = await fetch(api('/permission/me'), { headers: { Authorization: `Bearer ${accessToken}` } })
    const body = await res.json()
    expect(body.role).toBe('SALES_STAFF')
    expect(body.permissions).toContain('order:create')
    expect(body.isSuperAdmin).toBe(false)
    expect(body.branchScope).toBe('BRANCH')
    expect(body.branchId).toBe('b1')
  })

  it('sai mật khẩu trả 401 kèm code', async () => {
    const res = await login('duocsi1', 'saibaroi')
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('INVALID_CREDENTIALS')
  })

  it('payload sai contract trả 400', async () => {
    const res = await fetch(api('/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'a', password: '1' }),
    })
    expect(res.status).toBe(400)
    expect((await res.json()).code).toBe('VALIDATION_ERROR')
  })

  it('/auth/me không có token trả 401', async () => {
    expect((await fetch(api('/auth/me'))).status).toBe(401)
  })

  it('/auth/me token hợp lệ trả đúng user', async () => {
    const { accessToken } = await (await login('quanly1')).json()
    const res = await fetch(api('/auth/me'), {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    expect((await res.json()).username).toBe('quanly1')
  })

  // Review Focus #5: token trỏ tới user không còn trong store sau khi seed lại
  it('token của user không tồn tại trả 401 chứ không crash', async () => {
    const ghost = signToken({
      sub: 'khong-ton-tai',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
    const res = await fetch(api('/auth/me'), {
      headers: { Authorization: `Bearer ${ghost}` },
    })
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('UNAUTHORIZED')
  })

  it('token hết hạn trả 401', async () => {
    const expired = signToken({
      sub: 'u2',
      exp: Math.floor(Date.now() / 1000) - 10,
    })
    const res = await fetch(api('/auth/me'), {
      headers: { Authorization: `Bearer ${expired}` },
    })
    expect(res.status).toBe(401)
  })
})

describe('handler auth — đa phiên', () => {
  beforeEach(() => {
    localStorage.removeItem('mock_auth_sessions')
    localStorage.removeItem('mock_refresh_cookie')
  })

  const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } })
  const sessionsOf = async (token: string) => (await fetch(api('/auth/sessions'), bearer(token))).json()

  it('không có cookie → refresh trả INVALID_TOKEN (như BE), không phải SESSION_REVOKED', async () => {
    const res = await fetch(api('/auth/refresh'), { method: 'POST' })
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('INVALID_TOKEN')
  })

  it('GET /auth/sessions: phiên hiện tại đứng đầu, current đúng một phiên', async () => {
    const { accessToken } = await (await login('duocsi1')).json()
    const rows = await sessionsOf(accessToken)
    expect(rows.length).toBeGreaterThanOrEqual(1)
    expect(rows[0].current).toBe(true)
    expect(rows.filter((r: { current: boolean }) => r.current)).toHaveLength(1)
    expect(rows[0]).toMatchObject({ device: expect.any(String), createdAt: expect.any(String) })
  })

  it('DELETE thiết bị khác → thành công; xoá lại → 404 SESSION_NOT_FOUND', async () => {
    const { accessToken } = await (await login('duocsi1')).json()
    const other = (await sessionsOf(accessToken)).find((r: { current: boolean }) => !r.current)
    const del = () => fetch(api(`/auth/sessions/${other.sid}`), { method: 'DELETE', ...bearer(accessToken) })
    expect((await del()).status).toBe(200)
    const again = await del()
    expect(again.status).toBe(404)
    expect(await again.json()).toMatchObject({ code: 'SESSION_NOT_FOUND', message: 'Không tìm thấy phiên đăng nhập' })
  })

  it('phiên bị thiết bị khác đăng xuất → refresh trả SESSION_REVOKED kèm details.reason REVOKED_BY_USER', async () => {
    const { accessToken: a } = await (await login('duocsi1')).json()
    const sidA = (await sessionsOf(a))[0].sid
    const cookieA = localStorage.getItem('mock_refresh_cookie')
    // "Máy B" là trình duyệt khác: không mang cookie của A (mang theo thì login thu hồi sidA với RELOGIN).
    localStorage.removeItem('mock_refresh_cookie')
    const { accessToken: b } = await (await login('duocsi1')).json()
    const del = await fetch(api(`/auth/sessions/${sidA}`), { method: 'DELETE', ...bearer(b) })
    expect(del.status).toBe(200)

    localStorage.setItem('mock_refresh_cookie', cookieA ?? '') // quay lại "máy A"
    const res = await fetch(api('/auth/refresh'), { method: 'POST' })
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      code: 'SESSION_REVOKED',
      message: 'Thiết bị này đã bị đăng xuất từ thiết bị khác',
      details: { reason: 'REVOKED_BY_USER' },
    })
    // Access token của phiên đã thu hồi cũng bị từ chối ngay, cùng lý do.
    const me = await fetch(api('/auth/me'), bearer(a))
    expect(me.status).toBe(401)
    expect((await me.json()).details).toEqual({ reason: 'REVOKED_BY_USER' })
  })

  it('refresh bị từ chối → xoá cookie: lý do chỉ trả một lần, lần sau là INVALID_TOKEN', async () => {
    const { accessToken } = await (await login('duocsi1')).json()
    const sid = (await sessionsOf(accessToken))[0].sid
    // Thiết bị khác đăng xuất phiên này (ghi thẳng như BE, không qua cookie của trình duyệt này).
    const rows = JSON.parse(localStorage.getItem('mock_auth_sessions') ?? '[]')
    localStorage.setItem(
      'mock_auth_sessions',
      JSON.stringify(
        rows.map((r: { sid: string }) =>
          r.sid === sid ? { ...r, revokedAt: new Date().toISOString(), revokeReason: 'SESSION_LIMIT' } : r
        )
      )
    )
    const first = await (await fetch(api('/auth/refresh'), { method: 'POST' })).json()
    expect(first.code).toBe('SESSION_REVOKED')
    expect(localStorage.getItem('mock_refresh_cookie')).toBeNull()
    const second = await (await fetch(api('/auth/refresh'), { method: 'POST' })).json()
    expect(second.code).toBe('INVALID_TOKEN')
  })

  it('phiên hết hạn tự nhiên (không bị thu hồi) → request trả TOKEN_EXPIRED, refresh cũng vậy và xoá cookie', async () => {
    const { accessToken } = await (await login('duocsi1')).json()
    const rows = JSON.parse(localStorage.getItem('mock_auth_sessions') ?? '[]')
    const past = new Date(Date.now() - 1000).toISOString()
    localStorage.setItem('mock_auth_sessions', JSON.stringify(rows.map((r: object) => ({ ...r, expiresAt: past }))))

    const me = await fetch(api('/auth/me'), bearer(accessToken))
    expect(me.status).toBe(401)
    expect((await me.json()).code).toBe('TOKEN_EXPIRED')
    const refresh = await (await fetch(api('/auth/refresh'), { method: 'POST' })).json()
    expect(refresh.code).toBe('TOKEN_EXPIRED')
    expect(localStorage.getItem('mock_refresh_cookie')).toBeNull()
  })

  it('đăng nhập thiết bị thứ 6 → 5 phiên cũ bị thu hồi với lý do SESSION_LIMIT', async () => {
    const { accessToken: first } = await (await login('duocsi1')).json()
    // Mỗi lần xoá cookie = một thiết bị khác; lần đầu đã có 3 phiên (1 thật + 2 demo).
    for (let i = 0; i < 2; i++) {
      localStorage.removeItem('mock_refresh_cookie')
      await login('duocsi1')
    }
    localStorage.removeItem('mock_refresh_cookie')
    const { accessToken: sixth } = await (await login('duocsi1')).json()
    expect(await sessionsOf(sixth)).toHaveLength(1)
    const res = await fetch(api('/auth/me'), bearer(first))
    expect(res.status).toBe(401)
    expect((await res.json()).details).toEqual({ reason: 'SESSION_LIMIT' })
  })
})

describe('describeUserAgent (chép BE)', () => {
  it.each([
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Chrome · Windows'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', 'Safari · iOS'],
    ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0', 'Edge · Windows'],
    ['PostmanRuntime/7.39.0', 'Postman'],
  ])('%s → %s', (ua, expected) => {
    expect(describeUserAgent(ua)).toBe(expected)
  })

  it('không có / không nhận ra → "Thiết bị không xác định"', () => {
    expect(describeUserAgent(null)).toBe('Thiết bị không xác định')
    expect(describeUserAgent('')).toBe('Thiết bị không xác định')
    expect(describeUserAgent('abc')).toBe('Thiết bị không xác định')
  })
})
