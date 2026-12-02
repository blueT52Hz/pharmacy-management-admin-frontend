import { beforeEach, describe, expect, it } from 'vitest'
import { signToken } from '@/mocks/domain/jwt'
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
    expect((await again.json()).code).toBe('SESSION_NOT_FOUND')
  })

  it('phiên bị thiết bị khác đăng xuất → refresh trả SESSION_REVOKED kèm details.reason', async () => {
    const { accessToken: a } = await (await login('duocsi1')).json()
    const sidA = (await sessionsOf(a))[0].sid
    const cookieA = localStorage.getItem('mock_refresh_cookie')
    const { accessToken: b } = await (await login('duocsi1')).json() // "máy B" (cookie mới)
    await fetch(api(`/auth/sessions/${sidA}`), { method: 'DELETE', ...bearer(b) })

    localStorage.setItem('mock_refresh_cookie', cookieA ?? '') // quay lại "máy A"
    const body = await (await fetch(api('/auth/refresh'), { method: 'POST' })).json()
    expect(body.code).toBe('SESSION_REVOKED')
    expect(body.details).toEqual({ reason: expect.stringMatching(/REVOKED_BY_USER|RELOGIN/) })
    // Access token của phiên đã thu hồi cũng bị từ chối ngay.
    expect((await fetch(api('/auth/me'), bearer(a))).status).toBe(401)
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
