import { describe, expect, it } from 'vitest'
import { DEMO_PASSWORD } from '@/mocks/seed/users'

const api = (p: string) => `/api${p}`

async function call(path: string, init: RequestInit = {}) {
  const login = await fetch(api('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'chuhieuthuoc', password: DEMO_PASSWORD }),
  })
  const token = (await login.json()).accessToken as string
  return fetch(api(path), {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
}
const post = (path: string, body: unknown) => call(path, { method: 'POST', body: JSON.stringify(body) })

describe('mock /manufacturer theo hợp đồng BE', () => {
  it('GET /countries không bị route `:id` bắt, Việt Nam đứng đầu', async () => {
    const res = await call('/manufacturer/countries')
    expect(res.status).toBe(200)
    expect((await res.json())[0]).toBe('Việt Nam')
  })

  it('resolve: lần đầu tạo (mã NSX…), lần sau cùng tên khác dấu/hoa trả hãng có sẵn', async () => {
    const first = await (await post('/manufacturer/resolve', { name: 'Hãng Thử Resolve' })).json()
    expect(first.created).toBe(true)
    expect(first.manufacturer.code).toMatch(/^NSX\d{4}$/)
    const again = await (await post('/manufacturer/resolve', { name: 'hang thu  RESOLVE' })).json()
    expect(again).toMatchObject({ created: false, manufacturer: { id: first.manufacturer.id } })
  })

  it('tạo không nhập mã → tự sinh mã chưa dùng; trùng tên → 1601 "Hãng đã tồn tại"', async () => {
    const taken = await (await post('/manufacturer', { name: 'Hãng Giữ Mã', code: 'NSX0999' })).json()
    expect(taken.code).toBe('NSX0999')
    const a = await (await post('/manufacturer', { name: 'Hãng Tự Mã A' })).json()
    const b = await (await post('/manufacturer', { name: 'Hãng Tự Mã B' })).json()
    expect(a.code).toMatch(/^NSX\d{4}$/)
    expect(b.code).not.toBe(a.code)
    const dup = await post('/manufacturer', { name: 'hang tu ma a' })
    expect(dup.status).toBe(400)
    expect((await dup.json()).message).toMatch(/^Hãng đã tồn tại/)
  })
})
