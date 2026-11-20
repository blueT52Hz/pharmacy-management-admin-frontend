import { describe, expect, it } from 'vitest'
import { DEMO_PASSWORD } from '@/mocks/seed/users'

const api = (p: string) => `/api${p}`

async function tokenFor(username: string) {
  const res = await fetch(api('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: DEMO_PASSWORD }),
  })
  return (await res.json()).accessToken as string
}

/** Như BE: `GET /branch` phân trang `{ hits, total, page, totalPages, limit }`, lọc theo phạm vi chi nhánh của người gọi. */
async function branchIdsFor(username: string) {
  const res = await fetch(api('/branch?limit=100'), {
    headers: { Authorization: `Bearer ${await tokenFor(username)}` },
  })
  expect(res.status).toBe(200)
  return ((await res.json()).hits as { id: string }[]).map((b) => b.id).sort()
}

describe('phạm vi chi nhánh của handler /branch', () => {
  it('quản trị (phạm vi ALL) thấy toàn bộ 3 chi nhánh', async () => {
    expect(await branchIdsFor('chuhieuthuoc')).toEqual(['b1', 'b2', 'b3'])
  })

  it('quản lý nhà thuốc chỉ thấy chi nhánh được gán', async () => {
    expect(await branchIdsFor('quanly1')).toEqual(['b1'])
    expect(await branchIdsFor('thukho1')).toEqual(['b2'])
  })

  it('nhân viên bán hàng chỉ thấy đúng chi nhánh của mình', async () => {
    expect(await branchIdsFor('duocsi1')).toEqual(['b1'])
  })

  // Điều quan trọng nhất: KHÔNG được rò chi nhánh ngoài quyền.
  it('không trả về chi nhánh nào ngoài quyền của nhân viên', async () => {
    const ids = await branchIdsFor('duocsi1')
    expect(ids).not.toContain('b2')
    expect(ids).not.toContain('b3')
  })

  it('không có token thì 401, không trả danh sách', async () => {
    const res = await fetch(api('/branch'))
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('UNAUTHORIZED')
  })
})
