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

async function branchesFor(username: string) {
  const res = await fetch(api('/branches'), {
    headers: { Authorization: `Bearer ${await tokenFor(username)}` },
  })
  expect(res.status).toBe(200)
  return (await res.json()) as { id: string; code: string }[]
}

describe('phạm vi chi nhánh của handler /branches', () => {
  it('owner thấy toàn bộ 3 chi nhánh', async () => {
    expect((await branchesFor('chuhieuthuoc')).map((b) => b.id)).toEqual([
      'b1', 'b2', 'b3',
    ])
  })

  it('manager chỉ thấy 2 chi nhánh được gán', async () => {
    expect((await branchesFor('quanly1')).map((b) => b.id)).toEqual(['b1', 'b2'])
  })

  it('dược sĩ chỉ thấy đúng chi nhánh của mình', async () => {
    expect((await branchesFor('duocsi1')).map((b) => b.id)).toEqual(['b1'])
  })

  it('thủ kho chỉ thấy đúng chi nhánh của mình', async () => {
    expect((await branchesFor('thukho1')).map((b) => b.id)).toEqual(['b1'])
  })

  // Đây là điều quan trọng nhất: KHÔNG được rò chi nhánh ngoài quyền.
  it('không trả về chi nhánh nào ngoài quyền của dược sĩ', async () => {
    const ids = (await branchesFor('duocsi1')).map((b) => b.id)
    expect(ids).not.toContain('b2')
    expect(ids).not.toContain('b3')
  })

  it('không có token thì 401, không trả danh sách', async () => {
    const res = await fetch(api('/branches'))
    expect(res.status).toBe(401)
    expect((await res.json()).code).toBe('UNAUTHORIZED')
  })
})
