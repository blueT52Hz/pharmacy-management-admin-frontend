import { describe, expect, it } from 'vitest'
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
  it('đăng nhập đúng trả token và user', async () => {
    const res = await login('duocsi1')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.session.user.roleIds).toEqual(['r-pharmacist'])
    expect(body.session.permissions).toContain('sales_order:sell')
    expect(body.session.isSuperAdmin).toBe(false)
    expect(body.accessToken.split('.')).toHaveLength(3)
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
    expect((await res.json()).user.username).toBe('quanly1')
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
